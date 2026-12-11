import crypto from 'node:crypto';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.ts';
import {
  appointments,
  clinicSettings,
  doctorAvailability,
  doctors,
  patients,
  services,
} from '../db/schema.ts';
import {
  dispatchAppointmentNotifications,
  dispatchDoctorWhatsappAlert,
  type ChannelDispatchResult,
} from './notifications.ts';

export function generateTimeSlots(
  startTime: string,
  endTime: string,
  durationMinutes: number
): string[] {
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  if (Number.isNaN(sh) || Number.isNaN(sm) || Number.isNaN(eh) || Number.isNaN(em)) return [];
  const startTotal = sh * 60 + sm;
  const endTotal = eh * 60 + em;
  const step = Math.max(15, Math.min(120, durationMinutes || 30));
  const slots: string[] = [];
  for (let m = startTotal; m + step <= endTotal; m += step) {
    const hh = String(Math.floor(m / 60)).padStart(2, '0');
    const mm = String(m % 60).padStart(2, '0');
    slots.push(`${hh}:${mm}`);
  }
  return slots;
}

export function generateBookingCode(): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  const num = Math.floor(100 + Math.random() * 900);
  return `RCD-${year}-${num}${suffix.slice(0, 2)}`;
}

export interface SlotCheckResult {
  doctorId: number;
  doctorName: string;
  date: string;
  slots: { time: string; available: boolean; reason: string }[];
  reason: string;
}

export async function getAvailableSlotsForDate(
  doctorId: number,
  dateStr: string
): Promise<SlotCheckResult> {
  if (!doctorId || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    throw Object.assign(new Error('Valid doctorId and YYYY-MM-DD date are required.'), {
      statusCode: 400,
    });
  }

  const [settings] = await db.select().from(clinicSettings).limit(1);
  if (settings && !settings.bookingEnabled) {
    return {
      doctorId,
      doctorName: 'Clinic Dentist',
      date: dateStr,
      slots: [],
      reason: 'Online booking is currently paused by clinic administration.',
    };
  }
  if (settings?.holidays?.includes(dateStr)) {
    return {
      doctorId,
      doctorName: 'Clinic Dentist',
      date: dateStr,
      slots: [],
      reason: 'The clinic is closed on this holiday date.',
    };
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  if (dateStr < todayStr) {
    return {
      doctorId,
      doctorName: 'Clinic Dentist',
      date: dateStr,
      slots: [],
      reason: 'Please choose today or a future date.',
    };
  }

  const maxAdvanceDays = settings?.slotSettings?.maxAdvanceDays ?? 60;
  const maxDate = new Date(Date.now() + maxAdvanceDays * 86400000).toISOString().slice(0, 10);
  if (dateStr > maxDate) {
    return {
      doctorId,
      doctorName: 'Clinic Dentist',
      date: dateStr,
      slots: [],
      reason: `Appointments can be booked up to ${maxAdvanceDays} days in advance.`,
    };
  }

  const [doc] = await db
    .select()
    .from(doctors)
    .where(and(eq(doctors.id, doctorId), eq(doctors.isActive, true)))
    .limit(1);
  if (!doc) {
    throw Object.assign(new Error('Selected dentist is not available.'), { statusCode: 404 });
  }

  const parsedDate = new Date(`${dateStr}T12:00:00Z`);
  const dayOfWeek = parsedDate.getUTCDay();

  const availRows = await db
    .select()
    .from(doctorAvailability)
    .where(
      and(
        eq(doctorAvailability.doctorId, doctorId),
        eq(doctorAvailability.dayOfWeek, dayOfWeek),
        eq(doctorAvailability.isAvailable, true)
      )
    );

  if (availRows.length === 0) {
    return {
      doctorId: doc.id,
      doctorName: doc.name,
      date: dateStr,
      slots: [],
      reason: `${doc.name} does not hold consultations on this day of the week.`,
    };
  }

  const defaultDuration = settings?.slotSettings?.slotDurationMinutes ?? 30;
  const rawSlots = new Set<string>();
  for (const row of availRows) {
    const generated = generateTimeSlots(
      row.startTime,
      row.endTime,
      row.slotDurationMinutes || defaultDuration
    );
    for (const s of generated) rawSlots.add(s);
  }

  const bookedRows = await db
    .select({ timeSlot: appointments.timeSlot })
    .from(appointments)
    .where(
      and(
        eq(appointments.doctorId, doctorId),
        eq(appointments.appointmentDate, dateStr),
        inArray(appointments.status, ['Pending', 'Confirmed'])
      )
    );
  const bookedSet = new Set(bookedRows.map((b) => b.timeSlot));

  const now = new Date();
  const isToday = dateStr === todayStr;
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const slots = Array.from(rawSlots)
    .sort()
    .map((time) => {
      const [hh, mm] = time.split(':').map(Number);
      const slotMins = hh * 60 + mm;
      const isPastTime = isToday && slotMins <= currentMinutes + 30;
      const isReserved = bookedSet.has(time);
      return {
        time,
        available: !isReserved && !isPastTime,
        reason: isReserved ? 'Booked' : isPastTime ? 'Passed' : 'Available',
      };
    });

  return {
    doctorId: doc.id,
    doctorName: doc.name,
    date: dateStr,
    slots,
    reason: slots.length === 0 ? 'No open slots on this date.' : '',
  };
}

export async function findUpcomingOpenDays(doctorId: number, daysToScan = 7) {
  const days: { date: string; weekday: string; openCount: number; sampleSlots: string[] }[] = [];
  const start = new Date();
  const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  for (let i = 0; i < Math.min(14, Math.max(1, daysToScan)); i++) {
    const d = new Date(start.getTime() + i * 86400000);
    const dateStr = d.toISOString().slice(0, 10);
    try {
      const check = await getAvailableSlotsForDate(doctorId, dateStr);
      const open = check.slots.filter((s) => s.available).map((s) => s.time);
      if (open.length > 0) {
        days.push({
          date: dateStr,
          weekday: weekdays[d.getUTCDay()],
          openCount: open.length,
          sampleSlots: open.slice(0, 8),
        });
      }
    } catch {
      // skip invalid day
    }
  }
  return days;
}

export const createAppointmentSchema = z.object({
  serviceId: z.coerce.number().int().positive(),
  doctorId: z.coerce.number().int().positive(),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date format (YYYY-MM-DD)'),
  timeSlot: z.string().regex(/^\d{2}:\d{2}$/, 'Invalid time slot format (HH:mm)'),
  patientName: z.string().trim().min(2, 'Full name is required').max(120),
  patientPhone: z
    .string()
    .trim()
    .min(7, 'Valid mobile number is required')
    .max(30)
    .regex(/^[+\d\s()-]{7,30}$/, 'Please enter a valid mobile number'),
  patientEmail: z.string().trim().email('Valid email address is required').max(160),
  problemDescription: z.string().trim().max(1000).optional().default(''),
});

export type CreateAppointmentInput = z.infer<typeof createAppointmentSchema>;

export interface CreatedAppointmentBundle {
  appointment: typeof appointments.$inferSelect & {
    doctorName: string;
    serviceName: string;
  };
  notificationResults: ChannelDispatchResult[];
  doctorWhatsapp: {
    doctorWhatsappUrl: string;
    doctorWhatsappDelivery: ChannelDispatchResult;
  };
}

export async function createAppointmentBooking(
  data: CreateAppointmentInput,
  authUserId?: number | null
): Promise<CreatedAppointmentBundle> {
  const emailLower = data.patientEmail.toLowerCase();

  const [settings] = await db.select().from(clinicSettings).limit(1);
  if (settings && !settings.bookingEnabled) {
    throw Object.assign(new Error('Online booking is currently paused.'), { statusCode: 400 });
  }
  if (settings?.holidays?.includes(data.appointmentDate)) {
    throw Object.assign(new Error('Clinic is closed on the selected holiday.'), {
      statusCode: 400,
    });
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  if (data.appointmentDate < todayStr) {
    throw Object.assign(new Error('Cannot book an appointment in the past.'), { statusCode: 400 });
  }

  const [doc] = await db
    .select()
    .from(doctors)
    .where(and(eq(doctors.id, data.doctorId), eq(doctors.isActive, true)))
    .limit(1);
  if (!doc) {
    throw Object.assign(new Error('Selected dentist is not available.'), { statusCode: 404 });
  }

  const [svc] = await db
    .select()
    .from(services)
    .where(and(eq(services.id, data.serviceId), eq(services.isPublished, true)))
    .limit(1);
  if (!svc) {
    throw Object.assign(new Error('Selected service is not available.'), { statusCode: 404 });
  }

  const dow = new Date(`${data.appointmentDate}T12:00:00Z`).getUTCDay();
  const availRows = await db
    .select()
    .from(doctorAvailability)
    .where(
      and(
        eq(doctorAvailability.doctorId, data.doctorId),
        eq(doctorAvailability.dayOfWeek, dow),
        eq(doctorAvailability.isAvailable, true)
      )
    );

  const validSlots = new Set<string>();
  const defaultDuration = settings?.slotSettings?.slotDurationMinutes ?? 30;
  for (const r of availRows) {
    for (const s of generateTimeSlots(
      r.startTime,
      r.endTime,
      r.slotDurationMinutes || defaultDuration
    )) {
      validSlots.add(s);
    }
  }
  if (!validSlots.has(data.timeSlot)) {
    throw Object.assign(
      new Error('The selected time slot is outside this dentist’s consultation schedule.'),
      { statusCode: 400 }
    );
  }

  const created = await db.transaction(async (tx) => {
    const conflict = await tx
      .select({ id: appointments.id })
      .from(appointments)
      .where(
        and(
          eq(appointments.doctorId, data.doctorId),
          eq(appointments.appointmentDate, data.appointmentDate),
          eq(appointments.timeSlot, data.timeSlot),
          inArray(appointments.status, ['Pending', 'Confirmed'])
        )
      )
      .limit(1);

    if (conflict.length > 0) {
      throw Object.assign(new Error('SLOT_TAKEN'), { code: '23505' });
    }

    let patientId: number | null = null;
    const existingPatient = await tx
      .select()
      .from(patients)
      .where(sql`lower(${patients.email}) = ${emailLower}`)
      .limit(1);

    if (existingPatient[0]) {
      patientId = existingPatient[0].id;
      await tx
        .update(patients)
        .set({
          fullName: data.patientName,
          phone: data.patientPhone,
          userId: existingPatient[0].userId ?? authUserId ?? null,
          updatedAt: new Date(),
        })
        .where(eq(patients.id, patientId));
    } else {
      const [newPatient] = await tx
        .insert(patients)
        .values({
          userId: authUserId ?? null,
          fullName: data.patientName,
          phone: data.patientPhone,
          email: emailLower,
          isDemo: false,
        })
        .returning();
      patientId = newPatient.id;
    }

    const bookingCode = generateBookingCode();
    const [inserted] = await tx
      .insert(appointments)
      .values({
        bookingCode,
        patientId,
        userId: authUserId ?? null,
        doctorId: data.doctorId,
        serviceId: data.serviceId,
        appointmentDate: data.appointmentDate,
        timeSlot: data.timeSlot,
        patientName: data.patientName,
        patientPhone: data.patientPhone,
        patientEmail: emailLower,
        problemDescription: data.problemDescription,
        status: 'Pending',
        isDemo: false,
      })
      .returning();

    return inserted;
  });

  const [notificationResults, doctorWhatsapp] = await Promise.all([
    dispatchAppointmentNotifications({
      appointmentId: created.id,
      userId: created.userId,
      recipientName: created.patientName,
      recipientEmail: created.patientEmail,
      recipientPhone: created.patientPhone,
      bookingCode: created.bookingCode,
      serviceName: svc.name,
      doctorName: doc.name,
      appointmentDate: created.appointmentDate,
      timeSlot: created.timeSlot,
      eventType: 'submitted',
    }),
    dispatchDoctorWhatsappAlert({
      appointmentId: created.id,
      bookingCode: created.bookingCode,
      patientName: created.patientName,
      patientPhone: created.patientPhone,
      patientEmail: created.patientEmail,
      serviceName: svc.name,
      doctorName: doc.name,
      appointmentDate: created.appointmentDate,
      timeSlot: created.timeSlot,
      problemDescription: created.problemDescription || '',
    }),
  ]);

  return {
    appointment: {
      ...created,
      doctorName: doc.name,
      serviceName: svc.name,
    },
    notificationResults,
    doctorWhatsapp,
  };
}
