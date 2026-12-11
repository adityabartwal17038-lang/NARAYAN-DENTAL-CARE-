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

export interface ClinicSettings {
  id: number;
  clinicName: string;
  tagline: string;
  logoUrl: string;
  heroHeadline: string;
  heroSubtitle: string;
  heroImageUrl: string;
  aboutIntro: string;
  mission: string;
  vision: string;
  philosophy: string;
  safetyNote: string;
  address: string;
  latitude: string;
  longitude: string;
  phone: string;
  whatsappNumber: string;
  emergencyPhone: string;
  email: string;
  workingHours: WorkingHoursItem[];
  slotSettings: SlotSettings;
  holidays: string[];
  bookingEnabled: boolean;
  socialLinks: SocialLinks;
  notificationSettings: NotificationSettings;
  faqs: ServiceFaq[];
}

export interface DentalService {
  id: number;
  slug: string;
  name: string;
  category: string;
  shortDescription: string;
  description: string;
  benefits: string[];
  procedureSteps: string[];
  faqs: ServiceFaq[];
  price: number;
  durationMinutes: number;
  durationLabel: string;
  imageUrl: string;
  isPublished: boolean;
  isFeatured: boolean;
  isDemo: boolean;
  displayOrder: number;
}

export interface DoctorAvailabilityRow {
  id: number;
  doctorId: number;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  slotDurationMinutes: number;
  isAvailable: boolean;
}

export interface Doctor {
  id: number;
  name: string;
  qualification: string;
  specialization: string;
  experienceYears: number;
  bio: string;
  photoUrl: string;
  consultationDays: string[];
  consultationTimings: string;
  isActive: boolean;
  isDemo: boolean;
  displayOrder: number;
  availability?: DoctorAvailabilityRow[];
}

export interface TimeSlotOption {
  time: string;
  available: boolean;
  reason: string;
}

export interface AppointmentRecord {
  id: number;
  bookingCode: string;
  patientId?: number | null;
  doctorId: number;
  serviceId: number;
  appointmentDate: string;
  timeSlot: string;
  patientName: string;
  patientPhone: string;
  patientEmail: string;
  problemDescription: string;
  status: 'Pending' | 'Confirmed' | 'Completed' | 'Cancelled';
  notes?: string;
  cancelledBy?: string;
  cancellationReason?: string;
  isDemo?: boolean;
  createdAt?: string;
  doctorName?: string;
  doctorSpecialization?: string;
  serviceName?: string;
  durationLabel?: string;
  price?: number;
}

export interface PatientRecord {
  id: number;
  userId?: number | null;
  fullName: string;
  phone: string;
  email: string;
  dateOfBirth: string;
  gender: string;
  address: string;
  medicalNotes: string;
  emergencyContact: string;
  isDemo?: boolean;
  accountActive?: boolean | null;
  createdAt?: string;
}

export interface TestimonialItem {
  id: number;
  patientName: string;
  treatment: string;
  rating: number;
  quote: string;
  outcomeSummary: string;
  isPublished: boolean;
  isDemo: boolean;
}

export interface GalleryItem {
  id: number;
  title: string;
  category: string;
  imageUrl: string;
  beforeSummary: string;
  afterSummary: string;
  description: string;
  treatmentDuration: string;
  isPublished: boolean;
  isDemo: boolean;
}

export interface NotificationItem {
  id: number;
  appointmentId?: number | null;
  channel: string;
  eventType: string;
  title: string;
  message: string;
  deliveryStatus: 'delivered' | 'not_configured' | 'failed';
  providerResponse?: string;
  recipientEmail?: string;
  recipientPhone?: string;
  isRead: boolean;
  createdAt: string;
}

export interface AuthUser {
  id: number;
  email: string;
  role: 'patient' | 'admin';
  fullName: string;
  phone: string;
}
