import { Type, type Content, type FunctionDeclaration, type Part } from '@google/genai';
import express from 'express';
import { and, asc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.ts';
import { appointments, clinicSettings, doctors, services } from '../db/schema.ts';
import type { AuthRequest } from '../lib/auth.ts';
import {
  createAppointmentBooking,
  createAppointmentSchema,
  findUpcomingOpenDays,
  getAvailableSlotsForDate,
} from '../lib/bookingService.ts';
import { GEMINI_ASSISTANT_MODEL, getGeminiClient, withGeminiRetry } from '../lib/gemini.ts';

export const aiRouter = express.Router();

const assistantRequestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'model']),
        text: z.string().trim().min(1).max(2000),
      })
    )
    .min(1)
    .max(20),
});

const toolDeclarations: FunctionDeclaration[] = [
  {
    name: 'get_clinic_info_and_services',
    description:
      'Retrieve live clinic address, phone, WhatsApp number, working hours, active dentist profiles, and the full list of published dental services with IDs, durations, and INR fees.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        includeFees: {
          type: Type.BOOLEAN,
          description: 'Set to true to include INR pricing and service durations.',
        },
      },
    },
  },
  {
    name: 'check_doctor_schedule',
    description:
      'Check a dentist’s real-time consultation schedule and available or booked time slots on a specific YYYY-MM-DD date.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        date: {
          type: Type.STRING,
          description: 'Target appointment date in YYYY-MM-DD format.',
        },
        doctorId: {
          type: Type.NUMBER,
          description: 'Optional doctor ID. Defaults to the primary active specialist (Dr. Narayan).',
        },
      },
      required: ['date'],
    },
  },
  {
    name: 'find_next_available_days',
    description:
      'Scan the next 7 days to find upcoming open consultation dates and sample available time slots for a dentist.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        doctorId: {
          type: Type.NUMBER,
          description: 'Optional doctor ID. Defaults to the primary active specialist (Dr. Narayan).',
        },
        daysToScan: {
          type: Type.NUMBER,
          description: 'Number of upcoming days to inspect (1 to 14).',
        },
      },
    },
  },
  {
    name: 'book_doctor_appointment',
    description:
      'Book an appointment directly in the live clinic database and trigger patient + doctor WhatsApp automation. Only call this after confirming all required patient details and verifying an open slot.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        serviceId: {
          type: Type.NUMBER,
          description: 'Numeric ID of the dental service from get_clinic_info_and_services.',
        },
        doctorId: {
          type: Type.NUMBER,
          description: 'Numeric ID of the dentist. Defaults to the primary active dentist if omitted.',
        },
        appointmentDate: {
          type: Type.STRING,
          description: 'Date in YYYY-MM-DD format.',
        },
        timeSlot: {
          type: Type.STRING,
          description: '24-hour slot time in HH:mm format, e.g. 10:30 or 16:00.',
        },
        patientName: {
          type: Type.STRING,
          description: 'Patient full name.',
        },
        patientPhone: {
          type: Type.STRING,
          description: 'Patient mobile/WhatsApp phone number.',
        },
        patientEmail: {
          type: Type.STRING,
          description: 'Patient email address.',
        },
        problemDescription: {
          type: Type.STRING,
          description: 'Short description of dental symptoms or treatment goal.',
        },
      },
      required: [
        'serviceId',
        'appointmentDate',
        'timeSlot',
        'patientName',
        'patientPhone',
        'patientEmail',
      ],
    },
  },
  {
    name: 'check_booking_status',
    description:
      'Look up the live status (Pending, Confirmed, Completed, or Cancelled) of an existing booking using its unique Booking ID and patient email.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        bookingCode: {
          type: Type.STRING,
          description: 'Booking ID such as RCD-2026-123AB.',
        },
        email: {
          type: Type.STRING,
          description: 'Patient email address used when booking.',
        },
      },
      required: ['bookingCode', 'email'],
    },
  },
];

aiRouter.post('/assistant', async (req: AuthRequest, res) => {
  const parsed = assistantRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Please enter a message for the AI assistant.',
    });
  }

  let ai;
  try {
    ai = getGeminiClient();
  } catch (err: unknown) {
    console.error('AI assistant initialization failed:', err);
    const statusCode = (err as { statusCode?: number })?.statusCode || 503;
    return res.status(statusCode).json({
      error:
        'Automated AI booking is temporarily unavailable. Please use the online booking steps or call the clinic directly.',
    });
  }

  try {
    const [settings] = await db.select().from(clinicSettings).limit(1);
    const activeDoctors = await db
      .select()
      .from(doctors)
      .where(eq(doctors.isActive, true))
      .orderBy(asc(doctors.displayOrder), asc(doctors.id));
    const defaultDoctorId = activeDoctors[0]?.id ?? 0;

    const todayIso = new Date().toISOString().slice(0, 10);
    const todayWeekday = new Date().toLocaleDateString('en-US', {
      weekday: 'long',
      timeZone: 'Asia/Kolkata',
    });

    const signedInHint = req.authUser
      ? `The user is currently signed in as: Name="${req.authUser.fullName}", Email="${req.authUser.email}", Phone="${req.authUser.phone || 'not set'}". You may offer to reuse these details or confirm them before booking.`
      : 'The user is browsing as a guest; ask for their full name, mobile number, and email address before finalizing a booking.';

    const systemInstruction = [
      `You are the official AI Appointment & WhatsApp Automation Concierge for ${
        settings?.clinicName || 'Narayan Dental Care'
      }, located at ${settings?.address || 'Srikot, Srinagar, Garhwal, Uttarakhand 246174, India'}.`,
      `Today's date is ${todayIso} (${todayWeekday}). Clinic WhatsApp number for direct doctor alerts is ${
        settings?.whatsappNumber || '+919412052400'
      }.`,
      signedInHint,
      'Your job is to automate appointment scheduling end-to-end:',
      '1. Always call `get_clinic_info_and_services` when you need exact service IDs, pricing in INR, or doctor IDs.',
      '2. Always call `check_doctor_schedule` or `find_next_available_days` before claiming a time slot is free.',
      '3. When a patient wants to book, collect or confirm: (a) service/concern, (b) preferred date & open time slot, (c) full name, (d) mobile phone number, and (e) email address. Then call `book_doctor_appointment`.',
      '4. Never invent Booking IDs, never claim a slot is booked without calling `book_doctor_appointment`, and never make unsupported medical claims or promise guaranteed clinical results.',
      '5. Keep replies warm, clear, structured, and concise. When a booking succeeds, clearly mention the Booking ID, date, time, and remind the patient they can tap the "Send to Dr. Narayan on WhatsApp" button right below your message.',
    ].join('\n');

    const contents: Content[] = parsed.data.messages.map((m) => ({
      role: m.role,
      parts: [{ text: m.text }],
    }));

    let checkedSchedule: {
      doctorId: number;
      doctorName: string;
      date: string;
      availableSlots: string[];
      reason: string;
    } | null = null;
    let bookedResult: {
      appointment: Record<string, unknown>;
      doctorWhatsappUrl: string;
      doctorWhatsappDelivery: { channel: string; deliveryStatus: string; detail: string };
      notificationResults: { channel: string; deliveryStatus: string; detail: string }[];
    } | null = null;

    let finalReply = '';
    const maxTurns = 6;

    for (let turn = 0; turn < maxTurns; turn++) {
      const response = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: GEMINI_ASSISTANT_MODEL,
          contents,
          config: {
            systemInstruction,
            tools: [{ functionDeclarations: toolDeclarations }],
          },
        })
      );

      const functionCalls = response.functionCalls;
      const candidateContent = response.candidates?.[0]?.content;

      if (!functionCalls || functionCalls.length === 0 || !candidateContent) {
        finalReply = (response.text || '').trim();
        break;
      }

      contents.push(candidateContent);
      const responseParts: Part[] = [];

      for (const call of functionCalls) {
        const args = (call.args || {}) as Record<string, unknown>;
        let toolOutput: Record<string, unknown>;

        try {
          if (call.name === 'get_clinic_info_and_services') {
            const svcRows = await db
              .select({
                id: services.id,
                name: services.name,
                category: services.category,
                priceInr: services.price,
                durationLabel: services.durationLabel,
              })
              .from(services)
              .where(eq(services.isPublished, true))
              .orderBy(asc(services.displayOrder), asc(services.id));

            toolOutput = {
              clinicName: settings?.clinicName || 'Narayan Dental Care',
              address: settings?.address || 'Srikot, Srinagar, Garhwal, Uttarakhand 246174, India',
              phone: settings?.phone || '+91 1346 252 400',
              whatsappNumber: settings?.whatsappNumber || '+919412052400',
              workingHours: settings?.workingHours || [],
              bookingEnabled: settings?.bookingEnabled ?? true,
              doctors: activeDoctors.map((d) => ({
                id: d.id,
                name: d.name,
                specialization: d.specialization,
                qualification: d.qualification,
                consultationDays: d.consultationDays,
                consultationTimings: d.consultationTimings,
              })),
              services: svcRows,
            };
          } else if (call.name === 'check_doctor_schedule') {
            const dateStr = typeof args.date === 'string' ? args.date.trim() : todayIso;
            const docId = Number(args.doctorId) || defaultDoctorId;
            const result = await getAvailableSlotsForDate(docId, dateStr);
            const openSlots = result.slots.filter((s) => s.available).map((s) => s.time);
            const bookedSlots = result.slots.filter((s) => !s.available).map((s) => s.time);
            checkedSchedule = {
              doctorId: result.doctorId,
              doctorName: result.doctorName,
              date: result.date,
              availableSlots: openSlots,
              reason: result.reason,
            };
            toolOutput = {
              doctorId: result.doctorId,
              doctorName: result.doctorName,
              date: result.date,
              availableSlots: openSlots,
              unavailableSlots: bookedSlots,
              reason: result.reason,
            };
          } else if (call.name === 'find_next_available_days') {
            const docId = Number(args.doctorId) || defaultDoctorId;
            const daysToScan = Number(args.daysToScan) || 7;
            const days = await findUpcomingOpenDays(docId, daysToScan);
            toolOutput = {
              doctorId: docId,
              doctorName: activeDoctors.find((d) => d.id === docId)?.name || 'Dr. Narayan',
              upcomingOpenDays: days,
            };
          } else if (call.name === 'book_doctor_appointment') {
            const parsedBooking = createAppointmentSchema.safeParse({
              serviceId: args.serviceId,
              doctorId: args.doctorId || defaultDoctorId,
              appointmentDate: args.appointmentDate,
              timeSlot: args.timeSlot,
              patientName: args.patientName,
              patientPhone: args.patientPhone,
              patientEmail: args.patientEmail,
              problemDescription: args.problemDescription || '',
            });
            if (!parsedBooking.success) {
              toolOutput = {
                ok: false,
                error: parsedBooking.error.issues[0]?.message || 'Invalid booking details.',
              };
            } else {
              const bundle = await createAppointmentBooking(
                parsedBooking.data,
                req.authUser?.id ?? null
              );
              bookedResult = {
                appointment: bundle.appointment as unknown as Record<string, unknown>,
                doctorWhatsappUrl: bundle.doctorWhatsapp.doctorWhatsappUrl,
                doctorWhatsappDelivery: bundle.doctorWhatsapp.doctorWhatsappDelivery,
                notificationResults: bundle.notificationResults,
              };
              toolOutput = {
                ok: true,
                bookingCode: bundle.appointment.bookingCode,
                status: bundle.appointment.status,
                doctorName: bundle.appointment.doctorName,
                serviceName: bundle.appointment.serviceName,
                appointmentDate: bundle.appointment.appointmentDate,
                timeSlot: bundle.appointment.timeSlot,
                doctorWhatsappDispatch: bundle.doctorWhatsapp.doctorWhatsappDelivery,
                doctorWhatsappUrlReady: true,
              };
            }
          } else if (call.name === 'check_booking_status') {
            const code = typeof args.bookingCode === 'string' ? args.bookingCode.trim().toUpperCase() : '';
            const email = typeof args.email === 'string' ? args.email.trim().toLowerCase() : '';
            if (!code || !email) {
              toolOutput = { found: false, error: 'Both bookingCode and email are required.' };
            } else {
              const rows = await db
                .select({
                  bookingCode: appointments.bookingCode,
                  status: appointments.status,
                  appointmentDate: appointments.appointmentDate,
                  timeSlot: appointments.timeSlot,
                  doctorName: doctors.name,
                  serviceName: services.name,
                })
                .from(appointments)
                .innerJoin(doctors, eq(appointments.doctorId, doctors.id))
                .innerJoin(services, eq(appointments.serviceId, services.id))
                .where(
                  and(
                    eq(appointments.bookingCode, code),
                    sql`lower(${appointments.patientEmail}) = ${email}`
                  )
                )
                .limit(1);
              toolOutput = rows[0]
                ? { found: true, appointment: rows[0] }
                : { found: false, error: 'No matching booking found for that ID and email.' };
            }
          } else {
            toolOutput = { error: `Unknown tool: ${call.name}` };
          }
        } catch (toolErr: unknown) {
          const pgCode =
            (toolErr as { code?: string; cause?: { code?: string } })?.code ||
            (toolErr as { cause?: { code?: string } })?.cause?.code;
          if (pgCode === '23505') {
            toolOutput = {
              ok: false,
              error: 'That time slot was just reserved by another patient. Please pick another open slot.',
            };
          } else {
            toolOutput = {
              ok: false,
              error: toolErr instanceof Error ? toolErr.message : 'Unable to execute booking tool.',
            };
          }
        }

        responseParts.push({
          functionResponse: {
            id: call.id,
            name: call.name,
            response: toolOutput,
          },
        });
      }

      contents.push({ role: 'user', parts: responseParts });
    }

    if (!finalReply) {
      finalReply =
        'I checked the clinic schedule for you. Please let me know which slot or service you would like to confirm.';
    }

    res.json({
      reply: finalReply,
      actionData: {
        checkedSchedule,
        bookedResult,
      },
    });
  } catch (err: unknown) {
    console.error('POST /api/ai/assistant failed:', err);
    const msg = err instanceof Error ? err.message : 'AI assistant error';
    if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
      return res.status(403).json({
        error:
          'Automated AI booking is temporarily unavailable. Please use the online booking steps or contact the clinic directly.',
      });
    }
    if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
      return res.status(429).json({
        error: 'AI assistant quota reached temporarily. Please try again in a moment or use the booking form.',
      });
    }
    if (msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('high demand')) {
      return res.status(503).json({
        error: 'The AI assistant is experiencing temporary high demand. Please retry in a few seconds or use the booking steps.',
      });
    }
    res.status(502).json({
      error: 'AI booking assistant encountered an upstream issue. Please try again or use the online booking steps.',
    });
  }
});
