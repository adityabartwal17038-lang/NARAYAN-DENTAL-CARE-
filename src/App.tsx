import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { AiBookingAssistant } from './components/AiBookingAssistant.tsx';
import { BookingWizard } from './components/BookingWizard.tsx';
import { Layout } from './components/Layout.tsx';
import { QuickContactDialog } from './components/QuickContactDialog.tsx';
import { AboutPage } from './pages/AboutPage.tsx';
import { AdminDashboardPage } from './pages/AdminDashboardPage.tsx';
import { ContactPage } from './pages/ContactPage.tsx';
import { DoctorsPage } from './pages/DoctorsPage.tsx';
import { GalleryPage } from './pages/GalleryPage.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { LegalPage } from './pages/LegalPage.tsx';
import { PatientPortalPage } from './pages/PatientPortalPage.tsx';
import { ServiceDetailPage } from './pages/ServiceDetailPage.tsx';
import { ServicesPage } from './pages/ServicesPage.tsx';
import {
  STATIC_CLINIC_SETTINGS,
  STATIC_DOCTORS,
  STATIC_GALLERY,
  STATIC_SERVICES,
  STATIC_TESTIMONIALS,
} from './lib/staticClinicData.ts';
import type {
  ClinicSettings,
  DentalService,
  Doctor,
  GalleryItem,
  TestimonialItem,
} from './lib/types.ts';

function normalizePath(rawPath: string): string {
  if (!rawPath || rawPath === '/') return '/';
  const cleaned = rawPath.split('?')[0].split('#')[0].replace(/\/+$/, '');
  return cleaned || '/';
}

export default function App() {
  const [currentPath, setCurrentPath] = useState<string>(() =>
    normalizePath(window.location.pathname)
  );
  const [bookingPreselect, setBookingPreselect] = useState<{
    serviceId?: number;
    doctorId?: number;
  }>({});

  const [settings, setSettings] = useState<ClinicSettings | null>(null);
  const [adminNeedsSetup, setAdminNeedsSetup] = useState<boolean>(false);
  const [services, setServices] = useState<DentalService[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [testimonials, setTestimonials] = useState<TestimonialItem[]>([]);
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [veilLeaving, setVeilLeaving] = useState<boolean>(false);
  const [showVeil, setShowVeil] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string>('');
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState<boolean>(false);
  const [aiOpen, setAiOpen] = useState<boolean>(false);
  const [quickContactOpen, setQuickContactOpen] = useState<boolean>(false);

  const loadPublicData = useCallback(async (silent = false) => {
    if (!silent) setLoadError('');
    try {
      const [clinicRes, servicesRes, doctorsRes, testimonialsRes, galleryRes] =
        await Promise.all([
          fetch('/api/clinic'),
          fetch('/api/services'),
          fetch('/api/doctors'),
          fetch('/api/testimonials'),
          fetch('/api/gallery'),
        ]);

      if (clinicRes.status === 404) {
        setSettings(STATIC_CLINIC_SETTINGS);
        setServices(STATIC_SERVICES);
        setDoctors(STATIC_DOCTORS);
        setTestimonials(STATIC_TESTIMONIALS);
        setGallery(STATIC_GALLERY);
        return;
      }

      if (!clinicRes.ok || !servicesRes.ok || !doctorsRes.ok) {
        throw new Error('Unable to connect to the Narayan Dental Care directory.');
      }

      const [clinicData, servicesData, doctorsData, testimonialsData, galleryData] =
        await Promise.all([
          clinicRes.json(),
          servicesRes.json(),
          doctorsRes.json(),
          testimonialsRes.ok ? testimonialsRes.json() : Promise.resolve({ testimonials: [] }),
          galleryRes.ok ? galleryRes.json() : Promise.resolve({ gallery: [] }),
        ]);

      setSettings(clinicData.settings ?? null);
      setAdminNeedsSetup(Boolean(clinicData.adminNeedsSetup));
      setServices(servicesData.services ?? []);
      setDoctors(doctorsData.doctors ?? []);
      setTestimonials(testimonialsData.testimonials ?? []);
      setGallery(galleryData.gallery ?? []);
    } catch (err) {
      if (!silent) {
        setLoadError(err instanceof Error ? err.message : 'Unable to load clinic data.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial load + soothing veil fade-out transition
  useEffect(() => {
    void loadPublicData(false);
  }, [loadPublicData]);

  useEffect(() => {
    if (!loading && showVeil) {
      setVeilLeaving(true);
      const timer = window.setTimeout(() => {
        setShowVeil(false);
      }, 450);
      return () => window.clearTimeout(timer);
    }
  }, [loading, showVeil]);

  // Real-time background refresh (every 25s + on tab focus/visibility)
  useEffect(() => {
    const refreshSilently = () => {
      if (document.visibilityState === 'visible') {
        void loadPublicData(true);
      }
    };
    const interval = window.setInterval(refreshSilently, 25000);
    window.addEventListener('focus', refreshSilently);
    document.addEventListener('visibilitychange', refreshSilently);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', refreshSilently);
      document.removeEventListener('visibilitychange', refreshSilently);
    };
  }, [loadPublicData]);

  useEffect(() => {
    const handlePop = () => {
      setCurrentPath(normalizePath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  useEffect(() => {
    const onQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const navigate = useCallback((targetPath: string) => {
    const normalized = normalizePath(targetPath);
    if (normalizePath(window.location.pathname) !== normalized) {
      window.history.pushState({}, '', normalized);
    }
    setCurrentPath(normalized);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openBooking = useCallback(
    (preselect?: { serviceId?: number; doctorId?: number }) => {
      setBookingPreselect(preselect || {});
      navigate('/book');
    },
    [navigate]
  );

  useEffect(() => {
    const baseName = settings?.clinicName || 'Narayan Dental Care';
    if (currentPath === '/') {
      document.title = `${baseName} · Advanced Clinical & Aesthetic Dentistry`;
    } else if (currentPath === '/about') {
      document.title = `About Us · ${baseName}`;
    } else if (currentPath === '/services') {
      document.title = `Dental Services · ${baseName}`;
    } else if (currentPath.startsWith('/services/')) {
      const slug = currentPath.replace('/services/', '');
      const svc = services.find((s) => s.slug === slug);
      document.title = svc ? `${svc.name} · ${baseName}` : `Service Details · ${baseName}`;
    } else if (currentPath === '/doctors') {
      document.title = `Our Dentists · ${baseName}`;
    } else if (currentPath === '/gallery') {
      document.title = `Smile Gallery & Facilities · ${baseName}`;
    } else if (currentPath === '/contact') {
      document.title = `Contact & Location · ${baseName}`;
    } else if (currentPath === '/book') {
      document.title = `Book Appointment · ${baseName}`;
    } else if (currentPath === '/portal') {
      document.title = `Patient Portal · ${baseName}`;
    } else if (currentPath === '/privacy') {
      document.title = `Privacy Policy · ${baseName}`;
    } else if (currentPath === '/terms') {
      document.title = `Terms of Care · ${baseName}`;
    } else if (currentPath === '/admin') {
      document.title = `Admin Dashboard · ${baseName}`;
    }
  }, [currentPath, services, settings]);

  const quotaBanner = mapsQuotaExceeded ? (
    <div
      role="alert"
      className="sticky top-0 z-50 bg-amber-50 border-b border-amber-200 px-4 py-2.5 text-amber-950 text-xs sm:text-sm flex items-center justify-between gap-4"
    >
      <div className="flex items-center gap-2 max-w-6xl mx-auto">
        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
        <span>
          Google Maps Platform preview quota was reached.{' '}
          <a
            href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold underline hover:text-amber-800"
          >
            Link your own Google Cloud API key
          </a>{' '}
          for uninterrupted map tiles, or use the direct clinic coordinates on the Contact page.
        </span>
      </div>
      <button
        type="button"
        onClick={() => setMapsQuotaExceeded(false)}
        aria-label="Dismiss map notice"
        className="p-1 rounded-lg hover:bg-amber-100 text-amber-800 shrink-0 cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  ) : null;

  const loadingVeil = showVeil ? (
    <div
      aria-hidden={!loading}
      className={`fixed inset-0 z-50 bg-gradient-to-br from-[#FAF9F6] via-[#F2F7FA] to-[#EDF7F6] flex flex-col items-center justify-center px-6 text-center transition-opacity duration-500 ease-out pointer-events-none ${
        veilLeaving ? 'opacity-0' : 'opacity-100'
      }`}
    >
      <div className="max-w-sm w-full space-y-6 flex flex-col items-center">
        <div className="relative flex items-center justify-center">
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-[#0F4C81] to-teal-600 shadow-lg shadow-sky-900/10 flex items-center justify-center text-white animate-gentle-breath">
            <svg className="w-9 h-9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
              <path d="M7 3c-2.2 0-4 1.8-4 4.2 0 2.5 1.3 5 2 7.5.6 2 1 4.3 2 5.3.7.7 1.4.2 1.8-.9.4-1.2 1-3.6 3.2-3.6s2.8 2.4 3.2 3.6c.4 1.1 1.1 1.6 1.8.9 1-1 1.4-3.3 2-5.3.7-2.5 2-5 2-7.5C21 4.8 19.2 3 17 3c-2.1 0-3.4 1.1-5 1.1S9.1 3 7 3z" />
            </svg>
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="font-display text-2xl font-semibold text-slate-900 tracking-tight">
            Narayan Dental Care
          </p>
          <p className="text-xs tracking-wide text-slate-500">
            Srikot, Srinagar Garhwal · Preparing your clinical experience…
          </p>
        </div>

        <div className="w-48 h-1 rounded-full bg-slate-200/80 overflow-hidden relative">
          <div className="absolute inset-y-0 left-0 w-1/2 rounded-full bg-gradient-to-r from-[#0F4C81] via-teal-500 to-sky-400 animate-shimmer-sweep" />
        </div>
      </div>
    </div>
  ) : null;

  if (loading && !settings) {
    return (
      <div className="min-h-screen bg-[#FAF9F6]">
        {loadingVeil}
      </div>
    );
  }

  if (loadError && !settings && currentPath !== '/admin') {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex flex-col items-center justify-center px-4 text-center space-y-4 animate-fade-up">
        <h1 className="font-display text-2xl font-semibold text-slate-900">
          Service Temporarily Unavailable
        </h1>
        <p className="text-sm text-slate-600 max-w-md">{loadError}</p>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            setShowVeil(true);
            setVeilLeaving(false);
            void loadPublicData(false);
          }}
          className="px-5 py-2.5 rounded-xl bg-[#0F4C81] text-white text-sm font-semibold hover:bg-[#0B3A63] transition-colors cursor-pointer"
        >
          Retry Connection
        </button>
      </div>
    );
  }

  if (currentPath === '/admin') {
    return (
      <>
        {loadingVeil}
        {quotaBanner}
        <div className="animate-page-enter">
          <AdminDashboardPage
            settings={settings}
            adminNeedsSetup={adminNeedsSetup}
            onRefreshPublic={() => loadPublicData(false)}
            onNavigate={navigate}
          />
        </div>
      </>
    );
  }

  let pageContent: React.ReactNode;

  if (currentPath === '/') {
    pageContent = (
      <HomePage
        settings={settings}
        services={services}
        doctors={doctors}
        testimonials={testimonials}
        gallery={gallery}
        onNavigate={navigate}
        onOpenBooking={openBooking}
        onOpenAiAssistant={() => setAiOpen(true)}
        onOpenQuickContact={() => setQuickContactOpen(true)}
      />
    );
  } else if (currentPath === '/about') {
    pageContent = (
      <AboutPage
        settings={settings}
        doctors={doctors}
        gallery={gallery}
        onOpenBooking={() => openBooking()}
        onNavigate={navigate}
      />
    );
  } else if (currentPath === '/services') {
    pageContent = (
      <ServicesPage
        services={services}
        onNavigate={navigate}
        onOpenBooking={openBooking}
      />
    );
  } else if (currentPath.startsWith('/services/')) {
    const slug = currentPath.slice('/services/'.length);
    const service = services.find((s) => s.slug === slug);
    pageContent = (
      <ServiceDetailPage
        service={service}
        allServices={services}
        onNavigate={navigate}
        onOpenBooking={openBooking}
      />
    );
  } else if (currentPath === '/doctors') {
    pageContent = <DoctorsPage doctors={doctors} onOpenBooking={openBooking} />;
  } else if (currentPath === '/gallery') {
    pageContent = (
      <GalleryPage gallery={gallery} onOpenBooking={() => openBooking()} />
    );
  } else if (currentPath === '/contact') {
    pageContent = <ContactPage settings={settings} />;
  } else if (currentPath === '/book') {
    pageContent = (
      <BookingWizard
        services={services}
        doctors={doctors}
        settings={settings}
        initialServiceId={bookingPreselect.serviceId}
        initialDoctorId={bookingPreselect.doctorId}
        onNavigate={navigate}
        onBooked={() => void loadPublicData(true)}
        onOpenAiAssistant={() => setAiOpen(true)}
      />
    );
  } else if (currentPath === '/portal') {
    pageContent = (
      <PatientPortalPage settings={settings} onOpenBooking={() => openBooking()} />
    );
  } else if (currentPath === '/privacy') {
    pageContent = <LegalPage mode="privacy" settings={settings} onNavigate={navigate} />;
  } else if (currentPath === '/terms') {
    pageContent = <LegalPage mode="terms" settings={settings} onNavigate={navigate} />;
  } else {
    pageContent = (
      <div className="max-w-3xl mx-auto px-4 py-24 text-center space-y-4">
        <p className="text-xs font-semibold text-teal-800">404</p>
        <h1 className="font-display text-4xl font-semibold text-slate-900">
          Page Not Found
        </h1>
        <p className="text-sm text-slate-600">
          The page you requested does not exist on {settings?.clinicName || 'our clinic site'}.
        </p>
        <div className="pt-2 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="px-5 py-2.5 rounded-xl bg-[#0F4C81] text-white text-sm font-semibold hover:bg-[#0B3A63] cursor-pointer"
          >
            Return Home
          </button>
          <button
            type="button"
            onClick={() => openBooking()}
            className="px-5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50 cursor-pointer"
          >
            Book Appointment
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      {loadingVeil}
      {quotaBanner}
      <Layout
        currentPath={currentPath}
        onNavigate={navigate}
        onOpenBooking={openBooking}
        settings={settings}
      >
        <div key={currentPath} className="animate-page-enter">
          {pageContent}
        </div>
      </Layout>
      <AiBookingAssistant
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        onOpen={() => setAiOpen(true)}
        settings={settings}
        onBooked={() => void loadPublicData(true)}
        onNavigate={navigate}
      />
      <QuickContactDialog
        open={quickContactOpen}
        onClose={() => setQuickContactOpen(false)}
        onOpenAiAssistant={() => setAiOpen(true)}
        settings={settings}
      />
    </>
  );
}
