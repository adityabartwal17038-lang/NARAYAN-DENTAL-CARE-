import { relations, sql } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export interface ServiceFaq {
  question: string;
  answer: string;
}

export interface WorkingHoursItem {
  day: string;
  hours: string;
  isClosed: boolean;
}

export interface SlotSettings {
  slotDurationMinutes: number;
  maxAdvanceDays: number;
  cancellationNoticeHours: number;
}

export interface SocialLinks {
  instagram: string;
  facebook: string;
  linkedin: string;
  youtube: string;
}

export interface NotificationSettings {
  emailFrom: string;
  whatsappBusinessNumber: string;
  sendOnSubmit: boolean;
  sendOnConfirm: boolean;
  sendOnCancel: boolean;
  sendOnReschedule: boolean;
}

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash'),
  role: text('role').notNull().default('patient'),
  fullName: text('full_name').notNull(),
  phone: text('phone').default(''),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const patients = pgTable('patients', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  fullName: text('full_name').notNull(),
  phone: text('phone').notNull(),
  email: text('email').notNull().unique(),
  dateOfBirth: text('date_of_birth').default(''),
  gender: text('gender').default(''),
  address: text('address').default(''),
  medicalNotes: text('medical_notes').default(''),
  emergencyContact: text('emergency_contact').default(''),
  isDemo: boolean('is_demo').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const doctors = pgTable('doctors', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  qualification: text('qualification').notNull(),
  specialization: text('specialization').notNull(),
  experienceYears: integer('experience_years').notNull().default(5),
  bio: text('bio').notNull(),
  photoUrl: text('photo_url').notNull(),
  consultationDays: jsonb('consultation_days').$type<string[]>().notNull(),
  consultationTimings: text('consultation_timings').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  isDemo: boolean('is_demo').notNull().default(false),
  displayOrder: integer('display_order').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const doctorAvailability = pgTable('doctor_availability', {
  id: serial('id').primaryKey(),
  doctorId: integer('doctor_id')
    .references(() => doctors.id, { onDelete: 'cascade' })
    .notNull(),
  dayOfWeek: integer('day_of_week').notNull(), // 0 = Sun, 1 = Mon ... 6 = Sat
  startTime: text('start_time').notNull(), // HH:mm
  endTime: text('end_time').notNull(), // HH:mm
  slotDurationMinutes: integer('slot_duration_minutes').notNull().default(30),
  isAvailable: boolean('is_available').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const services = pgTable('services', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  category: text('category').notNull(),
  shortDescription: text('short_description').notNull(),
  description: text('description').notNull(),
  benefits: jsonb('benefits').$type<string[]>().notNull(),
  procedureSteps: jsonb('procedure_steps').$type<string[]>().notNull(),
  faqs: jsonb('faqs').$type<ServiceFaq[]>().notNull(),
  price: integer('price').notNull().default(0),
  durationMinutes: integer('duration_minutes').notNull().default(45),
  durationLabel: text('duration_label').notNull(),
  imageUrl: text('image_url').notNull(),
  isPublished: boolean('is_published').notNull().default(true),
  isFeatured: boolean('is_featured').notNull().default(false),
  isDemo: boolean('is_demo').notNull().default(false),
  displayOrder: integer('display_order').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const appointments = pgTable(
  'appointments',
  {
    id: serial('id').primaryKey(),
    bookingCode: text('booking_code').notNull().unique(),
    patientId: integer('patient_id').references(() => patients.id, { onDelete: 'set null' }),
    userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
    doctorId: integer('doctor_id')
      .references(() => doctors.id, { onDelete: 'restrict' })
      .notNull(),
    serviceId: integer('service_id')
      .references(() => services.id, { onDelete: 'restrict' })
      .notNull(),
    appointmentDate: text('appointment_date').notNull(), // YYYY-MM-DD
    timeSlot: text('time_slot').notNull(), // HH:mm
    patientName: text('patient_name').notNull(),
    patientPhone: text('patient_phone').notNull(),
    patientEmail: text('patient_email').notNull(),
    problemDescription: text('problem_description').default(''),
    status: text('status').notNull().default('Pending'), // Pending | Confirmed | Completed | Cancelled
    notes: text('notes').default(''),
    cancelledBy: text('cancelled_by').default(''),
    cancellationReason: text('cancellation_reason').default(''),
    isDemo: boolean('is_demo').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('uniq_active_doctor_slot')
      .on(table.doctorId, table.appointmentDate, table.timeSlot)
      .where(sql`${table.status} IN ('Pending', 'Confirmed')`),
  ]
);

export const clinicSettings = pgTable('clinic_settings', {
  id: serial('id').primaryKey(),
  clinicName: text('clinic_name').notNull(),
  tagline: text('tagline').notNull(),
  logoUrl: text('logo_url').default(''),
  heroHeadline: text('hero_headline').notNull(),
  heroSubtitle: text('hero_subtitle').notNull(),
  heroImageUrl: text('hero_image_url').notNull(),
  aboutIntro: text('about_intro').notNull(),
  mission: text('mission').notNull(),
  vision: text('vision').notNull(),
  philosophy: text('philosophy').notNull(),
  safetyNote: text('safety_note').notNull(),
  address: text('address').notNull(),
  latitude: text('latitude').notNull(),
  longitude: text('longitude').notNull(),
  phone: text('phone').notNull(),
  whatsappNumber: text('whatsapp_number').notNull(),
  emergencyPhone: text('emergency_phone').notNull(),
  email: text('email').notNull(),
  workingHours: jsonb('working_hours').$type<WorkingHoursItem[]>().notNull(),
  slotSettings: jsonb('slot_settings').$type<SlotSettings>().notNull(),
  holidays: jsonb('holidays').$type<string[]>().notNull(),
  bookingEnabled: boolean('booking_enabled').notNull().default(true),
  socialLinks: jsonb('social_links').$type<SocialLinks>().notNull(),
  notificationSettings: jsonb('notification_settings').$type<NotificationSettings>().notNull(),
  faqs: jsonb('faqs').$type<ServiceFaq[]>().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const testimonials = pgTable('testimonials', {
  id: serial('id').primaryKey(),
  patientName: text('patient_name').notNull(),
  treatment: text('treatment').notNull(),
  rating: integer('rating').notNull().default(5),
  quote: text('quote').notNull(),
  outcomeSummary: text('outcome_summary').notNull(),
  isPublished: boolean('is_published').notNull().default(true),
  isDemo: boolean('is_demo').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const galleryItems = pgTable('gallery_items', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  category: text('category').notNull(), // Before & After | Clinic Facility | Equipment
  imageUrl: text('image_url').notNull(),
  beforeSummary: text('before_summary').default(''),
  afterSummary: text('after_summary').default(''),
  description: text('description').notNull(),
  treatmentDuration: text('treatment_duration').default(''),
  isPublished: boolean('is_published').notNull().default(true),
  isDemo: boolean('is_demo').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  appointmentId: integer('appointment_id').references(() => appointments.id, { onDelete: 'cascade' }),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }),
  recipientEmail: text('recipient_email').default(''),
  recipientPhone: text('recipient_phone').default(''),
  channel: text('channel').notNull(), // in_app | email | whatsapp
  eventType: text('event_type').notNull(), // submitted | confirmed | cancelled | rescheduled | contact
  title: text('title').notNull(),
  message: text('message').notNull(),
  deliveryStatus: text('delivery_status').notNull(), // delivered | not_configured | failed
  providerResponse: text('provider_response').default(''),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const contactMessages = pgTable('contact_messages', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  phone: text('phone').notNull(),
  subject: text('subject').notNull(),
  message: text('message').notNull(),
  status: text('status').notNull().default('New'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  patients: many(patients),
  appointments: many(appointments),
  notifications: many(notifications),
}));

export const patientsRelations = relations(patients, ({ one, many }) => ({
  user: one(users, {
    fields: [patients.userId],
    references: [users.id],
  }),
  appointments: many(appointments),
}));

export const doctorsRelations = relations(doctors, ({ many }) => ({
  availability: many(doctorAvailability),
  appointments: many(appointments),
}));

export const doctorAvailabilityRelations = relations(doctorAvailability, ({ one }) => ({
  doctor: one(doctors, {
    fields: [doctorAvailability.doctorId],
    references: [doctors.id],
  }),
}));

export const servicesRelations = relations(services, ({ many }) => ({
  appointments: many(appointments),
}));

export const appointmentsRelations = relations(appointments, ({ one, many }) => ({
  patient: one(patients, {
    fields: [appointments.patientId],
    references: [patients.id],
  }),
  user: one(users, {
    fields: [appointments.userId],
    references: [users.id],
  }),
  doctor: one(doctors, {
    fields: [appointments.doctorId],
    references: [doctors.id],
  }),
  service: one(services, {
    fields: [appointments.serviceId],
    references: [services.id],
  }),
  notifications: many(notifications),
}));
