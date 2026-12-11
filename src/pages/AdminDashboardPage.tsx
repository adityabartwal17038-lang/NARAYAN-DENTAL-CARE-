import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Bell,
  Calendar,
  CheckCircle2,
  Edit3,
  Globe,
  Image as ImageIcon,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings,
  Stethoscope,
  Trash2,
  Upload,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../lib/authContext.tsx';
import { ResilientImage } from '../lib/assets.ts';
import type {
  AppointmentRecord,
  ClinicSettings,
  DentalService,
  Doctor,
  GalleryItem,
  NotificationItem,
  PatientRecord,
  TestimonialItem,
} from '../lib/types.ts';

interface AdminDashboardPageProps {
  settings: ClinicSettings | null;
  adminNeedsSetup: boolean;
  onRefreshPublic: () => Promise<void>;
  onNavigate: (path: string) => void;
}

type AdminSection =
  | 'overview'
  | 'appointments'
  | 'doctors'
  | 'services'
  | 'patients'
  | 'website'
  | 'settings';

interface OverviewStats {
  totalAppointments: number;
  todayAppointments: number;
  pendingRequests: number;
  confirmedAppointments: number;
  completedAppointments: number;
  cancelledAppointments: number;
  totalPatients: number;
  totalDoctors: number;
  totalServices: number;
  totalMessages: number;
}

interface ContactMessageRow {
  id: number;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  status: string;
  createdAt: string;
}

const DAYS_OF_WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

async function readImageFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });
}

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({
  settings,
  adminNeedsSetup,
  onRefreshPublic,
  onNavigate,
}) => {
  const { user, setLocalSession, loginWithGoogle, logout, apiFetch } = useAuth();

  // Auth states
  const [setupMode, setSetupMode] = useState(adminNeedsSetup);
  const [authName, setAuthName] = useState('Clinic Administrator');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authErr, setAuthErr] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  useEffect(() => {
    setSetupMode(adminNeedsSetup);
  }, [adminNeedsSetup]);

  // Dashboard state
  const [section, setSection] = useState<AdminSection>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [bannerMsg, setBannerMsg] = useState('');
  const [bannerErr, setBannerErr] = useState('');

  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [recentAppts, setRecentAppts] = useState<AppointmentRecord[]>([]);
  const [allAppts, setAllAppts] = useState<AppointmentRecord[]>([]);
  const [doctorsList, setDoctorsList] = useState<Doctor[]>([]);
  const [servicesList, setServicesList] = useState<DentalService[]>([]);
  const [patientsList, setPatientsList] = useState<PatientRecord[]>([]);
  const [galleryList, setGalleryList] = useState<GalleryItem[]>([]);
  const [testimonialsList, setTestimonialsList] = useState<TestimonialItem[]>([]);
  const [notifLogs, setNotifLogs] = useState<NotificationItem[]>([]);
  const [gatewayStatus, setGatewayStatus] = useState<{
    emailConfigured: boolean;
    whatsappConfigured: boolean;
  }>({ emailConfigured: false, whatsappConfigured: false });
  const [messagesList, setMessagesList] = useState<ContactMessageRow[]>([]);

  // Appointment filters
  const [apptSearch, setApptSearch] = useState('');
  const [apptDateFilter, setApptDateFilter] = useState('');
  const [apptDoctorFilter, setApptDoctorFilter] = useState('');
  const [apptServiceFilter, setApptServiceFilter] = useState('');
  const [apptStatusFilter, setApptStatusFilter] = useState('All');

  // Modals
  const [rescheduleAppt, setRescheduleAppt] = useState<AppointmentRecord | null>(null);
  const [reschedDate, setReschedDate] = useState('');
  const [reschedTime, setReschedTime] = useState('');
  const [reschedDoctorId, setReschedDoctorId] = useState<number>(0);

  const [detailAppt, setDetailAppt] = useState<AppointmentRecord | null>(null);
  const [manualApptOpen, setManualApptOpen] = useState(false);
  const [manServiceId, setManServiceId] = useState<number>(0);
  const [manDoctorId, setManDoctorId] = useState<number>(0);
  const [manDate, setManDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [manSlot, setManSlot] = useState('10:00');
  const [manName, setManName] = useState('');
  const [manPhone, setManPhone] = useState('');
  const [manEmail, setManEmail] = useState('');
  const [manProblem, setManProblem] = useState('');
  const [manStatus, setManStatus] = useState<'Pending' | 'Confirmed'>('Confirmed');

  // Doctor modal
  const [doctorModalOpen, setDoctorModalOpen] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState<Doctor | null>(null);
  const [docName, setDocName] = useState('');
  const [docQual, setDocQual] = useState('');
  const [docSpec, setDocSpec] = useState('');
  const [docExp, setDocExp] = useState('8');
  const [docBio, setDocBio] = useState('');
  const [docPhoto, setDocPhoto] = useState('/src/assets/images/dr_narayan_portrait_1796996959107.jpg');
  const [docDays, setDocDays] = useState<string[]>(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']);
  const [docTimings, setDocTimings] = useState('09:00 – 17:30');
  const [docActive, setDocActive] = useState(true);

  // Doctor availability modal
  const [availDoc, setAvailDoc] = useState<Doctor | null>(null);
  const [availGrid, setAvailGrid] = useState<
    { dayOfWeek: number; startTime: string; endTime: string; slotDurationMinutes: number; isAvailable: boolean }[]
  >([]);

  // Service modal
  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<DentalService | null>(null);
  const [svcName, setSvcName] = useState('');
  const [svcCategory, setSvcCategory] = useState('Preventive & Diagnostic');
  const [svcShort, setSvcShort] = useState('');
  const [svcDesc, setSvcDesc] = useState('');
  const [svcBenefits, setSvcBenefits] = useState('');
  const [svcSteps, setSvcSteps] = useState('');
  const [svcPrice, setSvcPrice] = useState('500');
  const [svcDurationMins, setSvcDurationMins] = useState('45');
  const [svcDurationLabel, setSvcDurationLabel] = useState('45 mins');
  const [svcImage, setSvcImage] = useState('/assets/clinic/operatory_suite.png');
  const [svcPublished, setSvcPublished] = useState(true);
  const [svcFeatured, setSvcFeatured] = useState(false);

  // Patient search & modals
  const [patientSearch, setPatientSearch] = useState('');
  const [historyModal, setHistoryModal] = useState<{
    patient: PatientRecord;
    history: AppointmentRecord[];
  } | null>(null);
  const [editingPatient, setEditingPatient] = useState<PatientRecord | null>(null);

  // Website & Settings form state
  const [webForm, setWebForm] = useState<ClinicSettings | null>(settings);
  const [newHoliday, setNewHoliday] = useState('');
  const [newFaqQ, setNewFaqQ] = useState('');
  const [newFaqA, setNewFaqA] = useState('');

  // Gallery / Testimonial add state
  const [galTitle, setGalTitle] = useState('');
  const [galCategory, setGalCategory] = useState<'Before & After' | 'Clinic Facility' | 'Equipment'>('Clinic Facility');
  const [galUrl, setGalUrl] = useState('/assets/clinic/operatory_suite.png');
  const [galDesc, setGalDesc] = useState('');
  const [galBefore, setGalBefore] = useState('');
  const [galAfter, setGalAfter] = useState('');

  const [testName, setTestName] = useState('');
  const [testTreatment, setTestTreatment] = useState('');
  const [testQuote, setTestQuote] = useState('');
  const [testOutcome, setTestOutcome] = useState('');

  // Password change
  const [curAdminPass, setCurAdminPass] = useState('');
  const [newAdminPass, setNewAdminPass] = useState('');

  useEffect(() => {
    if (settings) setWebForm(settings);
  }, [settings]);

  const notifyOk = (msg: string) => {
    setBannerErr('');
    setBannerMsg(msg);
  };
  const notifyErr = (err: unknown, fallback: string) => {
    setBannerMsg('');
    setBannerErr(err instanceof Error ? err.message : fallback);
  };

  const loadAdminData = useCallback(async (silent = false) => {
    if (!user || user.role !== 'admin') return;
    try {
      const [ov, ap, dr, sv, pt, gl, ts, nt, ms] = await Promise.all([
        apiFetch<{ stats: OverviewStats; recentAppointments: AppointmentRecord[] }>('/api/admin/overview'),
        apiFetch<{ appointments: AppointmentRecord[] }>('/api/admin/appointments'),
        apiFetch<{ doctors: Doctor[] }>('/api/admin/doctors'),
        apiFetch<{ services: DentalService[] }>('/api/admin/services'),
        apiFetch<{ patients: PatientRecord[] }>('/api/admin/patients'),
        apiFetch<{ gallery: GalleryItem[] }>('/api/admin/gallery'),
        apiFetch<{ testimonials: TestimonialItem[] }>('/api/admin/testimonials'),
        apiFetch<{ notifications: NotificationItem[]; gatewayStatus: { emailConfigured: boolean; whatsappConfigured: boolean } }>('/api/admin/notifications'),
        apiFetch<{ messages: ContactMessageRow[] }>('/api/admin/messages'),
      ]);
      setStats(ov.stats);
      setRecentAppts(ov.recentAppointments || []);
      setAllAppts(ap.appointments || []);
      setDoctorsList(dr.doctors || []);
      setServicesList(sv.services || []);
      setPatientsList(pt.patients || []);
      setGalleryList(gl.gallery || []);
      setTestimonialsList(ts.testimonials || []);
      setNotifLogs(nt.notifications || []);
      setGatewayStatus(nt.gatewayStatus);
      setMessagesList(ms.messages || []);

      if (!manServiceId && sv.services?.[0]) setManServiceId(sv.services[0].id);
      if (!manDoctorId && dr.doctors?.[0]) setManDoctorId(dr.doctors[0].id);
    } catch (err) {
      if (!silent) {
        notifyErr(err, 'Failed to load admin data.');
      }
    }
  }, [apiFetch, manDoctorId, manServiceId, user]);

  useEffect(() => {
    if (user?.role === 'admin') {
      void loadAdminData(false);
      const onRefresh = () => {
        if (document.visibilityState === 'visible') {
          void loadAdminData(true);
        }
      };
      const interval = window.setInterval(onRefresh, 15000);
      window.addEventListener('focus', onRefresh);
      return () => {
        window.clearInterval(interval);
        window.removeEventListener('focus', onRefresh);
      };
    }
  }, [user, loadAdminData]);

  const handleAdminAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthErr('');
    setAuthBusy(true);
    try {
      const url = setupMode ? '/api/auth/admin/setup' : '/api/auth/admin/login';
      const body = setupMode
        ? { fullName: authName, email: authEmail, password: authPassword }
        : { email: authEmail, password: authPassword };
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Authentication failed.');
      setLocalSession(data.token, data.user);
      await onRefreshPublic();
    } catch (err) {
      setAuthErr(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setAuthBusy(false);
    }
  };

  const uploadImage = async (file: File): Promise<string> => {
    const dataUrl = await readImageFileAsDataUrl(file);
    const res = await apiFetch<{ url: string }>('/api/admin/upload', {
      method: 'POST',
      body: JSON.stringify({ filename: file.name, dataUrl }),
    });
    return res.url;
  };

  // ---- Auth Gate ----
  if (!user || user.role !== 'admin') {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-sm p-8 space-y-6">
          <div className="space-y-1.5 text-center">
            <div className="w-11 h-11 rounded-xl bg-[#0F4C81] text-white mx-auto flex items-center justify-center mb-3">
              <Lock className="w-5 h-5" />
            </div>
            <h1 className="font-display text-2xl font-semibold text-slate-900">
              {setupMode ? 'Claim Administrator Access' : 'Clinic Admin Portal'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600">
              {setupMode
                ? 'First-run setup: create the primary administrator email and password for this clinic.'
                : 'Sign in with authorized clinic administrator credentials.'}
            </p>
          </div>

          {user && user.role !== 'admin' && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900 space-y-2">
              <p>
                Signed in as <strong>{user.email}</strong> (Patient role). Administrator access requires an admin account.
              </p>
              <button
                type="button"
                onClick={() => void logout()}
                className="font-semibold underline cursor-pointer"
              >
                Sign out and switch account
              </button>
            </div>
          )}

          {authErr && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs sm:text-sm text-rose-800">
              {authErr}
            </div>
          )}

          <form onSubmit={handleAdminAuth} className="space-y-4">
            {setupMode && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Admin Name</label>
                <input
                  type="text"
                  required
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Admin Email</label>
              <input
                type="email"
                required
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                placeholder="admin@narayandentalcare.in"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Password</label>
              <input
                type="password"
                required
                minLength={setupMode ? 8 : 1}
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                placeholder={setupMode ? 'Minimum 8 characters' : 'Enter password'}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={authBusy}
              className="w-full py-3 rounded-xl bg-[#0F4C81] text-white text-sm font-semibold hover:bg-[#0B3A63] cursor-pointer disabled:opacity-50"
            >
              {authBusy ? 'Authenticating…' : setupMode ? 'Create Admin Account' : 'Sign In to Admin Dashboard'}
            </button>
          </form>

          <button
            type="button"
            onClick={() => void loginWithGoogle().catch((e) => setAuthErr(e.message))}
            className="w-full py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            Sign In with Authorized Google Account
          </button>

          <div className="text-center pt-1">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              ← Return to Public Website
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ---- Filtered Appointments ----
  const filteredAppts = allAppts.filter((a) => {
    if (apptDateFilter && a.appointmentDate !== apptDateFilter) return false;
    if (apptDoctorFilter && String(a.doctorId) !== apptDoctorFilter) return false;
    if (apptServiceFilter && String(a.serviceId) !== apptServiceFilter) return false;
    if (apptStatusFilter !== 'All' && a.status !== apptStatusFilter) return false;
    if (apptSearch.trim()) {
      const q = apptSearch.trim().toLowerCase();
      if (!`${a.patientName} ${a.patientPhone} ${a.bookingCode}`.toLowerCase().includes(q)) {
        return false;
      }
    }
    return true;
  });

  const filteredPatients = patientsList.filter((p) => {
    if (!patientSearch.trim()) return true;
    const q = patientSearch.trim().toLowerCase();
    return `${p.fullName} ${p.phone} ${p.email}`.toLowerCase().includes(q);
  });

  // ---- Handlers ----
  const updateApptStatus = async (id: number, status: 'Confirmed' | 'Completed' | 'Cancelled') => {
    try {
      await apiFetch(`/api/admin/appointments/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      notifyOk(`Appointment updated to ${status}.`);
      await loadAdminData();
    } catch (err) {
      notifyErr(err, 'Failed to update appointment.');
    }
  };

  const submitReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleAppt) return;
    try {
      await apiFetch(`/api/admin/appointments/${rescheduleAppt.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          appointmentDate: reschedDate,
          timeSlot: reschedTime,
          doctorId: reschedDoctorId,
        }),
      });
      setRescheduleAppt(null);
      notifyOk('Appointment rescheduled.');
      await loadAdminData();
    } catch (err) {
      notifyErr(err, 'Unable to reschedule appointment.');
    }
  };

  const submitManualAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/appointments', {
        method: 'POST',
        body: JSON.stringify({
          serviceId: manServiceId,
          doctorId: manDoctorId,
          appointmentDate: manDate,
          timeSlot: manSlot,
          patientName: manName,
          patientPhone: manPhone,
          patientEmail: manEmail,
          problemDescription: manProblem,
          status: manStatus,
        }),
      });
      setManualApptOpen(false);
      setManName('');
      setManPhone('');
      setManEmail('');
      setManProblem('');
      notifyOk('Manual appointment created.');
      await loadAdminData();
    } catch (err) {
      notifyErr(err, 'Failed to create appointment.');
    }
  };

  const openDoctorForm = (doc?: Doctor) => {
    if (doc) {
      setEditingDoctor(doc);
      setDocName(doc.name);
      setDocQual(doc.qualification);
      setDocSpec(doc.specialization);
      setDocExp(String(doc.experienceYears));
      setDocBio(doc.bio);
      setDocPhoto(doc.photoUrl);
      setDocDays(doc.consultationDays);
      setDocTimings(doc.consultationTimings);
      setDocActive(doc.isActive);
    } else {
      setEditingDoctor(null);
      setDocName('');
      setDocQual('');
      setDocSpec('');
      setDocExp('8');
      setDocBio('');
      setDocPhoto('/src/assets/images/dr_narayan_portrait_1796996959107.jpg');
      setDocDays(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']);
      setDocTimings('09:00 – 17:30');
      setDocActive(true);
    }
    setDoctorModalOpen(true);
  };

  const saveDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        name: docName,
        qualification: docQual,
        specialization: docSpec,
        experienceYears: Number(docExp),
        bio: docBio,
        photoUrl: docPhoto,
        consultationDays: docDays,
        consultationTimings: docTimings,
        isActive: docActive,
      };
      if (editingDoctor) {
        await apiFetch(`/api/admin/doctors/${editingDoctor.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        notifyOk('Doctor profile updated.');
      } else {
        await apiFetch('/api/admin/doctors', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        notifyOk('New doctor added.');
      }
      setDoctorModalOpen(false);
      await loadAdminData();
      await onRefreshPublic();
    } catch (err) {
      notifyErr(err, 'Failed to save doctor profile.');
    }
  };

  const openAvailabilityModal = (doc: Doctor) => {
    setAvailDoc(doc);
    const existingByDay: Record<number, NonNullable<Doctor['availability']>[number]> = {};
    for (const row of doc.availability || []) {
      existingByDay[row.dayOfWeek] = row;
    }
    setAvailGrid(
      DAYS_OF_WEEK.map((_, idx) => {
        const found = existingByDay[idx];
        return {
          dayOfWeek: idx,
          startTime: found?.startTime || '09:00',
          endTime: found?.endTime || '17:30',
          slotDurationMinutes: found?.slotDurationMinutes || 30,
          isAvailable: found ? found.isAvailable : idx >= 1 && idx <= 5,
        };
      })
    );
  };

  const saveAvailability = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!availDoc) return;
    try {
      await apiFetch(`/api/admin/doctors/${availDoc.id}/availability`, {
        method: 'PUT',
        body: JSON.stringify({ schedule: availGrid }),
      });
      setAvailDoc(null);
      notifyOk('Doctor availability schedule updated.');
      await loadAdminData();
      await onRefreshPublic();
    } catch (err) {
      notifyErr(err, 'Failed to update schedule.');
    }
  };

  const openServiceForm = (svc?: DentalService) => {
    if (svc) {
      setEditingService(svc);
      setSvcName(svc.name);
      setSvcCategory(svc.category);
      setSvcShort(svc.shortDescription);
      setSvcDesc(svc.description);
      setSvcBenefits(svc.benefits.join('\n'));
      setSvcSteps(svc.procedureSteps.join('\n'));
      setSvcPrice(String(svc.price));
      setSvcDurationMins(String(svc.durationMinutes));
      setSvcDurationLabel(svc.durationLabel);
      setSvcImage(svc.imageUrl);
      setSvcPublished(svc.isPublished);
      setSvcFeatured(svc.isFeatured);
    } else {
      setEditingService(null);
      setSvcName('');
      setSvcCategory('Preventive & Diagnostic');
      setSvcShort('');
      setSvcDesc('');
      setSvcBenefits('Enamel-safe clinical care\nDigital diagnostic transparency');
      setSvcSteps('Clinical consultation and imaging\nPrecision treatment session');
      setSvcPrice('180');
      setSvcDurationMins('45');
      setSvcDurationLabel('45 mins');
      setSvcImage('/assets/clinic/operatory_suite.png');
      setSvcPublished(true);
      setSvcFeatured(false);
    }
    setServiceModalOpen(true);
  };

  const saveService = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        name: svcName,
        category: svcCategory,
        shortDescription: svcShort,
        description: svcDesc,
        benefits: svcBenefits.split('\n').map((s) => s.trim()).filter(Boolean),
        procedureSteps: svcSteps.split('\n').map((s) => s.trim()).filter(Boolean),
        price: Number(svcPrice),
        durationMinutes: Number(svcDurationMins),
        durationLabel: svcDurationLabel,
        imageUrl: svcImage,
        isPublished: svcPublished,
        isFeatured: svcFeatured,
      };
      if (editingService) {
        await apiFetch(`/api/admin/services/${editingService.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        notifyOk('Service updated.');
      } else {
        await apiFetch('/api/admin/services', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        notifyOk('New dental service added.');
      }
      setServiceModalOpen(false);
      await loadAdminData();
      await onRefreshPublic();
    } catch (err) {
      notifyErr(err, 'Failed to save service.');
    }
  };

  const saveWebsiteSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!webForm) return;
    try {
      await apiFetch('/api/admin/website', {
        method: 'PUT',
        body: JSON.stringify(webForm),
      });
      notifyOk('Clinic website & configuration saved.');
      await onRefreshPublic();
    } catch (err) {
      notifyErr(err, 'Failed to save clinic settings.');
    }
  };

  const NAV_ITEMS: { id: AdminSection; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'appointments', label: 'Appointments', icon: <Calendar className="w-4 h-4" /> },
    { id: 'doctors', label: 'Doctors', icon: <Stethoscope className="w-4 h-4" /> },
    { id: 'services', label: 'Services', icon: <Activity className="w-4 h-4" /> },
    { id: 'patients', label: 'Patients', icon: <Users className="w-4 h-4" /> },
    { id: 'website', label: 'Website & Content', icon: <Globe className="w-4 h-4" /> },
    { id: 'settings', label: 'Settings & Logs', icon: <Settings className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-slate-950 text-slate-200 flex flex-col justify-between transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          <div className="px-6 py-5 border-b border-slate-800 flex items-center justify-between">
            <div>
              <p className="font-display text-lg font-semibold text-white">Narayan Admin</p>
              <p className="text-[11px] text-slate-400">Srinagar Garhwal Operations</p>
            </div>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <nav className="p-3 space-y-1">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSection(item.id);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                  section === item.id
                    ? 'bg-[#0F4C81] text-white'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-800 space-y-2 text-xs">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="w-full py-2 px-3 rounded-lg bg-slate-900 text-slate-200 hover:bg-slate-800 text-left cursor-pointer"
          >
            View Live Website →
          </button>
          <button
            type="button"
            onClick={() => void logout()}
            className="w-full flex items-center gap-2 py-2 px-3 rounded-lg text-slate-400 hover:text-white cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out ({user.email})
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white border-b border-slate-200 px-4 sm:px-8 h-16 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700"
              aria-label="Open admin menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-display text-xl font-semibold text-slate-900">
              {NAV_ITEMS.find((i) => i.id === section)?.label}
            </h1>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-600">
            <span className="hidden sm:inline">{user.fullName}</span>
            <button
              type="button"
              onClick={() => void loadAdminData()}
              className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-medium cursor-pointer"
            >
              Refresh
            </button>
          </div>
        </header>

        <div className="p-4 sm:p-8 space-y-6 max-w-7xl w-full mx-auto">
          {bannerMsg && (
            <div className="rounded-xl bg-teal-50 border border-teal-200 px-4 py-3 text-sm text-teal-900 flex items-center justify-between gap-3">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-teal-700" />
                {bannerMsg}
              </span>
              <button type="button" onClick={() => setBannerMsg('')} className="text-xs underline">
                Dismiss
              </button>
            </div>
          )}
          {bannerErr && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800 flex items-center justify-between gap-3">
              <span>{bannerErr}</span>
              <button type="button" onClick={() => setBannerErr('')} className="text-xs underline">
                Dismiss
              </button>
            </div>
          )}

          {/* SECTION: OVERVIEW */}
          {section === 'overview' && stats && (
            <div className="space-y-8">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: 'Total Appointments', value: stats.totalAppointments },
                  { label: "Today's Appointments", value: stats.todayAppointments },
                  { label: 'Pending Requests', value: stats.pendingRequests },
                  { label: 'Confirmed', value: stats.confirmedAppointments },
                  { label: 'Completed', value: stats.completedAppointments },
                  { label: 'Cancelled', value: stats.cancelledAppointments },
                  { label: 'Registered Patients', value: stats.totalPatients },
                  { label: 'Total Dentists', value: stats.totalDoctors },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-1"
                  >
                    <p className="text-xs text-slate-500">{kpi.label}</p>
                    <p className="font-display text-3xl font-semibold text-slate-900 tabular-nums">
                      {kpi.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                  <h2 className="font-semibold text-slate-900">Recent Appointment Requests</h2>
                  <button
                    type="button"
                    onClick={() => setSection('appointments')}
                    className="text-xs font-semibold text-[#0F4C81] hover:underline cursor-pointer"
                  >
                    Manage All →
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-4">ID</th>
                        <th className="py-3 px-4">Patient</th>
                        <th className="py-3 px-4">Service</th>
                        <th className="py-3 px-4">Dentist</th>
                        <th className="py-3 px-4">Date &amp; Slot</th>
                        <th className="py-3 px-4">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 tabular-nums">
                      {recentAppts.map((a) => (
                        <tr key={a.id} className="hover:bg-slate-50/60">
                          <td className="py-3 px-4 font-mono text-xs">
                            {a.bookingCode}
                            {a.isDemo ? ' (Demo)' : ''}
                          </td>
                          <td className="py-3 px-4 font-medium">{a.patientName}</td>
                          <td className="py-3 px-4 text-slate-600">{a.serviceName}</td>
                          <td className="py-3 px-4 text-slate-600">{a.doctorName}</td>
                          <td className="py-3 px-4">
                            {a.appointmentDate} · {a.timeSlot}
                          </td>
                          <td className="py-3 px-4 font-semibold text-[#0F4C81]">{a.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* SECTION: APPOINTMENTS */}
          {section === 'appointments' && (
            <div className="space-y-5">
              <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5 flex-1">
                  <div className="relative min-w-[200px] flex-1 max-w-xs">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={apptSearch}
                      onChange={(e) => setApptSearch(e.target.value)}
                      placeholder="Search name, phone, ID…"
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                    />
                  </div>
                  <input
                    type="date"
                    value={apptDateFilter}
                    onChange={(e) => setApptDateFilter(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                  />
                  <select
                    value={apptDoctorFilter}
                    onChange={(e) => setApptDoctorFilter(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white"
                  >
                    <option value="">All Doctors</option>
                    {doctorsList.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={apptServiceFilter}
                    onChange={(e) => setApptServiceFilter(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white"
                  >
                    <option value="">All Services</option>
                    {servicesList.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={apptStatusFilter}
                    onChange={(e) => setApptStatusFilter(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white"
                  >
                    {['All', 'Pending', 'Confirmed', 'Completed', 'Cancelled'].map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => setManualApptOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F4C81] text-white text-xs sm:text-sm font-semibold hover:bg-[#0B3A63] whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Add Manual Booking
                </button>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-4">Booking ID</th>
                        <th className="py-3 px-4">Patient</th>
                        <th className="py-3 px-4">Treatment</th>
                        <th className="py-3 px-4">Dentist</th>
                        <th className="py-3 px-4">Schedule</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 tabular-nums">
                      {filteredAppts.map((a) => (
                        <tr key={a.id} className="hover:bg-slate-50/50">
                          <td className="py-3 px-4 font-mono text-xs">
                            {a.bookingCode}
                            {a.isDemo ? <span className="block text-[10px] text-slate-400">Sample Demo</span> : null}
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-medium text-slate-900">{a.patientName}</p>
                            <p className="text-xs text-slate-500">{a.patientPhone}</p>
                          </td>
                          <td className="py-3 px-4 text-slate-700">{a.serviceName}</td>
                          <td className="py-3 px-4 text-slate-700">{a.doctorName}</td>
                          <td className="py-3 px-4">
                            {a.appointmentDate} · {a.timeSlot}
                          </td>
                          <td className="py-3 px-4 font-semibold">{a.status}</td>
                          <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                            <button
                              type="button"
                              onClick={() => setDetailAppt(a)}
                              className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs hover:bg-slate-50 cursor-pointer"
                            >
                              Details
                            </button>
                            {a.status === 'Pending' && (
                              <button
                                type="button"
                                onClick={() => void updateApptStatus(a.id, 'Confirmed')}
                                className="px-2.5 py-1 rounded-lg bg-teal-700 text-white text-xs hover:bg-teal-800 cursor-pointer"
                              >
                                Confirm
                              </button>
                            )}
                            {(a.status === 'Pending' || a.status === 'Confirmed') && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRescheduleAppt(a);
                                    setReschedDate(a.appointmentDate);
                                    setReschedTime(a.timeSlot);
                                    setReschedDoctorId(a.doctorId);
                                  }}
                                  className="px-2.5 py-1 rounded-lg border border-sky-200 bg-sky-50 text-[#0F4C81] text-xs cursor-pointer"
                                >
                                  Reschedule
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void updateApptStatus(a.id, 'Completed')}
                                  className="px-2.5 py-1 rounded-lg border border-slate-300 text-xs cursor-pointer"
                                >
                                  Complete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void updateApptStatus(a.id, 'Cancelled')}
                                  className="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* SECTION: DOCTORS */}
          {section === 'doctors' && (
            <div className="space-y-5">
              <div className="flex justify-between items-center">
                <p className="text-sm text-slate-600">
                  Manage specialist profiles, photographs, consultation hours, and active status.
                </p>
                <button
                  type="button"
                  onClick={() => openDoctorForm()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F4C81] text-white text-sm font-semibold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Add Doctor
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {doctorsList.map((doc) => (
                  <div
                    key={doc.id}
                    className="bg-white rounded-2xl border border-slate-200/80 p-5 flex items-start gap-4"
                  >
                    <div className="w-20 h-20 rounded-xl overflow-hidden shrink-0 bg-slate-100">
                      <ResilientImage src={doc.photoUrl} alt={doc.name} />
                    </div>
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-semibold text-slate-900 truncate">{doc.name}</h3>
                        <span
                          className={`text-xs font-semibold ${
                            doc.isActive ? 'text-teal-700' : 'text-slate-400'
                          }`}
                        >
                          {doc.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                      <p className="text-xs text-teal-800">{doc.specialization}</p>
                      <p className="text-xs text-slate-500">
                        {doc.experienceYears} yrs · {doc.consultationTimings}
                      </p>
                      <div className="flex flex-wrap gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => openDoctorForm(doc)}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium hover:bg-slate-50 cursor-pointer"
                        >
                          Edit Profile
                        </button>
                        <button
                          type="button"
                          onClick={() => openAvailabilityModal(doc)}
                          className="px-3 py-1.5 rounded-lg border border-sky-200 bg-sky-50 text-[#0F4C81] text-xs font-medium cursor-pointer"
                        >
                          Availability
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/admin/doctors/${doc.id}`, {
                              method: 'DELETE',
                            });
                            notifyOk('Doctor updated.');
                            await loadAdminData();
                            await onRefreshPublic();
                          }}
                          className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-700 text-xs font-medium cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SECTION: SERVICES */}
          {section === 'services' && (
            <div className="space-y-5">
              <div className="flex justify-between items-center">
                <p className="text-sm text-slate-600">
                  Manage clinical dental treatments, fees, durations, and publication visibility.
                </p>
                <button
                  type="button"
                  onClick={() => openServiceForm()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F4C81] text-white text-sm font-semibold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Add Service
                </button>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-4">Service Name</th>
                        <th className="py-3 px-4">Category</th>
                        <th className="py-3 px-4">Duration</th>
                        <th className="py-3 px-4">Fee</th>
                        <th className="py-3 px-4">Visibility</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 tabular-nums">
                      {servicesList.map((s) => (
                        <tr key={s.id}>
                          <td className="py-3 px-4 font-medium text-slate-900">{s.name}</td>
                          <td className="py-3 px-4 text-slate-600">{s.category}</td>
                          <td className="py-3 px-4">{s.durationLabel}</td>
                          <td className="py-3 px-4 font-semibold">₹{s.price.toLocaleString('en-IN')}</td>
                          <td className="py-3 px-4">
                            {s.isPublished ? 'Published' : 'Hidden'}
                            {s.isFeatured ? ' · Featured' : ''}
                          </td>
                          <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => openServiceForm(s)}
                              className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await apiFetch(`/api/admin/services/${s.id}`, {
                                  method: 'PUT',
                                  body: JSON.stringify({ isPublished: !s.isPublished }),
                                });
                                notifyOk('Service visibility updated.');
                                await loadAdminData();
                                await onRefreshPublic();
                              }}
                              className="px-2.5 py-1 rounded-lg border border-sky-200 bg-sky-50 text-[#0F4C81] text-xs cursor-pointer"
                            >
                              {s.isPublished ? 'Hide' : 'Publish'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* SECTION: PATIENTS */}
          {section === 'patients' && (
            <div className="space-y-5">
              <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center justify-between gap-4">
                <div className="relative max-w-sm w-full">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={patientSearch}
                    onChange={(e) => setPatientSearch(e.target.value)}
                    placeholder="Search patients by name, phone, email…"
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <span className="text-xs text-slate-500 tabular-nums">
                  {filteredPatients.length} patient records
                </span>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-4">Patient Name</th>
                        <th className="py-3 px-4">Contact</th>
                        <th className="py-3 px-4">Account</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredPatients.map((p) => (
                        <tr key={p.id}>
                          <td className="py-3 px-4">
                            <p className="font-medium text-slate-900">
                              {p.fullName}
                              {p.isDemo ? ' (Demo)' : ''}
                            </p>
                            <p className="text-xs text-slate-500">{p.address || 'No address saved'}</p>
                          </td>
                          <td className="py-3 px-4 text-xs">
                            <p className="tabular-nums">{p.phone}</p>
                            <p className="text-slate-500">{p.email}</p>
                          </td>
                          <td className="py-3 px-4 text-xs">
                            {p.userId
                              ? p.accountActive
                                ? 'Portal Active'
                                : 'Portal Disabled'
                              : 'Guest Record'}
                          </td>
                          <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await apiFetch<{
                                  patient: PatientRecord;
                                  history: AppointmentRecord[];
                                }>(`/api/admin/patients/${p.id}/history`);
                                setHistoryModal(res);
                              }}
                              className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs cursor-pointer"
                            >
                              History
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingPatient(p)}
                              className="px-2.5 py-1 rounded-lg border border-sky-200 bg-sky-50 text-[#0F4C81] text-xs cursor-pointer"
                            >
                              Edit
                            </button>
                            {p.userId && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiFetch(`/api/admin/patients/${p.id}/account`, {
                                    method: 'PATCH',
                                    body: JSON.stringify({ isActive: !p.accountActive }),
                                  });
                                  notifyOk('Patient portal account updated.');
                                  await loadAdminData();
                                }}
                                className="px-2.5 py-1 rounded-lg border border-slate-300 text-xs cursor-pointer"
                              >
                                {p.accountActive ? 'Disable' : 'Enable'}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* SECTION: WEBSITE & CONTENT */}
          {section === 'website' && webForm && (
            <div className="space-y-8">
              <form
                onSubmit={saveWebsiteSettings}
                className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 space-y-5"
              >
                <h2 className="font-display text-xl font-semibold text-slate-900">
                  Homepage Banners, Clinic Copy &amp; Contact Info
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Hero Headline
                    </label>
                    <input
                      type="text"
                      value={webForm.heroHeadline}
                      onChange={(e) => setWebForm({ ...webForm, heroHeadline: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Hero Subtitle
                    </label>
                    <input
                      type="text"
                      value={webForm.heroSubtitle}
                      onChange={(e) => setWebForm({ ...webForm, heroSubtitle: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Hero Banner Image URL (or Upload)
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={webForm.heroImageUrl}
                        onChange={(e) => setWebForm({ ...webForm, heroImageUrl: e.target.value })}
                        className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                      />
                      <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold cursor-pointer hover:bg-slate-50">
                        <Upload className="w-3.5 h-3.5" />
                        Upload
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            try {
                              const url = await uploadImage(f);
                              setWebForm({ ...webForm, heroImageUrl: url });
                            } catch (err) {
                              notifyErr(err, 'Upload failed.');
                            }
                          }}
                        />
                      </label>
                    </div>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      About Us Introduction
                    </label>
                    <textarea
                      rows={2}
                      value={webForm.aboutIntro}
                      onChange={(e) => setWebForm({ ...webForm, aboutIntro: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Address</label>
                    <input
                      type="text"
                      value={webForm.address}
                      onChange={(e) => setWebForm({ ...webForm, address: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                    <input
                      type="email"
                      value={webForm.email}
                      onChange={(e) => setWebForm({ ...webForm, email: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
                    <input
                      type="text"
                      value={webForm.phone}
                      onChange={(e) => setWebForm({ ...webForm, phone: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      WhatsApp Number
                    </label>
                    <input
                      type="text"
                      value={webForm.whatsappNumber}
                      onChange={(e) => setWebForm({ ...webForm, whatsappNumber: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Instagram URL</label>
                    <input
                      type="text"
                      value={webForm.socialLinks.instagram}
                      onChange={(e) =>
                        setWebForm({
                          ...webForm,
                          socialLinks: { ...webForm.socialLinks, instagram: e.target.value },
                        })
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">LinkedIn URL</label>
                    <input
                      type="text"
                      value={webForm.socialLinks.linkedin}
                      onChange={(e) =>
                        setWebForm({
                          ...webForm,
                          socialLinks: { ...webForm.socialLinks, linkedin: e.target.value },
                        })
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                </div>

                {/* FAQs editor */}
                <div className="pt-4 border-t border-slate-100 space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900">Homepage &amp; Clinic FAQs</h3>
                  <div className="space-y-2">
                    {webForm.faqs.map((faq, idx) => (
                      <div
                        key={idx}
                        className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-3 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-slate-900">{faq.question}</p>
                          <p className="text-slate-600 mt-0.5">{faq.answer}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setWebForm({
                              ...webForm,
                              faqs: webForm.faqs.filter((_, i) => i !== idx),
                            })
                          }
                          className="text-rose-700 hover:underline shrink-0 cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={newFaqQ}
                      onChange={(e) => setNewFaqQ(e.target.value)}
                      placeholder="New FAQ question"
                      className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
                    />
                    <input
                      type="text"
                      value={newFaqA}
                      onChange={(e) => setNewFaqA(e.target.value)}
                      placeholder="Answer"
                      className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newFaqQ.trim() || !newFaqA.trim()) return;
                        setWebForm({
                          ...webForm,
                          faqs: [...webForm.faqs, { question: newFaqQ.trim(), answer: newFaqA.trim() }],
                        });
                        setNewFaqQ('');
                        setNewFaqA('');
                      }}
                      className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                    >
                      Add FAQ Item
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-[#0F4C81] text-white text-sm font-semibold hover:bg-[#0B3A63] cursor-pointer"
                >
                  Save Website Content
                </button>
              </form>

              {/* Gallery & Testimonials Management */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4">
                  <h3 className="font-display text-lg font-semibold text-slate-900 flex items-center gap-2">
                    <ImageIcon className="w-4 h-4 text-[#0F4C81]" />
                    Gallery Photographs ({galleryList.length})
                  </h3>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {galleryList.map((g) => (
                      <div key={g.id} className="flex items-center justify-between gap-3 border border-slate-100 rounded-xl p-2.5 text-xs">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <ResilientImage
                            src={g.imageUrl}
                            alt={g.title}
                            className="w-10 h-10 rounded-lg object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="font-semibold truncate">{g.title}</p>
                            <p className="text-slate-500">{g.category}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/admin/gallery/${g.id}`, { method: 'DELETE' });
                            notifyOk('Gallery item removed.');
                            await loadAdminData();
                            await onRefreshPublic();
                          }}
                          className="text-rose-700 hover:underline shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="pt-3 border-t border-slate-100 space-y-2.5">
                    <input
                      type="text"
                      value={galTitle}
                      onChange={(e) => setGalTitle(e.target.value)}
                      placeholder="Photo title"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                    />
                    <select
                      value={galCategory}
                      onChange={(e) =>
                        setGalCategory(e.target.value as 'Before & After' | 'Clinic Facility' | 'Equipment')
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                    >
                      <option value="Clinic Facility">Clinic Facility</option>
                      <option value="Equipment">Equipment</option>
                      <option value="Before & After">Before &amp; After</option>
                    </select>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={galUrl}
                        onChange={(e) => setGalUrl(e.target.value)}
                        placeholder="Image URL"
                        className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs"
                      />
                      <label className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium cursor-pointer">
                        Upload
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (f) setGalUrl(await uploadImage(f));
                          }}
                        />
                      </label>
                    </div>
                    <input
                      type="text"
                      value={galDesc}
                      onChange={(e) => setGalDesc(e.target.value)}
                      placeholder="Short description"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                    />
                    {galCategory === 'Before & After' && (
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={galBefore}
                          onChange={(e) => setGalBefore(e.target.value)}
                          placeholder="Before summary"
                          className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
                        />
                        <input
                          type="text"
                          value={galAfter}
                          onChange={(e) => setGalAfter(e.target.value)}
                          placeholder="After summary"
                          className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
                        />
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await apiFetch('/api/admin/gallery', {
                            method: 'POST',
                            body: JSON.stringify({
                              title: galTitle,
                              category: galCategory,
                              imageUrl: galUrl,
                              description: galDesc,
                              beforeSummary: galBefore,
                              afterSummary: galAfter,
                            }),
                          });
                          setGalTitle('');
                          setGalDesc('');
                          notifyOk('Gallery photograph added.');
                          await loadAdminData();
                          await onRefreshPublic();
                        } catch (err) {
                          notifyErr(err, 'Failed to add gallery item.');
                        }
                      }}
                      className="w-full py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold cursor-pointer"
                    >
                      Add to Gallery
                    </button>
                  </div>
                </div>

                {/* Testimonials */}
                <div className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4">
                  <h3 className="font-display text-lg font-semibold text-slate-900">
                    Patient Testimonials ({testimonialsList.length})
                  </h3>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {testimonialsList.map((t) => (
                      <div key={t.id} className="flex items-start justify-between gap-3 border border-slate-100 rounded-xl p-3 text-xs">
                        <div>
                          <p className="font-semibold">
                            {t.patientName} · {t.treatment}
                          </p>
                          <p className="text-slate-600 line-clamp-2 mt-0.5">{t.quote}</p>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/admin/testimonials/${t.id}`, { method: 'DELETE' });
                            notifyOk('Testimonial deleted.');
                            await loadAdminData();
                            await onRefreshPublic();
                          }}
                          className="text-rose-700 shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="pt-3 border-t border-slate-100 space-y-2.5">
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={testName}
                        onChange={(e) => setTestName(e.target.value)}
                        placeholder="Patient name"
                        className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
                      />
                      <input
                        type="text"
                        value={testTreatment}
                        onChange={(e) => setTestTreatment(e.target.value)}
                        placeholder="Treatment"
                        className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
                      />
                    </div>
                    <input
                      type="text"
                      value={testOutcome}
                      onChange={(e) => setTestOutcome(e.target.value)}
                      placeholder="Outcome summary"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                    />
                    <textarea
                      rows={2}
                      value={testQuote}
                      onChange={(e) => setTestQuote(e.target.value)}
                      placeholder="Patient review quote"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await apiFetch('/api/admin/testimonials', {
                            method: 'POST',
                            body: JSON.stringify({
                              patientName: testName,
                              treatment: testTreatment,
                              outcomeSummary: testOutcome,
                              quote: testQuote,
                            }),
                          });
                          setTestName('');
                          setTestTreatment('');
                          setTestOutcome('');
                          setTestQuote('');
                          notifyOk('Testimonial added.');
                          await loadAdminData();
                          await onRefreshPublic();
                        } catch (err) {
                          notifyErr(err, 'Failed to add testimonial.');
                        }
                      }}
                      className="w-full py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold cursor-pointer"
                    >
                      Add Testimonial
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SECTION: SETTINGS & LOGS */}
          {section === 'settings' && webForm && (
            <div className="space-y-8">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Clinic Branding, Booking Rules & Holidays */}
                <form
                  onSubmit={saveWebsiteSettings}
                  className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4"
                >
                  <h2 className="font-display text-xl font-semibold text-slate-900">
                    Clinic Name, Booking Rules &amp; Holidays
                  </h2>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Clinic Name</label>
                    <input
                      type="text"
                      value={webForm.clinicName}
                      onChange={(e) => setWebForm({ ...webForm, clinicName: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Logo URL</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={webForm.logoUrl}
                        onChange={(e) => setWebForm({ ...webForm, logoUrl: e.target.value })}
                        placeholder="Optional custom clinic logo"
                        className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                      />
                      <label className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold cursor-pointer">
                        Upload
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (f) setWebForm({ ...webForm, logoUrl: await uploadImage(f) });
                          }}
                        />
                      </label>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Slot (mins)
                      </label>
                      <input
                        type="number"
                        value={webForm.slotSettings.slotDurationMinutes}
                        onChange={(e) =>
                          setWebForm({
                            ...webForm,
                            slotSettings: {
                              ...webForm.slotSettings,
                              slotDurationMinutes: Number(e.target.value),
                            },
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Max Days
                      </label>
                      <input
                        type="number"
                        value={webForm.slotSettings.maxAdvanceDays}
                        onChange={(e) =>
                          setWebForm({
                            ...webForm,
                            slotSettings: {
                              ...webForm.slotSettings,
                              maxAdvanceDays: Number(e.target.value),
                            },
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Cancel Notice (h)
                      </label>
                      <input
                        type="number"
                        value={webForm.slotSettings.cancellationNoticeHours}
                        onChange={(e) =>
                          setWebForm({
                            ...webForm,
                            slotSettings: {
                              ...webForm.slotSettings,
                              cancellationNoticeHours: Number(e.target.value),
                            },
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm tabular-nums"
                      />
                    </div>
                  </div>

                  <label className="flex items-center gap-2.5 text-sm font-medium text-slate-800 pt-1">
                    <input
                      type="checkbox"
                      checked={webForm.bookingEnabled}
                      onChange={(e) =>
                        setWebForm({ ...webForm, bookingEnabled: e.target.checked })
                      }
                    />
                    Online Appointment Booking Enabled
                  </label>

                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    <p className="text-xs font-semibold text-slate-800">Clinic Holidays</p>
                    <div className="flex flex-wrap gap-2">
                      {webForm.holidays.map((h) => (
                        <span
                          key={h}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-xs font-mono"
                        >
                          {h}
                          <button
                            type="button"
                            onClick={() =>
                              setWebForm({
                                ...webForm,
                                holidays: webForm.holidays.filter((x) => x !== h),
                              })
                            }
                            className="text-rose-700 cursor-pointer"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="date"
                        value={newHoliday}
                        onChange={(e) => setNewHoliday(e.target.value)}
                        className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newHoliday || webForm.holidays.includes(newHoliday)) return;
                          setWebForm({
                            ...webForm,
                            holidays: [...webForm.holidays, newHoliday].sort(),
                          });
                          setNewHoliday('');
                        }}
                        className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold cursor-pointer"
                      >
                        Add Holiday
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-[#0F4C81] text-white text-sm font-semibold cursor-pointer"
                  >
                    Save Clinic Settings
                  </button>
                </form>

                {/* Admin Password & Notification Settings */}
                <div className="space-y-6">
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      try {
                        const res = await apiFetch<{ message: string }>('/api/admin/password', {
                          method: 'PUT',
                          body: JSON.stringify({
                            currentPassword: curAdminPass,
                            newPassword: newAdminPass,
                          }),
                        });
                        setCurAdminPass('');
                        setNewAdminPass('');
                        notifyOk(res.message);
                      } catch (err) {
                        notifyErr(err, 'Failed to change password.');
                      }
                    }}
                    className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4"
                  >
                    <h2 className="font-display text-xl font-semibold text-slate-900">
                      Change Admin Password
                    </h2>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Current Password
                      </label>
                      <input
                        type="password"
                        required
                        value={curAdminPass}
                        onChange={(e) => setCurAdminPass(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        New Password (min 8 chars)
                      </label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={newAdminPass}
                        onChange={(e) => setNewAdminPass(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>
                    <button
                      type="submit"
                      className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold cursor-pointer"
                    >
                      Update Password
                    </button>
                  </form>

                  <div className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-3">
                    <h3 className="font-display text-lg font-semibold text-slate-900 flex items-center gap-2">
                      <Bell className="w-4 h-4 text-[#0F4C81]" />
                      External Notification Gateways
                    </h3>
                    <div className="text-xs space-y-2">
                      <p className="flex justify-between border-b border-slate-100 pb-2">
                        <span>Email Gateway (Resend API)</span>
                        <span
                          className={
                            gatewayStatus.emailConfigured ? 'text-teal-700 font-semibold' : 'text-amber-800'
                          }
                        >
                          {gatewayStatus.emailConfigured ? 'Configured' : 'Not Configured (RESEND_API_KEY)'}
                        </span>
                      </p>
                      <p className="flex justify-between">
                        <span>WhatsApp Cloud API</span>
                        <span
                          className={
                            gatewayStatus.whatsappConfigured
                              ? 'text-teal-700 font-semibold'
                              : 'text-amber-800'
                          }
                        >
                          {gatewayStatus.whatsappConfigured
                            ? 'Configured'
                            : 'Not Configured (WHATSAPP_API_TOKEN)'}
                        </span>
                      </p>
                    </div>
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      In-app portal alerts are delivered directly to patient accounts. External Email and WhatsApp messages only report Delivered when the live provider API returns HTTP 2xx confirmation.
                    </p>
                  </div>
                </div>
              </div>

              {/* Notification Delivery Logs */}
              <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200">
                  <h3 className="font-semibold text-slate-900">Notification Delivery Logs</h3>
                </div>
                <div className="overflow-x-auto max-h-72">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-4">Channel</th>
                        <th className="py-2.5 px-4">Event</th>
                        <th className="py-2.5 px-4">Recipient</th>
                        <th className="py-2.5 px-4">Delivery Status</th>
                        <th className="py-2.5 px-4">Detail</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {notifLogs.map((n) => (
                        <tr key={n.id}>
                          <td className="py-2.5 px-4 font-medium uppercase">{n.channel}</td>
                          <td className="py-2.5 px-4">{n.eventType}</td>
                          <td className="py-2.5 px-4">{n.recipientEmail || n.recipientPhone}</td>
                          <td className="py-2.5 px-4 font-semibold">
                            {n.deliveryStatus === 'delivered'
                              ? 'Delivered'
                              : n.deliveryStatus === 'not_configured'
                              ? 'Not Configured'
                              : 'Failed'}
                          </td>
                          <td className="py-2.5 px-4 text-slate-500">{n.providerResponse}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Contact Inquiries */}
              <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200">
                  <h3 className="font-semibold text-slate-900">Contact Page Inquiries ({messagesList.length})</h3>
                </div>
                <div className="divide-y divide-slate-100">
                  {messagesList.length === 0 ? (
                    <p className="p-6 text-sm text-slate-500">No contact messages submitted yet.</p>
                  ) : (
                    messagesList.map((m) => (
                      <div key={m.id} className="p-4 text-xs sm:text-sm space-y-1">
                        <div className="flex justify-between">
                          <span className="font-semibold text-slate-900">
                            {m.name} · {m.subject}
                          </span>
                          <span className="text-xs text-slate-500">{m.email} · {m.phone}</span>
                        </div>
                        <p className="text-slate-600">{m.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* MODAL: Appointment Detail */}
      {detailAppt && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="font-display text-xl font-semibold">
                Booking {detailAppt.bookingCode}
              </h3>
              <button type="button" onClick={() => setDetailAppt(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="text-sm space-y-2 tabular-nums">
              <p><strong>Patient:</strong> {detailAppt.patientName}</p>
              <p><strong>Phone:</strong> {detailAppt.patientPhone}</p>
              <p><strong>Email:</strong> {detailAppt.patientEmail}</p>
              <p><strong>Service:</strong> {detailAppt.serviceName}</p>
              <p><strong>Dentist:</strong> {detailAppt.doctorName}</p>
              <p><strong>Date &amp; Slot:</strong> {detailAppt.appointmentDate} · {detailAppt.timeSlot}</p>
              <p><strong>Status:</strong> {detailAppt.status}</p>
              <p><strong>Problem Description:</strong> {detailAppt.problemDescription || 'None provided'}</p>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Reschedule */}
      {rescheduleAppt && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={submitReschedule}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <h3 className="font-display text-xl font-semibold">
              Reschedule {rescheduleAppt.bookingCode}
            </h3>
            <div>
              <label className="block text-xs font-medium mb-1">Dentist</label>
              <select
                value={reschedDoctorId}
                onChange={(e) => setReschedDoctorId(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {doctorsList.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">New Date</label>
              <input
                type="date"
                required
                value={reschedDate}
                onChange={(e) => setReschedDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">New Time (HH:mm)</label>
              <input
                type="time"
                required
                value={reschedTime}
                onChange={(e) => setReschedTime(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRescheduleAppt(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#0F4C81] text-white text-sm font-semibold"
              >
                Save Reschedule
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Manual Appointment */}
      {manualApptOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={submitManualAppointment}
            className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl my-8"
          >
            <div className="flex justify-between items-center">
              <h3 className="font-display text-xl font-semibold">Add Manual Appointment</h3>
              <button type="button" onClick={() => setManualApptOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <select
                value={manServiceId}
                onChange={(e) => setManServiceId(Number(e.target.value))}
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white"
              >
                {servicesList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <select
                value={manDoctorId}
                onChange={(e) => setManDoctorId(Number(e.target.value))}
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white"
              >
                {doctorsList.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
              <input
                type="date"
                required
                value={manDate}
                onChange={(e) => setManDate(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300"
              />
              <input
                type="time"
                required
                value={manSlot}
                onChange={(e) => setManSlot(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300"
              />
              <input
                type="text"
                required
                value={manName}
                onChange={(e) => setManName(e.target.value)}
                placeholder="Patient Full Name"
                className="px-3 py-2 rounded-xl border border-slate-300"
              />
              <input
                type="tel"
                required
                value={manPhone}
                onChange={(e) => setManPhone(e.target.value)}
                placeholder="Mobile Number"
                className="px-3 py-2 rounded-xl border border-slate-300"
              />
              <input
                type="email"
                required
                value={manEmail}
                onChange={(e) => setManEmail(e.target.value)}
                placeholder="Email"
                className="px-3 py-2 rounded-xl border border-slate-300"
              />
              <select
                value={manStatus}
                onChange={(e) => setManStatus(e.target.value as 'Pending' | 'Confirmed')}
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white"
              >
                <option value="Confirmed">Confirmed</option>
                <option value="Pending">Pending</option>
              </select>
            </div>
            <textarea
              rows={2}
              value={manProblem}
              onChange={(e) => setManProblem(e.target.value)}
              placeholder="Clinical notes / dental concern"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#0F4C81] text-white text-sm font-semibold"
            >
              Create Appointment
            </button>
          </form>
        </div>
      )}

      {/* MODAL: Doctor Form */}
      {doctorModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={saveDoctor}
            className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl my-8"
          >
            <div className="flex justify-between items-center">
              <h3 className="font-display text-xl font-semibold">
                {editingDoctor ? 'Edit Doctor Profile' : 'Add New Doctor'}
              </h3>
              <button type="button" onClick={() => setDoctorModalOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 text-sm">
              <input
                type="text"
                required
                value={docName}
                onChange={(e) => setDocName(e.target.value)}
                placeholder="Doctor Name"
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
              <input
                type="text"
                required
                value={docQual}
                onChange={(e) => setDocQual(e.target.value)}
                placeholder="Qualifications (e.g. BDS, MDS)"
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={docSpec}
                  onChange={(e) => setDocSpec(e.target.value)}
                  placeholder="Specialization"
                  className="px-3 py-2 rounded-xl border border-slate-300"
                />
                <input
                  type="number"
                  required
                  value={docExp}
                  onChange={(e) => setDocExp(e.target.value)}
                  placeholder="Years Experience"
                  className="px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <input
                type="text"
                required
                value={docTimings}
                onChange={(e) => setDocTimings(e.target.value)}
                placeholder="Consultation Timings (e.g. 09:00 – 17:30)"
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={docPhoto}
                  onChange={(e) => setDocPhoto(e.target.value)}
                  placeholder="Photo URL"
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-300"
                />
                <label className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold cursor-pointer flex items-center gap-1">
                  <Upload className="w-3.5 h-3.5" />
                  Upload
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) setDocPhoto(await uploadImage(f));
                    }}
                  />
                </label>
              </div>
              <textarea
                rows={3}
                required
                value={docBio}
                onChange={(e) => setDocBio(e.target.value)}
                placeholder="Short Biography"
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
              <div className="flex flex-wrap gap-2">
                {DAYS_OF_WEEK.map((day) => {
                  const checked = docDays.includes(day);
                  return (
                    <label key={day} className="inline-flex items-center gap-1 text-xs">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setDocDays((prev) =>
                            checked ? prev.filter((d) => d !== day) : [...prev, day]
                          )
                        }
                      />
                      {day.slice(0, 3)}
                    </label>
                  );
                })}
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-medium">
                <input
                  type="checkbox"
                  checked={docActive}
                  onChange={(e) => setDocActive(e.target.checked)}
                />
                Active on booking calendar
              </label>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#0F4C81] text-white text-sm font-semibold"
            >
              Save Doctor
            </button>
          </form>
        </div>
      )}

      {/* MODAL: Doctor Availability Schedule */}
      {availDoc && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={saveAvailability}
            className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-xl my-8"
          >
            <div className="flex justify-between items-center">
              <h3 className="font-display text-xl font-semibold">
                Weekly Schedule: {availDoc.name}
              </h3>
              <button type="button" onClick={() => setAvailDoc(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2.5">
              {availGrid.map((row, idx) => (
                <div
                  key={row.dayOfWeek}
                  className="grid grid-cols-12 items-center gap-2 text-xs border border-slate-200 rounded-xl p-2.5"
                >
                  <label className="col-span-3 flex items-center gap-2 font-medium">
                    <input
                      type="checkbox"
                      checked={row.isAvailable}
                      onChange={(e) =>
                        setAvailGrid((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, isAvailable: e.target.checked } : r
                          )
                        )
                      }
                    />
                    {DAYS_OF_WEEK[row.dayOfWeek]}
                  </label>
                  <input
                    type="time"
                    value={row.startTime}
                    onChange={(e) =>
                      setAvailGrid((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, startTime: e.target.value } : r))
                      )
                    }
                    className="col-span-3 px-2 py-1 rounded border border-slate-300"
                  />
                  <input
                    type="time"
                    value={row.endTime}
                    onChange={(e) =>
                      setAvailGrid((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, endTime: e.target.value } : r))
                      )
                    }
                    className="col-span-3 px-2 py-1 rounded border border-slate-300"
                  />
                  <input
                    type="number"
                    min={15}
                    max={120}
                    value={row.slotDurationMinutes}
                    onChange={(e) =>
                      setAvailGrid((prev) =>
                        prev.map((r, i) =>
                          i === idx ? { ...r, slotDurationMinutes: Number(e.target.value) } : r
                        )
                      )
                    }
                    className="col-span-3 px-2 py-1 rounded border border-slate-300"
                    title="Minutes per slot"
                  />
                </div>
              ))}
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#0F4C81] text-white text-sm font-semibold"
            >
              Save Doctor Availability
            </button>
          </form>
        </div>
      )}

      {/* MODAL: Service Form */}
      {serviceModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={saveService}
            className="bg-white rounded-2xl max-w-xl w-full p-6 space-y-3.5 shadow-xl my-8"
          >
            <div className="flex justify-between items-center">
              <h3 className="font-display text-xl font-semibold">
                {editingService ? 'Edit Dental Service' : 'Add Dental Service'}
              </h3>
              <button type="button" onClick={() => setServiceModalOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <input
                type="text"
                required
                value={svcName}
                onChange={(e) => setSvcName(e.target.value)}
                placeholder="Service Name"
                className="px-3 py-2 rounded-xl border border-slate-300"
              />
              <input
                type="text"
                required
                value={svcCategory}
                onChange={(e) => setSvcCategory(e.target.value)}
                placeholder="Category"
                className="px-3 py-2 rounded-xl border border-slate-300"
              />
              <input
                type="number"
                required
                value={svcPrice}
                onChange={(e) => setSvcPrice(e.target.value)}
                placeholder="Price (₹)"
                className="px-3 py-2 rounded-xl border border-slate-300"
              />
              <input
                type="text"
                required
                value={svcDurationLabel}
                onChange={(e) => setSvcDurationLabel(e.target.value)}
                placeholder="Duration Label (e.g. 45 mins)"
                className="px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <input
              type="text"
              required
              value={svcShort}
              onChange={(e) => setSvcShort(e.target.value)}
              placeholder="Short description"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <textarea
              rows={3}
              required
              value={svcDesc}
              onChange={(e) => setSvcDesc(e.target.value)}
              placeholder="Full clinical description"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <textarea
                rows={3}
                value={svcBenefits}
                onChange={(e) => setSvcBenefits(e.target.value)}
                placeholder="Benefits (one per line)"
                className="px-3 py-2 rounded-xl border border-slate-300"
              />
              <textarea
                rows={3}
                value={svcSteps}
                onChange={(e) => setSvcSteps(e.target.value)}
                placeholder="Procedure steps (one per line)"
                className="px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={svcImage}
                onChange={(e) => setSvcImage(e.target.value)}
                placeholder="Image URL"
                className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
              <label className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold cursor-pointer">
                Upload
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setSvcImage(await uploadImage(f));
                  }}
                />
              </label>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={svcPublished}
                  onChange={(e) => setSvcPublished(e.target.checked)}
                />
                Published
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={svcFeatured}
                  onChange={(e) => setSvcFeatured(e.target.checked)}
                />
                Featured on Homepage
              </label>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#0F4C81] text-white text-sm font-semibold"
            >
              Save Service
            </button>
          </form>
        </div>
      )}

      {/* MODAL: Patient History */}
      {historyModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 space-y-4 shadow-xl">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="font-display text-xl font-semibold">
                {historyModal.patient.fullName} — Appointment History
              </h3>
              <button type="button" onClick={() => setHistoryModal(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            {historyModal.history.length === 0 ? (
              <p className="text-sm text-slate-500">No appointments recorded for this patient.</p>
            ) : (
              <div className="space-y-2.5 max-h-80 overflow-y-auto">
                {historyModal.history.map((h) => (
                  <div key={h.id} className="border border-slate-200 rounded-xl p-3 text-xs space-y-1">
                    <div className="flex justify-between font-semibold">
                      <span className="font-mono">{h.bookingCode}</span>
                      <span>{h.status}</span>
                    </div>
                    <p>{h.serviceName} · {h.doctorName}</p>
                    <p className="text-slate-500 tabular-nums">{h.appointmentDate} · {h.timeSlot}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: Edit Patient */}
      {editingPatient && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await apiFetch(`/api/admin/patients/${editingPatient.id}`, {
                  method: 'PUT',
                  body: JSON.stringify(editingPatient),
                });
                setEditingPatient(null);
                notifyOk('Patient record updated.');
                await loadAdminData();
              } catch (err) {
                notifyErr(err, 'Failed to update patient.');
              }
            }}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-3 shadow-xl text-sm"
          >
            <h3 className="font-display text-xl font-semibold">Edit Patient Info</h3>
            <input
              type="text"
              required
              value={editingPatient.fullName}
              onChange={(e) => setEditingPatient({ ...editingPatient, fullName: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
            <input
              type="tel"
              required
              value={editingPatient.phone}
              onChange={(e) => setEditingPatient({ ...editingPatient, phone: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
            <input
              type="text"
              value={editingPatient.address}
              onChange={(e) => setEditingPatient({ ...editingPatient, address: e.target.value })}
              placeholder="Address"
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
            <textarea
              rows={2}
              value={editingPatient.medicalNotes}
              onChange={(e) => setEditingPatient({ ...editingPatient, medicalNotes: e.target.value })}
              placeholder="Medical Notes"
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingPatient(null)}
                className="px-4 py-2 rounded-xl border border-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#0F4C81] text-white font-semibold"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
