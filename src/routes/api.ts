import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { and, asc, count, desc, eq, inArray, ne, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.ts';
import {
  appointments,
  clinicSettings,
  contactMessages,
  doctorAvailability,
  doctors,
  galleryItems,
  notifications,
  patients,
  services,
  testimonials,
  users,
} from '../db/schema.ts';
import { ensureSeeded } from '../db/seed.ts';
import {
  attachOptionalUser,
  type AuthRequest,
  hashPassword,
  isBootstrapAdminEmail,
  requireAdmin,
  requireAuth,
  signSessionToken,
  verifyPassword,
} from '../lib/auth.ts';
import {
  createAppointmentBooking,
  createAppointmentSchema,
  generateBookingCode,
  getAvailableSlotsForDate,
} from '../lib/bookingService.ts';
import { dispatchAppointmentNotifications } from '../lib/notifications.ts';
import { aiRouter } from './ai.ts';

export const apiRouter = express.Router();

apiRouter.use(async (_req, res, next) => {
  try {
    await ensureSeeded();
    next();
  } catch (err) {
    console.error('Database initialization error:', err);
    res.status(503).json({ error: 'Clinic database is temporarily unavailable.' });
  }
});

apiRouter.use(attachOptionalUser);
apiRouter.use('/ai', aiRouter);

function isSafeImageUrl(val: string): boolean {
  const trimmed = val.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/')) return true;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return trimmed.length <= 2_200_000;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

// Helper functions imported from ../lib/bookingService.ts

async function computeAdminNeedsSetup(): Promise<boolean> {
  if (process.env.ADMIN_PASSWORD?.trim()) {
    return false;
  }
  const admins = await db
    .select({ id: users.id, passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.role, 'admin'));
  return !admins.some((a) => Boolean(a.passwordHash));
}

// ============================================================
// PUBLIC ENDPOINTS
// ============================================================

apiRouter.get('/clinic', async (_req, res) => {
  try {
    const [settings] = await db.select().from(clinicSettings).limit(1);
    const [svcCount] = await db
      .select({ value: count() })
      .from(services)
      .where(eq(services.isPublished, true));
    const [docCount] = await db
      .select({ value: count() })
      .from(doctors)
      .where(eq(doctors.isActive, true));
    const adminNeedsSetup = await computeAdminNeedsSetup();

    res.json({
      settings: settings ?? null,
      counts: {
        services: Number(svcCount?.value ?? 0),
        doctors: Number(docCount?.value ?? 0),
      },
      adminNeedsSetup,
      envAdminPasswordActive: Boolean(process.env.ADMIN_PASSWORD?.trim()),
    });
  } catch (err) {
    console.error('GET /api/clinic failed:', err);
    res.status(500).json({ error: 'Unable to load clinic information.' });
  }
});

apiRouter.get('/services', async (req, res) => {
  try {
    const featuredOnly = req.query.featured === 'true';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const rows = await db
      .select()
      .from(services)
      .where(eq(services.isPublished, true))
      .orderBy(asc(services.displayOrder), asc(services.id));

    const filtered = rows.filter((s) => {
      if (featuredOnly && !s.isFeatured) return false;
      if (category && category !== 'All' && s.category !== category) return false;
      return true;
    });
    res.json({ services: filtered });
  } catch (err) {
    console.error('GET /api/services failed:', err);
    res.status(500).json({ error: 'Unable to load dental services.' });
  }
});

apiRouter.get('/services/:slug', async (req, res) => {
  try {
    const slug = req.params.slug.trim();
    const rows = await db
      .select()
      .from(services)
      .where(and(eq(services.slug, slug), eq(services.isPublished, true)))
      .limit(1);
    if (!rows[0]) {
      return res.status(404).json({ error: 'Service not found.' });
    }
    res.json({ service: rows[0] });
  } catch (err) {
    console.error('GET /api/services/:slug failed:', err);
    res.status(500).json({ error: 'Unable to load service details.' });
  }
});

apiRouter.get('/doctors', async (_req, res) => {
  try {
    const docRows = await db
      .select()
      .from(doctors)
      .where(eq(doctors.isActive, true))
      .orderBy(asc(doctors.displayOrder), asc(doctors.id));
    const availRows = await db.select().from(doctorAvailability);

    const byDoc: Record<number, (typeof availRows)[number][]> = {};
    for (const row of availRows) {
      if (!byDoc[row.doctorId]) byDoc[row.doctorId] = [];
      byDoc[row.doctorId].push(row);
    }

    res.json({
      doctors: docRows.map((d) => ({
        ...d,
        availability: byDoc[d.id] ?? [],
      })),
    });
  } catch (err) {
    console.error('GET /api/doctors failed:', err);
    res.status(500).json({ error: 'Unable to load doctors.' });
  }
});

apiRouter.get('/testimonials', async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(testimonials)
      .where(eq(testimonials.isPublished, true))
      .orderBy(desc(testimonials.id));
    res.json({ testimonials: rows });
  } catch (err) {
    console.error('GET /api/testimonials failed:', err);
    res.status(500).json({ error: 'Unable to load testimonials.' });
  }
});

apiRouter.get('/gallery', async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(galleryItems)
      .where(eq(galleryItems.isPublished, true))
      .orderBy(asc(galleryItems.id));
    res.json({ gallery: rows });
  } catch (err) {
    console.error('GET /api/gallery failed:', err);
    res.status(500).json({ error: 'Unable to load gallery items.' });
  }
});

apiRouter.get('/slots', async (req, res) => {
  try {
    const doctorId = Number(req.query.doctorId);
    const dateStr = typeof req.query.date === 'string' ? req.query.date.trim() : '';
    const result = await getAvailableSlotsForDate(doctorId, dateStr);
    res.json({ slots: result.slots, reason: result.reason });
  } catch (err: unknown) {
    const statusCode = (err as { statusCode?: number })?.statusCode;
    if (statusCode) {
      return res.status(statusCode).json({
        error: err instanceof Error ? err.message : 'Unable to check appointment availability.',
      });
    }
    console.error('GET /api/slots failed:', err);
    res.status(500).json({ error: 'Unable to check appointment availability.' });
  }
});

apiRouter.post('/appointments', async (req: AuthRequest, res) => {
  const parsed = createAppointmentSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Please check all appointment fields.',
    });
  }

  try {
    const bundle = await createAppointmentBooking(parsed.data, req.authUser?.id ?? null);
    res.status(201).json({
      appointment: bundle.appointment,
      notificationResults: bundle.notificationResults,
      doctorWhatsappUrl: bundle.doctorWhatsapp.doctorWhatsappUrl,
      doctorWhatsappDelivery: bundle.doctorWhatsapp.doctorWhatsappDelivery,
    });
  } catch (err: unknown) {
    const pgCode =
      (err as { code?: string; cause?: { code?: string } })?.code ||
      (err as { cause?: { code?: string } })?.cause?.code;
    if (pgCode === '23505') {
      return res.status(409).json({
        error: 'This time slot has already been reserved or confirmed. Please select another slot.',
      });
    }
    const statusCode = (err as { statusCode?: number })?.statusCode;
    if (statusCode) {
      return res.status(statusCode).json({
        error: err instanceof Error ? err.message : 'Unable to submit appointment request.',
      });
    }
    console.error('POST /api/appointments failed:', err);
    res.status(500).json({ error: 'Unable to submit appointment request.' });
  }
});

apiRouter.get('/appointments/lookup', async (req, res) => {
  try {
    const code = typeof req.query.code === 'string' ? req.query.code.trim().toUpperCase() : '';
    const email = typeof req.query.email === 'string' ? req.query.email.trim().toLowerCase() : '';
    if (!code || !email) {
      return res.status(400).json({ error: 'Booking ID and matching email address are required.' });
    }

    const rows = await db
      .select({
        id: appointments.id,
        bookingCode: appointments.bookingCode,
        appointmentDate: appointments.appointmentDate,
        timeSlot: appointments.timeSlot,
        patientName: appointments.patientName,
        status: appointments.status,
        problemDescription: appointments.problemDescription,
        createdAt: appointments.createdAt,
        doctorName: doctors.name,
        doctorSpecialization: doctors.specialization,
        serviceName: services.name,
        durationLabel: services.durationLabel,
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

    if (!rows[0]) {
      return res.status(404).json({ error: 'No booking found with that ID and email combination.' });
    }
    res.json({ appointment: rows[0] });
  } catch (err) {
    console.error('GET /api/appointments/lookup failed:', err);
    res.status(500).json({ error: 'Unable to check booking status.' });
  }
});

const contactSchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(120),
  email: z.string().trim().email('Valid email is required').max(160),
  phone: z.string().trim().min(7, 'Phone number is required').max(30),
  subject: z.string().trim().min(2, 'Subject is required').max(160),
  message: z.string().trim().min(5, 'Please include a short message').max(2000),
});

apiRouter.post('/contact', async (req, res) => {
  const parsed = contactSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid contact form.' });
  }

  try {
    const [inserted] = await db.insert(contactMessages).values(parsed.data).returning();
    res.status(201).json({
      message: 'Your inquiry has been received by our care coordinator team.',
      inquiryId: inserted.id,
    });
  } catch (err) {
    console.error('POST /api/contact failed:', err);
    res.status(500).json({ error: 'Unable to submit inquiry right now.' });
  }
});

// ============================================================
// AUTHENTICATION ENDPOINTS (Patient & Admin)
// ============================================================

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  phone: z.string().trim().min(7, 'Valid phone number is required').max(30),
  email: z.string().trim().email('Valid email address is required').max(160),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

apiRouter.post('/auth/register', async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data.' });
  }

  const emailLower = parsed.data.email.toLowerCase();
  try {
    const existing = await db
      .select()
      .from(users)
      .where(sql`lower(${users.email}) = ${emailLower}`)
      .limit(1);
    if (existing[0]) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = hashPassword(parsed.data.password);
    const uid = `local_${crypto.randomUUID()}`;

    const createdUser = await db.transaction(async (tx) => {
      const [u] = await tx
        .insert(users)
        .values({
          uid,
          email: emailLower,
          passwordHash,
          role: 'patient',
          fullName: parsed.data.fullName,
          phone: parsed.data.phone,
          isActive: true,
        })
        .returning();

      const existingPat = await tx
        .select()
        .from(patients)
        .where(sql`lower(${patients.email}) = ${emailLower}`)
        .limit(1);

      if (existingPat[0]) {
        await tx
          .update(patients)
          .set({
            userId: u.id,
            fullName: parsed.data.fullName,
            phone: parsed.data.phone,
            updatedAt: new Date(),
          })
          .where(eq(patients.id, existingPat[0].id));
      } else {
        await tx.insert(patients).values({
          userId: u.id,
          fullName: parsed.data.fullName,
          phone: parsed.data.phone,
          email: emailLower,
          isDemo: false,
        });
      }

      // Attach any previous guest appointments with same email
      await tx
        .update(appointments)
        .set({ userId: u.id })
        .where(sql`lower(${appointments.patientEmail}) = ${emailLower}`);

      return u;
    });

    const token = signSessionToken({
      userId: createdUser.id,
      uid: createdUser.uid,
      email: createdUser.email,
      role: createdUser.role,
    });

    res.status(201).json({
      token,
      user: {
        id: createdUser.id,
        email: createdUser.email,
        role: createdUser.role,
        fullName: createdUser.fullName,
        phone: createdUser.phone,
      },
    });
  } catch (err) {
    console.error('POST /api/auth/register failed:', err);
    res.status(500).json({ error: 'Registration failed. Please try again.' });
  }
});

const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(1, 'Password is required'),
});

apiRouter.post('/auth/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid credentials.' });
  }
  const emailLower = parsed.data.email.toLowerCase();

  try {
    const rows = await db
      .select()
      .from(users)
      .where(sql`lower(${users.email}) = ${emailLower}`)
      .limit(1);
    const user = rows[0];
    if (!user || !user.passwordHash || !verifyPassword(parsed.data.password, user.passwordHash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    if (!user.isActive) {
      return res.status(403).json({ error: 'This account has been deactivated by the clinic.' });
    }

    const token = signSessionToken({
      userId: user.id,
      uid: user.uid,
      email: user.email,
      role: user.role,
    });

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        fullName: user.fullName,
        phone: user.phone ?? '',
      },
    });
  } catch (err) {
    console.error('POST /api/auth/login failed:', err);
    res.status(500).json({ error: 'Login failed.' });
  }
});

apiRouter.post('/auth/google', requireAuth, async (req: AuthRequest, res) => {
  try {
    res.json({
      user: req.authUser,
    });
  } catch (err) {
    console.error('POST /api/auth/google failed:', err);
    res.status(500).json({ error: 'Unable to sync Google session.' });
  }
});

apiRouter.get('/auth/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const [pat] = await db
      .select()
      .from(patients)
      .where(or(eq(patients.userId, user.id), sql`lower(${patients.email}) = ${user.email.toLowerCase()}`))
      .limit(1);

    res.json({
      user,
      patient: pat ?? null,
    });
  } catch (err) {
    console.error('GET /api/auth/me failed:', err);
    res.status(500).json({ error: 'Unable to load account profile.' });
  }
});

const adminSetupSchema = z.object({
  fullName: z.string().trim().min(2).max(120).default('Clinic Administrator'),
  email: z.string().trim().email('Valid admin email is required').max(160),
  password: z.string().min(8, 'Admin password must be at least 8 characters').max(128),
});

apiRouter.post('/auth/admin/setup', async (req, res) => {
  const parsed = adminSetupSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid setup data.' });
  }

  try {
    const needsSetup = await computeAdminNeedsSetup();
    if (!needsSetup) {
      return res.status(403).json({ error: 'Administrator credentials are already configured.' });
    }

    const emailLower = parsed.data.email.toLowerCase();
    const passwordHash = hashPassword(parsed.data.password);

    const existing = await db
      .select()
      .from(users)
      .where(sql`lower(${users.email}) = ${emailLower}`)
      .limit(1);

    let adminUser: typeof users.$inferSelect;
    if (existing[0]) {
      const [updated] = await db
        .update(users)
        .set({
          role: 'admin',
          passwordHash,
          fullName: parsed.data.fullName,
          isActive: true,
          updatedAt: new Date(),
        })
        .where(eq(users.id, existing[0].id))
        .returning();
      adminUser = updated;
    } else {
      const [inserted] = await db
        .insert(users)
        .values({
          uid: `admin_${crypto.randomUUID()}`,
          email: emailLower,
          passwordHash,
          role: 'admin',
          fullName: parsed.data.fullName,
          phone: '',
          isActive: true,
        })
        .returning();
      adminUser = inserted;
    }

    const token = signSessionToken({
      userId: adminUser.id,
      uid: adminUser.uid,
      email: adminUser.email,
      role: 'admin',
    });

    res.status(201).json({
      token,
      user: {
        id: adminUser.id,
        email: adminUser.email,
        role: adminUser.role,
        fullName: adminUser.fullName,
        phone: adminUser.phone ?? '',
      },
    });
  } catch (err) {
    console.error('POST /api/auth/admin/setup failed:', err);
    res.status(500).json({ error: 'Unable to complete administrator setup.' });
  }
});

apiRouter.post('/auth/admin/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid credentials.' });
  }
  const emailLower = parsed.data.email.toLowerCase();
  const envAdminPass = process.env.ADMIN_PASSWORD?.trim();
  const envAdminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();

  try {
    // 1. Check process.env.ADMIN_PASSWORD override first
    if (envAdminPass) {
      const suppliedDigest = crypto.createHash('sha256').update(parsed.data.password).digest();
      const expectedDigest = crypto.createHash('sha256').update(envAdminPass).digest();
      const emailOk = !envAdminEmail || emailLower === envAdminEmail || isBootstrapAdminEmail(emailLower);

      if (emailOk && crypto.timingSafeEqual(suppliedDigest, expectedDigest)) {
        const existing = await db
          .select()
          .from(users)
          .where(sql`lower(${users.email}) = ${emailLower}`)
          .limit(1);

        let adminUser = existing[0];
        if (!adminUser) {
          const [inserted] = await db
            .insert(users)
            .values({
              uid: `admin_${crypto.randomUUID()}`,
              email: emailLower,
              role: 'admin',
              fullName: 'Clinic Administrator',
              isActive: true,
            })
            .returning();
          adminUser = inserted;
        } else if (adminUser.role !== 'admin') {
          const [updated] = await db
            .update(users)
            .set({ role: 'admin', updatedAt: new Date() })
            .where(eq(users.id, adminUser.id))
            .returning();
          adminUser = updated;
        }

        const token = signSessionToken({
          userId: adminUser.id,
          uid: adminUser.uid,
          email: adminUser.email,
          role: 'admin',
        });
        return res.json({
          token,
          user: {
            id: adminUser.id,
            email: adminUser.email,
            role: 'admin',
            fullName: adminUser.fullName,
            phone: adminUser.phone ?? '',
          },
        });
      }
      return res.status(401).json({ error: 'Invalid administrator credentials.' });
    }

    // 2. Database-stored scrypt admin password
    const rows = await db
      .select()
      .from(users)
      .where(and(sql`lower(${users.email}) = ${emailLower}`, eq(users.role, 'admin')))
      .limit(1);
    const adminUser = rows[0];
    if (!adminUser || !adminUser.passwordHash || !verifyPassword(parsed.data.password, adminUser.passwordHash)) {
      return res.status(401).json({ error: 'Invalid administrator email or password.' });
    }
    if (!adminUser.isActive) {
      return res.status(403).json({ error: 'Administrator account is disabled.' });
    }

    const token = signSessionToken({
      userId: adminUser.id,
      uid: adminUser.uid,
      email: adminUser.email,
      role: 'admin',
    });

    res.json({
      token,
      user: {
        id: adminUser.id,
        email: adminUser.email,
        role: 'admin',
        fullName: adminUser.fullName,
        phone: adminUser.phone ?? '',
      },
    });
  } catch (err) {
    console.error('POST /api/auth/admin/login failed:', err);
    res.status(500).json({ error: 'Administrator sign-in failed.' });
  }
});

// ============================================================
// PATIENT PORTAL ENDPOINTS (Strictly scoped to req.authUser)
// ============================================================

apiRouter.get('/patient/appointments', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const rows = await db
      .select({
        id: appointments.id,
        bookingCode: appointments.bookingCode,
        doctorId: appointments.doctorId,
        serviceId: appointments.serviceId,
        appointmentDate: appointments.appointmentDate,
        timeSlot: appointments.timeSlot,
        patientName: appointments.patientName,
        patientPhone: appointments.patientPhone,
        patientEmail: appointments.patientEmail,
        problemDescription: appointments.problemDescription,
        status: appointments.status,
        notes: appointments.notes,
        cancellationReason: appointments.cancellationReason,
        createdAt: appointments.createdAt,
        doctorName: doctors.name,
        doctorSpecialization: doctors.specialization,
        serviceName: services.name,
        durationLabel: services.durationLabel,
        price: services.price,
      })
      .from(appointments)
      .innerJoin(doctors, eq(appointments.doctorId, doctors.id))
      .innerJoin(services, eq(appointments.serviceId, services.id))
      .where(
        or(
          eq(appointments.userId, user.id),
          sql`lower(${appointments.patientEmail}) = ${user.email.toLowerCase()}`
        )
      )
      .orderBy(desc(appointments.appointmentDate), desc(appointments.timeSlot));

    res.json({ appointments: rows });
  } catch (err) {
    console.error('GET /api/patient/appointments failed:', err);
    res.status(500).json({ error: 'Unable to load your appointments.' });
  }
});

apiRouter.patch('/patient/appointments/:id/cancel', requireAuth, async (req: AuthRequest, res) => {
  const apptId = Number(req.params.id);
  if (!apptId) return res.status(400).json({ error: 'Invalid appointment ID.' });
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 300) : '';

  try {
    const user = req.authUser!;
    const rows = await db
      .select()
      .from(appointments)
      .where(
        and(
          eq(appointments.id, apptId),
          or(
            eq(appointments.userId, user.id),
            sql`lower(${appointments.patientEmail}) = ${user.email.toLowerCase()}`
          )
        )
      )
      .limit(1);

    const appt = rows[0];
    if (!appt) {
      return res.status(404).json({ error: 'Appointment not found for your account.' });
    }
    if (appt.status === 'Cancelled' || appt.status === 'Completed') {
      return res.status(400).json({ error: `Cannot cancel an appointment that is already ${appt.status}.` });
    }

    const [settings] = await db.select().from(clinicSettings).limit(1);
    const noticeHours = settings?.slotSettings?.cancellationNoticeHours ?? 12;
    const apptDateTime = new Date(`${appt.appointmentDate}T${appt.timeSlot}:00`);
    const hoursUntil = (apptDateTime.getTime() - Date.now()) / (1000 * 60 * 60);

    if (hoursUntil < noticeHours) {
      return res.status(400).json({
        error: `Clinic policy requires at least ${noticeHours} hours notice to cancel online. Please call ${settings?.phone || 'the clinic'} directly for urgent changes.`,
      });
    }

    const [updated] = await db
      .update(appointments)
      .set({
        status: 'Cancelled',
        cancelledBy: 'Patient',
        cancellationReason: reason || 'Cancelled by patient via Patient Portal',
        updatedAt: new Date(),
      })
      .where(eq(appointments.id, appt.id))
      .returning();

    const [doc] = await db.select().from(doctors).where(eq(doctors.id, appt.doctorId)).limit(1);
    const [svc] = await db.select().from(services).where(eq(services.id, appt.serviceId)).limit(1);

    const notificationResults = await dispatchAppointmentNotifications({
      appointmentId: updated.id,
      userId: user.id,
      recipientName: updated.patientName,
      recipientEmail: updated.patientEmail,
      recipientPhone: updated.patientPhone,
      bookingCode: updated.bookingCode,
      serviceName: svc?.name ?? 'Dental Consultation',
      doctorName: doc?.name ?? 'Clinic Dentist',
      appointmentDate: updated.appointmentDate,
      timeSlot: updated.timeSlot,
      eventType: 'cancelled',
      customNote: updated.cancellationReason || undefined,
    });

    res.json({ appointment: updated, notificationResults });
  } catch (err) {
    console.error('PATCH /api/patient/appointments/:id/cancel failed:', err);
    res.status(500).json({ error: 'Unable to cancel appointment.' });
  }
});

const patientProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(7).max(30),
  dateOfBirth: z.string().trim().max(30).optional().default(''),
  gender: z.string().trim().max(30).optional().default(''),
  address: z.string().trim().max(300).optional().default(''),
  medicalNotes: z.string().trim().max(1000).optional().default(''),
  emergencyContact: z.string().trim().max(160).optional().default(''),
});

apiRouter.put('/patient/profile', requireAuth, async (req: AuthRequest, res) => {
  const parsed = patientProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile data.' });
  }

  try {
    const user = req.authUser!;
    const data = parsed.data;

    await db
      .update(users)
      .set({
        fullName: data.fullName,
        phone: data.phone,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id));

    const existing = await db
      .select()
      .from(patients)
      .where(or(eq(patients.userId, user.id), sql`lower(${patients.email}) = ${user.email.toLowerCase()}`))
      .limit(1);

    let patientRow: typeof patients.$inferSelect;
    if (existing[0]) {
      const [updated] = await db
        .update(patients)
        .set({
          userId: user.id,
          fullName: data.fullName,
          phone: data.phone,
          dateOfBirth: data.dateOfBirth,
          gender: data.gender,
          address: data.address,
          medicalNotes: data.medicalNotes,
          emergencyContact: data.emergencyContact,
          updatedAt: new Date(),
        })
        .where(eq(patients.id, existing[0].id))
        .returning();
      patientRow = updated;
    } else {
      const [inserted] = await db
        .insert(patients)
        .values({
          userId: user.id,
          email: user.email,
          fullName: data.fullName,
          phone: data.phone,
          dateOfBirth: data.dateOfBirth,
          gender: data.gender,
          address: data.address,
          medicalNotes: data.medicalNotes,
          emergencyContact: data.emergencyContact,
          isDemo: false,
        })
        .returning();
      patientRow = inserted;
    }

    res.json({ patient: patientRow });
  } catch (err) {
    console.error('PUT /api/patient/profile failed:', err);
    res.status(500).json({ error: 'Unable to update patient profile.' });
  }
});

apiRouter.get('/patient/notifications', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const rows = await db
      .select()
      .from(notifications)
      .where(
        and(
          eq(notifications.channel, 'in_app'),
          or(
            eq(notifications.userId, user.id),
            sql`lower(${notifications.recipientEmail}) = ${user.email.toLowerCase()}`
          )
        )
      )
      .orderBy(desc(notifications.createdAt))
      .limit(50);

    res.json({ notifications: rows });
  } catch (err) {
    console.error('GET /api/patient/notifications failed:', err);
    res.status(500).json({ error: 'Unable to load notifications.' });
  }
});

apiRouter.patch('/patient/notifications/:id/read', requireAuth, async (req: AuthRequest, res) => {
  const notifId = Number(req.params.id);
  if (!notifId) return res.status(400).json({ error: 'Invalid notification ID.' });
  try {
    const user = req.authUser!;
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(
        and(
          eq(notifications.id, notifId),
          or(
            eq(notifications.userId, user.id),
            sql`lower(${notifications.recipientEmail}) = ${user.email.toLowerCase()}`
          )
        )
      );
    res.json({ ok: true });
  } catch (err) {
    console.error('PATCH /api/patient/notifications/:id/read failed:', err);
    res.status(500).json({ error: 'Unable to update notification.' });
  }
});

// ============================================================
// ADMIN DASHBOARD ENDPOINTS (Strictly requireAdmin)
// ============================================================

apiRouter.use('/admin', requireAuth, requireAdmin);

apiRouter.get('/admin/overview', async (_req, res) => {
  try {
    const todayStr = new Date().toISOString().slice(0, 10);
    const allAppts = await db.select().from(appointments);
    const [patCount] = await db.select({ value: count() }).from(patients);
    const [docCount] = await db.select({ value: count() }).from(doctors);
    const [svcCount] = await db.select({ value: count() }).from(services);
    const [msgCount] = await db.select({ value: count() }).from(contactMessages);

    const stats = {
      totalAppointments: allAppts.length,
      todayAppointments: allAppts.filter((a) => a.appointmentDate === todayStr).length,
      pendingRequests: allAppts.filter((a) => a.status === 'Pending').length,
      confirmedAppointments: allAppts.filter((a) => a.status === 'Confirmed').length,
      completedAppointments: allAppts.filter((a) => a.status === 'Completed').length,
      cancelledAppointments: allAppts.filter((a) => a.status === 'Cancelled').length,
      totalPatients: Number(patCount?.value ?? 0),
      totalDoctors: Number(docCount?.value ?? 0),
      totalServices: Number(svcCount?.value ?? 0),
      totalMessages: Number(msgCount?.value ?? 0),
    };

    const recentAppointments = await db
      .select({
        id: appointments.id,
        bookingCode: appointments.bookingCode,
        appointmentDate: appointments.appointmentDate,
        timeSlot: appointments.timeSlot,
        patientName: appointments.patientName,
        patientPhone: appointments.patientPhone,
        status: appointments.status,
        isDemo: appointments.isDemo,
        doctorName: doctors.name,
        serviceName: services.name,
      })
      .from(appointments)
      .innerJoin(doctors, eq(appointments.doctorId, doctors.id))
      .innerJoin(services, eq(appointments.serviceId, services.id))
      .orderBy(desc(appointments.createdAt))
      .limit(8);

    res.json({ stats, recentAppointments });
  } catch (err) {
    console.error('GET /api/admin/overview failed:', err);
    res.status(500).json({ error: 'Unable to load dashboard statistics.' });
  }
});

apiRouter.get('/admin/appointments', async (req, res) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const date = typeof req.query.date === 'string' ? req.query.date.trim() : '';
    const doctorId = req.query.doctorId ? Number(req.query.doctorId) : 0;
    const serviceId = req.query.serviceId ? Number(req.query.serviceId) : 0;
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';

    const rows = await db
      .select({
        id: appointments.id,
        bookingCode: appointments.bookingCode,
        patientId: appointments.patientId,
        userId: appointments.userId,
        doctorId: appointments.doctorId,
        serviceId: appointments.serviceId,
        appointmentDate: appointments.appointmentDate,
        timeSlot: appointments.timeSlot,
        patientName: appointments.patientName,
        patientPhone: appointments.patientPhone,
        patientEmail: appointments.patientEmail,
        problemDescription: appointments.problemDescription,
        status: appointments.status,
        notes: appointments.notes,
        cancelledBy: appointments.cancelledBy,
        cancellationReason: appointments.cancellationReason,
        isDemo: appointments.isDemo,
        createdAt: appointments.createdAt,
        doctorName: doctors.name,
        serviceName: services.name,
      })
      .from(appointments)
      .innerJoin(doctors, eq(appointments.doctorId, doctors.id))
      .innerJoin(services, eq(appointments.serviceId, services.id))
      .orderBy(desc(appointments.appointmentDate), desc(appointments.timeSlot));

    const filtered = rows.filter((r) => {
      if (date && r.appointmentDate !== date) return false;
      if (doctorId && r.doctorId !== doctorId) return false;
      if (serviceId && r.serviceId !== serviceId) return false;
      if (status && status !== 'All' && r.status !== status) return false;
      if (q) {
        const hay = `${r.patientName} ${r.patientPhone} ${r.patientEmail} ${r.bookingCode}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    res.json({ appointments: filtered });
  } catch (err) {
    console.error('GET /api/admin/appointments failed:', err);
    res.status(500).json({ error: 'Unable to fetch appointments.' });
  }
});

const adminCreateApptSchema = createAppointmentSchema.extend({
  status: z.enum(['Pending', 'Confirmed', 'Completed', 'Cancelled']).optional().default('Confirmed'),
  notes: z.string().trim().max(500).optional().default(''),
});

apiRouter.post('/admin/appointments', async (req, res) => {
  const parsed = adminCreateApptSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid appointment input.' });
  }
  const data = parsed.data;
  const emailLower = data.patientEmail.toLowerCase();

  try {
    const [doc] = await db.select().from(doctors).where(eq(doctors.id, data.doctorId)).limit(1);
    const [svc] = await db.select().from(services).where(eq(services.id, data.serviceId)).limit(1);
    if (!doc || !svc) return res.status(404).json({ error: 'Doctor or service not found.' });

    const created = await db.transaction(async (tx) => {
      if (data.status === 'Pending' || data.status === 'Confirmed') {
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
      }

      let patientId: number | null = null;
      const existingPat = await tx
        .select()
        .from(patients)
        .where(sql`lower(${patients.email}) = ${emailLower}`)
        .limit(1);
      if (existingPat[0]) {
        patientId = existingPat[0].id;
      } else {
        const [newPat] = await tx
          .insert(patients)
          .values({
            fullName: data.patientName,
            phone: data.patientPhone,
            email: emailLower,
            isDemo: false,
          })
          .returning();
        patientId = newPat.id;
      }

      const [inserted] = await tx
        .insert(appointments)
        .values({
          bookingCode: generateBookingCode(),
          patientId,
          doctorId: data.doctorId,
          serviceId: data.serviceId,
          appointmentDate: data.appointmentDate,
          timeSlot: data.timeSlot,
          patientName: data.patientName,
          patientPhone: data.patientPhone,
          patientEmail: emailLower,
          problemDescription: data.problemDescription,
          status: data.status,
          notes: data.notes,
          isDemo: false,
        })
        .returning();
      return inserted;
    });

    const notificationResults = await dispatchAppointmentNotifications({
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
      eventType: created.status === 'Confirmed' ? 'confirmed' : 'submitted',
    });

    res.status(201).json({ appointment: created, notificationResults });
  } catch (err: unknown) {
    const pgCode =
      (err as { code?: string; cause?: { code?: string } })?.code ||
      (err as { cause?: { code?: string } })?.cause?.code;
    if (pgCode === '23505') {
      return res.status(409).json({ error: 'Selected doctor already has a booking at this date and time.' });
    }
    console.error('POST /api/admin/appointments failed:', err);
    res.status(500).json({ error: 'Unable to create manual appointment.' });
  }
});

const adminUpdateApptSchema = z.object({
  status: z.enum(['Pending', 'Confirmed', 'Completed', 'Cancelled']).optional(),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  timeSlot: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  doctorId: z.coerce.number().int().positive().optional(),
  notes: z.string().max(1000).optional(),
  cancellationReason: z.string().max(500).optional(),
});

apiRouter.patch('/admin/appointments/:id', async (req, res) => {
  const apptId = Number(req.params.id);
  if (!apptId) return res.status(400).json({ error: 'Invalid appointment ID.' });

  const parsed = adminUpdateApptSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid update payload.' });
  }

  try {
    const [existing] = await db.select().from(appointments).where(eq(appointments.id, apptId)).limit(1);
    if (!existing) return res.status(404).json({ error: 'Appointment not found.' });

    const nextDate = parsed.data.appointmentDate ?? existing.appointmentDate;
    const nextSlot = parsed.data.timeSlot ?? existing.timeSlot;
    const nextDoctor = parsed.data.doctorId ?? existing.doctorId;
    const nextStatus = parsed.data.status ?? existing.status;

    const isRescheduled =
      nextDate !== existing.appointmentDate ||
      nextSlot !== existing.timeSlot ||
      nextDoctor !== existing.doctorId;

    const updated = await db.transaction(async (tx) => {
      if (nextStatus === 'Pending' || nextStatus === 'Confirmed') {
        const conflict = await tx
          .select({ id: appointments.id })
          .from(appointments)
          .where(
            and(
              ne(appointments.id, apptId),
              eq(appointments.doctorId, nextDoctor),
              eq(appointments.appointmentDate, nextDate),
              eq(appointments.timeSlot, nextSlot),
              inArray(appointments.status, ['Pending', 'Confirmed'])
            )
          )
          .limit(1);
        if (conflict.length > 0) {
          throw Object.assign(new Error('SLOT_TAKEN'), { code: '23505' });
        }
      }

      const [row] = await tx
        .update(appointments)
        .set({
          status: nextStatus,
          appointmentDate: nextDate,
          timeSlot: nextSlot,
          doctorId: nextDoctor,
          notes: parsed.data.notes !== undefined ? parsed.data.notes : existing.notes,
          cancelledBy: nextStatus === 'Cancelled' ? 'Admin' : existing.cancelledBy,
          cancellationReason:
            parsed.data.cancellationReason !== undefined
              ? parsed.data.cancellationReason
              : existing.cancellationReason,
          updatedAt: new Date(),
        })
        .where(eq(appointments.id, apptId))
        .returning();
      return row;
    });

    const [doc] = await db.select().from(doctors).where(eq(doctors.id, updated.doctorId)).limit(1);
    const [svc] = await db.select().from(services).where(eq(services.id, updated.serviceId)).limit(1);

    let notificationResults: Awaited<ReturnType<typeof dispatchAppointmentNotifications>> = [];
    if (isRescheduled) {
      notificationResults = await dispatchAppointmentNotifications({
        appointmentId: updated.id,
        userId: updated.userId,
        recipientName: updated.patientName,
        recipientEmail: updated.patientEmail,
        recipientPhone: updated.patientPhone,
        bookingCode: updated.bookingCode,
        serviceName: svc?.name ?? 'Dental Consultation',
        doctorName: doc?.name ?? 'Clinic Dentist',
        appointmentDate: updated.appointmentDate,
        timeSlot: updated.timeSlot,
        eventType: 'rescheduled',
      });
    } else if (updated.status === 'Confirmed' && existing.status !== 'Confirmed') {
      notificationResults = await dispatchAppointmentNotifications({
        appointmentId: updated.id,
        userId: updated.userId,
        recipientName: updated.patientName,
        recipientEmail: updated.patientEmail,
        recipientPhone: updated.patientPhone,
        bookingCode: updated.bookingCode,
        serviceName: svc?.name ?? 'Dental Consultation',
        doctorName: doc?.name ?? 'Clinic Dentist',
        appointmentDate: updated.appointmentDate,
        timeSlot: updated.timeSlot,
        eventType: 'confirmed',
      });
    } else if (updated.status === 'Cancelled' && existing.status !== 'Cancelled') {
      notificationResults = await dispatchAppointmentNotifications({
        appointmentId: updated.id,
        userId: updated.userId,
        recipientName: updated.patientName,
        recipientEmail: updated.patientEmail,
        recipientPhone: updated.patientPhone,
        bookingCode: updated.bookingCode,
        serviceName: svc?.name ?? 'Dental Consultation',
        doctorName: doc?.name ?? 'Clinic Dentist',
        appointmentDate: updated.appointmentDate,
        timeSlot: updated.timeSlot,
        eventType: 'cancelled',
        customNote: updated.cancellationReason || undefined,
      });
    }

    res.json({ appointment: updated, notificationResults });
  } catch (err: unknown) {
    const pgCode =
      (err as { code?: string; cause?: { code?: string } })?.code ||
      (err as { cause?: { code?: string } })?.cause?.code;
    if (pgCode === '23505') {
      return res.status(409).json({ error: 'Target time slot is already reserved for that dentist.' });
    }
    console.error('PATCH /api/admin/appointments/:id failed:', err);
    res.status(500).json({ error: 'Unable to update appointment.' });
  }
});

// ---- Doctor Management ----

apiRouter.get('/admin/doctors', async (_req, res) => {
  try {
    const docRows = await db.select().from(doctors).orderBy(asc(doctors.displayOrder), asc(doctors.id));
    const availRows = await db.select().from(doctorAvailability);
    const byDoc: Record<number, (typeof availRows)[number][]> = {};
    for (const row of availRows) {
      if (!byDoc[row.doctorId]) byDoc[row.doctorId] = [];
      byDoc[row.doctorId].push(row);
    }
    res.json({
      doctors: docRows.map((d) => ({ ...d, availability: byDoc[d.id] ?? [] })),
    });
  } catch (err) {
    console.error('GET /api/admin/doctors failed:', err);
    res.status(500).json({ error: 'Unable to load doctors.' });
  }
});

const doctorSchema = z.object({
  name: z.string().trim().min(2).max(120),
  qualification: z.string().trim().min(2).max(160),
  specialization: z.string().trim().min(2).max(160),
  experienceYears: z.coerce.number().int().min(0).max(70),
  bio: z.string().trim().min(10).max(2000),
  photoUrl: z
    .string()
    .trim()
    .refine(isSafeImageUrl, 'Invalid image URL')
    .default('/src/assets/images/dr_narayan_portrait_1796996959107.jpg'),
  consultationDays: z.array(z.string()).min(1),
  consultationTimings: z.string().trim().min(3).max(100),
  isActive: z.boolean().optional().default(true),
});

const DAY_MAP: Record<string, number> = {
  Sunday: 0,
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6,
};

apiRouter.post('/admin/doctors', async (req, res) => {
  const parsed = doctorSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid doctor profile.' });
  }

  try {
    const [created] = await db
      .insert(doctors)
      .values({
        ...parsed.data,
        isDemo: false,
      })
      .returning();

    const availRows = parsed.data.consultationDays
      .map((day) => DAY_MAP[day])
      .filter((d): d is number => d !== undefined)
      .map((dow) => ({
        doctorId: created.id,
        dayOfWeek: dow,
        startTime: '09:00',
        endTime: '17:30',
        slotDurationMinutes: 30,
        isAvailable: true,
      }));

    if (availRows.length > 0) {
      await db.insert(doctorAvailability).values(availRows);
    }

    res.status(201).json({ doctor: created });
  } catch (err) {
    console.error('POST /api/admin/doctors failed:', err);
    res.status(500).json({ error: 'Unable to create doctor profile.' });
  }
});

apiRouter.put('/admin/doctors/:id', async (req, res) => {
  const docId = Number(req.params.id);
  if (!docId) return res.status(400).json({ error: 'Invalid doctor ID.' });
  const parsed = doctorSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid doctor update.' });
  }

  try {
    const [updated] = await db
      .update(doctors)
      .set({
        ...parsed.data,
        updatedAt: new Date(),
      })
      .where(eq(doctors.id, docId))
      .returning();

    if (!updated) return res.status(404).json({ error: 'Doctor not found.' });
    res.json({ doctor: updated });
  } catch (err) {
    console.error('PUT /api/admin/doctors/:id failed:', err);
    res.status(500).json({ error: 'Unable to update doctor profile.' });
  }
});

apiRouter.put('/admin/doctors/:id/availability', async (req, res) => {
  const docId = Number(req.params.id);
  if (!docId) return res.status(400).json({ error: 'Invalid doctor ID.' });

  const schema = z.object({
    schedule: z.array(
      z.object({
        dayOfWeek: z.coerce.number().int().min(0).max(6),
        startTime: z.string().regex(/^\d{2}:\d{2}$/),
        endTime: z.string().regex(/^\d{2}:\d{2}$/),
        slotDurationMinutes: z.coerce.number().int().min(15).max(120),
        isAvailable: z.boolean(),
      })
    ),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid schedule format.' });
  }

  try {
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    await db.transaction(async (tx) => {
      await tx.delete(doctorAvailability).where(eq(doctorAvailability.doctorId, docId));
      if (parsed.data.schedule.length > 0) {
        await tx.insert(doctorAvailability).values(
          parsed.data.schedule.map((row) => ({
            doctorId: docId,
            dayOfWeek: row.dayOfWeek,
            startTime: row.startTime,
            endTime: row.endTime,
            slotDurationMinutes: row.slotDurationMinutes,
            isAvailable: row.isAvailable,
          }))
        );
      }
      const activeDays = parsed.data.schedule
        .filter((s) => s.isAvailable)
        .map((s) => dayNames[s.dayOfWeek]);
      await tx
        .update(doctors)
        .set({ consultationDays: activeDays, updatedAt: new Date() })
        .where(eq(doctors.id, docId));
    });

    const updatedRows = await db
      .select()
      .from(doctorAvailability)
      .where(eq(doctorAvailability.doctorId, docId));
    res.json({ availability: updatedRows });
  } catch (err) {
    console.error('PUT /api/admin/doctors/:id/availability failed:', err);
    res.status(500).json({ error: 'Unable to update doctor availability.' });
  }
});

apiRouter.delete('/admin/doctors/:id', async (req, res) => {
  const docId = Number(req.params.id);
  if (!docId) return res.status(400).json({ error: 'Invalid doctor ID.' });

  try {
    const [apptCount] = await db
      .select({ value: count() })
      .from(appointments)
      .where(eq(appointments.doctorId, docId));

    if (Number(apptCount?.value ?? 0) > 0) {
      // Preserve referential appointment history by deactivating instead of hard-deleting
      const [deactivated] = await db
        .update(doctors)
        .set({ isActive: false, updatedAt: new Date() })
        .where(eq(doctors.id, docId))
        .returning();
      return res.json({
        deleted: false,
        deactivated: true,
        doctor: deactivated,
        message: 'Doctor has existing appointment history and was deactivated instead of deleted.',
      });
    }

    await db.delete(doctors).where(eq(doctors.id, docId));
    res.json({ deleted: true });
  } catch (err) {
    console.error('DELETE /api/admin/doctors/:id failed:', err);
    res.status(500).json({ error: 'Unable to remove doctor.' });
  }
});

// ---- Service Management ----

apiRouter.get('/admin/services', async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(services)
      .orderBy(asc(services.displayOrder), asc(services.id));
    res.json({ services: rows });
  } catch (err) {
    console.error('GET /api/admin/services failed:', err);
    res.status(500).json({ error: 'Unable to load services.' });
  }
});

const serviceSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9-]+$/, 'Slug must contain lowercase letters, numbers, and hyphens only')
    .optional(),
  category: z.string().trim().min(2).max(80),
  shortDescription: z.string().trim().min(10).max(300),
  description: z.string().trim().min(15).max(3000),
  benefits: z.array(z.string().trim().min(2)).min(1),
  procedureSteps: z.array(z.string().trim().min(2)).min(1),
  faqs: z
    .array(z.object({ question: z.string().trim().min(3), answer: z.string().trim().min(3) }))
    .default([]),
  price: z.coerce.number().int().min(0),
  durationMinutes: z.coerce.number().int().min(10).max(480),
  durationLabel: z.string().trim().min(2).max(80),
  imageUrl: z
    .string()
    .trim()
    .refine(isSafeImageUrl, 'Invalid service image URL')
    .default('/assets/clinic/operatory_suite.png'),
  isPublished: z.boolean().optional().default(true),
  isFeatured: z.boolean().optional().default(false),
});

apiRouter.post('/admin/services', async (req, res) => {
  const parsed = serviceSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid service data.' });
  }
  const slug =
    parsed.data.slug ||
    parsed.data.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

  try {
    const [created] = await db
      .insert(services)
      .values({
        ...parsed.data,
        slug,
        isDemo: false,
      })
      .returning();
    res.status(201).json({ service: created });
  } catch (err) {
    console.error('POST /api/admin/services failed:', err);
    res.status(500).json({ error: 'Unable to create service (slug may already exist).' });
  }
});

const serviceUpdateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9-]+$/, 'Slug must contain lowercase letters, numbers, and hyphens only')
    .optional(),
  category: z.string().trim().min(2).max(80).optional(),
  shortDescription: z.string().trim().min(10).max(300).optional(),
  description: z.string().trim().min(15).max(3000).optional(),
  benefits: z.array(z.string().trim().min(2)).min(1).optional(),
  procedureSteps: z.array(z.string().trim().min(2)).min(1).optional(),
  faqs: z
    .array(z.object({ question: z.string().trim().min(3), answer: z.string().trim().min(3) }))
    .optional(),
  price: z.coerce.number().int().min(0).optional(),
  durationMinutes: z.coerce.number().int().min(10).max(480).optional(),
  durationLabel: z.string().trim().min(2).max(80).optional(),
  imageUrl: z
    .string()
    .trim()
    .refine(isSafeImageUrl, 'Invalid service image URL')
    .optional(),
  isPublished: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
});

apiRouter.put('/admin/services/:id', async (req, res) => {
  const svcId = Number(req.params.id);
  if (!svcId) return res.status(400).json({ error: 'Invalid service ID.' });
  const parsed = serviceUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid service update.' });
  }

  try {
    const [updated] = await db
      .update(services)
      .set({
        ...parsed.data,
        updatedAt: new Date(),
      })
      .where(eq(services.id, svcId))
      .returning();
    if (!updated) return res.status(404).json({ error: 'Service not found.' });
    res.json({ service: updated });
  } catch (err) {
    console.error('PUT /api/admin/services/:id failed:', err);
    res.status(500).json({ error: 'Unable to update service.' });
  }
});

apiRouter.delete('/admin/services/:id', async (req, res) => {
  const svcId = Number(req.params.id);
  if (!svcId) return res.status(400).json({ error: 'Invalid service ID.' });
  try {
    const [apptCount] = await db
      .select({ value: count() })
      .from(appointments)
      .where(eq(appointments.serviceId, svcId));
    if (Number(apptCount?.value ?? 0) > 0) {
      const [hidden] = await db
        .update(services)
        .set({ isPublished: false, updatedAt: new Date() })
        .where(eq(services.id, svcId))
        .returning();
      return res.json({
        deleted: false,
        service: hidden,
        message: 'Service has existing appointments and was unpublished instead of deleted.',
      });
    }
    await db.delete(services).where(eq(services.id, svcId));
    res.json({ deleted: true });
  } catch (err) {
    console.error('DELETE /api/admin/services/:id failed:', err);
    res.status(500).json({ error: 'Unable to delete service.' });
  }
});

// ---- Patient Management ----

apiRouter.get('/admin/patients', async (req, res) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const rows = await db
      .select({
        id: patients.id,
        userId: patients.userId,
        fullName: patients.fullName,
        phone: patients.phone,
        email: patients.email,
        dateOfBirth: patients.dateOfBirth,
        gender: patients.gender,
        address: patients.address,
        medicalNotes: patients.medicalNotes,
        emergencyContact: patients.emergencyContact,
        isDemo: patients.isDemo,
        createdAt: patients.createdAt,
        accountActive: users.isActive,
      })
      .from(patients)
      .leftJoin(users, eq(patients.userId, users.id))
      .orderBy(desc(patients.createdAt));

    const filtered = q
      ? rows.filter((p) =>
          `${p.fullName} ${p.phone} ${p.email}`.toLowerCase().includes(q)
        )
      : rows;
    res.json({ patients: filtered });
  } catch (err) {
    console.error('GET /api/admin/patients failed:', err);
    res.status(500).json({ error: 'Unable to load patients.' });
  }
});

apiRouter.get('/admin/patients/:id/history', async (req, res) => {
  const patId = Number(req.params.id);
  if (!patId) return res.status(400).json({ error: 'Invalid patient ID.' });

  try {
    const [pat] = await db.select().from(patients).where(eq(patients.id, patId)).limit(1);
    if (!pat) return res.status(404).json({ error: 'Patient not found.' });

    const history = await db
      .select({
        id: appointments.id,
        bookingCode: appointments.bookingCode,
        appointmentDate: appointments.appointmentDate,
        timeSlot: appointments.timeSlot,
        status: appointments.status,
        problemDescription: appointments.problemDescription,
        notes: appointments.notes,
        doctorName: doctors.name,
        serviceName: services.name,
      })
      .from(appointments)
      .innerJoin(doctors, eq(appointments.doctorId, doctors.id))
      .innerJoin(services, eq(appointments.serviceId, services.id))
      .where(
        or(
          eq(appointments.patientId, patId),
          sql`lower(${appointments.patientEmail}) = ${pat.email.toLowerCase()}`
        )
      )
      .orderBy(desc(appointments.appointmentDate));

    res.json({ patient: pat, history });
  } catch (err) {
    console.error('GET /api/admin/patients/:id/history failed:', err);
    res.status(500).json({ error: 'Unable to load patient appointment history.' });
  }
});

apiRouter.put('/admin/patients/:id', async (req, res) => {
  const patId = Number(req.params.id);
  if (!patId) return res.status(400).json({ error: 'Invalid patient ID.' });
  const parsed = patientProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid patient details.' });
  }

  try {
    const [updated] = await db
      .update(patients)
      .set({
        ...parsed.data,
        updatedAt: new Date(),
      })
      .where(eq(patients.id, patId))
      .returning();
    if (!updated) return res.status(404).json({ error: 'Patient not found.' });
    res.json({ patient: updated });
  } catch (err) {
    console.error('PUT /api/admin/patients/:id failed:', err);
    res.status(500).json({ error: 'Unable to update patient record.' });
  }
});

apiRouter.patch('/admin/patients/:id/account', async (req, res) => {
  const patId = Number(req.params.id);
  const isActive = Boolean(req.body?.isActive);
  if (!patId) return res.status(400).json({ error: 'Invalid patient ID.' });

  try {
    const [pat] = await db.select().from(patients).where(eq(patients.id, patId)).limit(1);
    if (!pat || !pat.userId) {
      return res.status(400).json({ error: 'This patient does not have a registered portal account.' });
    }
    const [updatedUser] = await db
      .update(users)
      .set({ isActive, updatedAt: new Date() })
      .where(eq(users.id, pat.userId))
      .returning();
    res.json({ isActive: updatedUser.isActive });
  } catch (err) {
    console.error('PATCH /api/admin/patients/:id/account failed:', err);
    res.status(500).json({ error: 'Unable to update patient account status.' });
  }
});

// ---- Website & Clinic Settings Management ----

apiRouter.put('/admin/website', async (req, res) => {
  try {
    const [existing] = await db.select().from(clinicSettings).limit(1);
    if (!existing) return res.status(404).json({ error: 'Settings not initialized.' });

    const body = req.body ?? {};
    const [updated] = await db
      .update(clinicSettings)
      .set({
        clinicName: typeof body.clinicName === 'string' ? body.clinicName.trim() : existing.clinicName,
        tagline: typeof body.tagline === 'string' ? body.tagline.trim() : existing.tagline,
        logoUrl:
          typeof body.logoUrl === 'string' && isSafeImageUrl(body.logoUrl)
            ? body.logoUrl.trim()
            : existing.logoUrl,
        heroHeadline:
          typeof body.heroHeadline === 'string' ? body.heroHeadline.trim() : existing.heroHeadline,
        heroSubtitle:
          typeof body.heroSubtitle === 'string' ? body.heroSubtitle.trim() : existing.heroSubtitle,
        heroImageUrl:
          typeof body.heroImageUrl === 'string' && isSafeImageUrl(body.heroImageUrl)
            ? body.heroImageUrl.trim()
            : existing.heroImageUrl,
        aboutIntro: typeof body.aboutIntro === 'string' ? body.aboutIntro.trim() : existing.aboutIntro,
        mission: typeof body.mission === 'string' ? body.mission.trim() : existing.mission,
        vision: typeof body.vision === 'string' ? body.vision.trim() : existing.vision,
        philosophy: typeof body.philosophy === 'string' ? body.philosophy.trim() : existing.philosophy,
        safetyNote: typeof body.safetyNote === 'string' ? body.safetyNote.trim() : existing.safetyNote,
        address: typeof body.address === 'string' ? body.address.trim() : existing.address,
        phone: typeof body.phone === 'string' ? body.phone.trim() : existing.phone,
        whatsappNumber:
          typeof body.whatsappNumber === 'string' ? body.whatsappNumber.trim() : existing.whatsappNumber,
        emergencyPhone:
          typeof body.emergencyPhone === 'string' ? body.emergencyPhone.trim() : existing.emergencyPhone,
        email: typeof body.email === 'string' ? body.email.trim() : existing.email,
        workingHours: Array.isArray(body.workingHours) ? body.workingHours : existing.workingHours,
        socialLinks: body.socialLinks ? body.socialLinks : existing.socialLinks,
        faqs: Array.isArray(body.faqs) ? body.faqs : existing.faqs,
        slotSettings: body.slotSettings ? body.slotSettings : existing.slotSettings,
        holidays: Array.isArray(body.holidays) ? body.holidays : existing.holidays,
        bookingEnabled:
          typeof body.bookingEnabled === 'boolean' ? body.bookingEnabled : existing.bookingEnabled,
        notificationSettings: body.notificationSettings
          ? body.notificationSettings
          : existing.notificationSettings,
        updatedAt: new Date(),
      })
      .where(eq(clinicSettings.id, existing.id))
      .returning();

    res.json({ settings: updated });
  } catch (err) {
    console.error('PUT /api/admin/website failed:', err);
    res.status(500).json({ error: 'Unable to update website settings.' });
  }
});

apiRouter.put('/admin/password', async (req: AuthRequest, res) => {
  const schema = z.object({
    currentPassword: z.string().min(1),
    newPassword: z.string().min(8, 'New password must be at least 8 characters').max(128),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid password input.' });
  }

  try {
    const user = req.authUser!;
    const [dbUser] = await db.select().from(users).where(eq(users.id, user.id)).limit(1);
    if (!dbUser) return res.status(404).json({ error: 'Admin user not found.' });

    if (dbUser.passwordHash && !verifyPassword(parsed.data.currentPassword, dbUser.passwordHash)) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }

    await db
      .update(users)
      .set({
        passwordHash: hashPassword(parsed.data.newPassword),
        updatedAt: new Date(),
      })
      .where(eq(users.id, dbUser.id));

    res.json({
      ok: true,
      envOverrideActive: Boolean(process.env.ADMIN_PASSWORD?.trim()),
      message: process.env.ADMIN_PASSWORD?.trim()
        ? 'Database password updated. Note: ADMIN_PASSWORD environment variable currently takes precedence.'
        : 'Administrator password updated successfully.',
    });
  } catch (err) {
    console.error('PUT /api/admin/password failed:', err);
    res.status(500).json({ error: 'Unable to update administrator password.' });
  }
});

// ---- Gallery & Testimonials Management ----

apiRouter.get('/admin/gallery', async (_req, res) => {
  try {
    const rows = await db.select().from(galleryItems).orderBy(desc(galleryItems.id));
    res.json({ gallery: rows });
  } catch (err) {
    console.error('GET /api/admin/gallery failed:', err);
    res.status(500).json({ error: 'Unable to fetch gallery items.' });
  }
});

apiRouter.post('/admin/gallery', async (req, res) => {
  const schema = z.object({
    title: z.string().trim().min(2).max(160),
    category: z.enum(['Before & After', 'Clinic Facility', 'Equipment']),
    imageUrl: z.string().trim().min(1).refine(isSafeImageUrl, 'Invalid image URL'),
    beforeSummary: z.string().trim().max(400).optional().default(''),
    afterSummary: z.string().trim().max(400).optional().default(''),
    description: z.string().trim().min(4).max(1000),
    treatmentDuration: z.string().trim().max(80).optional().default(''),
    isPublished: z.boolean().optional().default(true),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid gallery item.' });
  }
  try {
    const [created] = await db
      .insert(galleryItems)
      .values({ ...parsed.data, isDemo: false })
      .returning();
    res.status(201).json({ item: created });
  } catch (err) {
    console.error('POST /api/admin/gallery failed:', err);
    res.status(500).json({ error: 'Unable to add gallery item.' });
  }
});

apiRouter.delete('/admin/gallery/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid ID.' });
  try {
    await db.delete(galleryItems).where(eq(galleryItems.id, id));
    res.json({ deleted: true });
  } catch (err) {
    console.error('DELETE /api/admin/gallery/:id failed:', err);
    res.status(500).json({ error: 'Unable to delete gallery item.' });
  }
});

apiRouter.get('/admin/testimonials', async (_req, res) => {
  try {
    const rows = await db.select().from(testimonials).orderBy(desc(testimonials.id));
    res.json({ testimonials: rows });
  } catch (err) {
    console.error('GET /api/admin/testimonials failed:', err);
    res.status(500).json({ error: 'Unable to fetch testimonials.' });
  }
});

apiRouter.post('/admin/testimonials', async (req, res) => {
  const schema = z.object({
    patientName: z.string().trim().min(2).max(120),
    treatment: z.string().trim().min(2).max(160),
    rating: z.coerce.number().int().min(1).max(5).default(5),
    quote: z.string().trim().min(10).max(1000),
    outcomeSummary: z.string().trim().min(3).max(200),
    isPublished: z.boolean().optional().default(true),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid testimonial.' });
  }
  try {
    const [created] = await db
      .insert(testimonials)
      .values({ ...parsed.data, isDemo: false })
      .returning();
    res.status(201).json({ testimonial: created });
  } catch (err) {
    console.error('POST /api/admin/testimonials failed:', err);
    res.status(500).json({ error: 'Unable to add testimonial.' });
  }
});

apiRouter.delete('/admin/testimonials/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid ID.' });
  try {
    await db.delete(testimonials).where(eq(testimonials.id, id));
    res.json({ deleted: true });
  } catch (err) {
    console.error('DELETE /api/admin/testimonials/:id failed:', err);
    res.status(500).json({ error: 'Unable to delete testimonial.' });
  }
});

apiRouter.get('/admin/notifications', async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(notifications)
      .orderBy(desc(notifications.createdAt))
      .limit(100);
    res.json({
      notifications: rows,
      gatewayStatus: {
        emailConfigured: Boolean(process.env.RESEND_API_KEY?.trim()),
        whatsappConfigured: Boolean(
          process.env.WHATSAPP_API_TOKEN?.trim() && process.env.WHATSAPP_PHONE_NUMBER_ID?.trim()
        ),
      },
    });
  } catch (err) {
    console.error('GET /api/admin/notifications failed:', err);
    res.status(500).json({ error: 'Unable to load notification logs.' });
  }
});

apiRouter.get('/admin/messages', async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(contactMessages)
      .orderBy(desc(contactMessages.createdAt))
      .limit(100);
    res.json({ messages: rows });
  } catch (err) {
    console.error('GET /api/admin/messages failed:', err);
    res.status(500).json({ error: 'Unable to load contact inquiries.' });
  }
});

// ---- Secure Local Image Upload for Admin (Doctor/Service/Gallery) ----

apiRouter.post('/admin/upload', async (req, res) => {
  try {
    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    const match = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      return res.status(400).json({ error: 'Only PNG, JPEG, or WEBP images are supported.' });
    }
    const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
    const buf = Buffer.from(match[2], 'base64');
    if (buf.byteLength > 4 * 1024 * 1024) {
      return res.status(400).json({ error: 'Image must be 4 MB or smaller.' });
    }

    // Serverless deployments (Netlify Functions) have a read-only filesystem: store validated inline raster image
    if (process.env.NETLIFY === 'true' || process.env.AWS_LAMBDA_FUNCTION_NAME) {
      if (buf.byteLength > 1.5 * 1024 * 1024) {
        return res.status(400).json({ error: 'Serverless image uploads must be 1.5 MB or smaller.' });
      }
      return res.status(201).json({ url: dataUrl });
    }

    try {
      const uploadsDir = path.resolve(process.cwd(), 'public', 'uploads');
      fs.mkdirSync(uploadsDir, { recursive: true });
      const safeFilename = `${crypto.randomUUID()}.${ext}`;
      const targetPath = path.resolve(uploadsDir, safeFilename);
      if (!targetPath.startsWith(uploadsDir + path.sep)) {
        return res.status(400).json({ error: 'Invalid upload destination.' });
      }
      fs.writeFileSync(targetPath, buf);
      return res.status(201).json({ url: `/uploads/${safeFilename}` });
    } catch {
      if (buf.byteLength > 1.5 * 1024 * 1024) {
        return res.status(400).json({ error: 'Image must be 1.5 MB or smaller on read-only hosts.' });
      }
      return res.status(201).json({ url: dataUrl });
    }
  } catch (err) {
    console.error('POST /api/admin/upload failed:', err);
    res.status(500).json({ error: 'Unable to upload image.' });
  }
});
