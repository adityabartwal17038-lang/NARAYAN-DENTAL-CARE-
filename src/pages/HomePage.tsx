import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  Bot,
  CalendarCheck,
  ChevronDown,
  Clock,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Sparkles,
  Star,
} from 'lucide-react';
import { Reveal, useSmoothParallax } from '../components/Reveal.tsx';
import { CLINIC_IMAGES, ResilientImage } from '../lib/assets.ts';
import type {
  ClinicSettings,
  DentalService,
  Doctor,
  GalleryItem,
  TestimonialItem,
} from '../lib/types.ts';

interface HomePageProps {
  settings: ClinicSettings | null;
  services: DentalService[];
  doctors: Doctor[];
  testimonials: TestimonialItem[];
  gallery: GalleryItem[];
  onNavigate: (path: string) => void;
  onOpenBooking: (preselect?: { serviceId?: number; doctorId?: number }) => void;
  onOpenAiAssistant?: () => void;
  onOpenQuickContact?: () => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  settings,
  services,
  doctors,
  testimonials,
  gallery,
  onNavigate,
  onOpenBooking,
  onOpenAiAssistant,
  onOpenQuickContact,
}) => {
  const [openFaq, setOpenFaq] = useState<number>(0);
  const [pricingCategory, setPricingCategory] = useState<string>('All');
  const heroBgRef = useRef<HTMLDivElement | null>(null);
  useSmoothParallax(heroBgRef, 0.14);

  const featuredServices = services.filter((s) => s.isFeatured).slice(0, 6);
  const displayServices = featuredServices.length > 0 ? featuredServices : services.slice(0, 6);
  const serviceCategories = ['All', ...Array.from(new Set(services.map((s) => s.category)))];
  const filteredFeeServices =
    pricingCategory === 'All'
      ? services
      : services.filter((s) => s.category === pricingCategory);
  const transformations = gallery.filter((g) => g.category === 'Before & After').slice(0, 2);
  const facilities = gallery.filter((g) => g.category !== 'Before & After').slice(0, 3);
  const faqs = settings?.faqs || [];
  const whatsappClean = (settings?.whatsappNumber || '+919412052400').replace(/[^\d]/g, '');

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-slate-950">
        <div ref={heroBgRef} className="absolute inset-0 animate-hero-zoom">
          <ResilientImage
            src={settings?.heroImageUrl || CLINIC_IMAGES.heroLounge}
            alt="Narayan Dental Care clinic reception in Srinagar Garhwal"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950/85 via-slate-950/60 to-slate-950/30" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 sm:py-32 lg:py-40">
          <div className="max-w-2xl space-y-6">
            <p className="cinema-stagger-1 text-xs sm:text-sm font-medium tracking-wide text-teal-200">
              {settings?.clinicName || 'Narayan Dental Care'} · {settings?.tagline || 'Advanced Oro-Dental, Implant & Family Care · Srinagar Garhwal'}
            </p>
            <h1 className="cinema-stagger-2 font-display text-4xl sm:text-5xl lg:text-6xl font-semibold text-white leading-[1.08] tracking-tight text-balance">
              {settings?.heroHeadline || 'Your Smile, Our Priority.'}
            </h1>
            <p className="cinema-stagger-3 text-base sm:text-lg text-slate-200 leading-relaxed max-w-xl">
              {settings?.heroSubtitle ||
                'Experience advanced dental care with expert dentists and modern technology.'}
            </p>
            <div className="cinema-stagger-4 flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => onOpenBooking()}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-teal-600 text-white text-sm font-semibold hover:bg-teal-500 transition-all duration-300 shadow-lg hover:shadow-teal-900/30 cursor-pointer whitespace-nowrap"
              >
                <CalendarCheck className="w-4 h-4" />
                Book Appointment
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/services')}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white/15 backdrop-blur-md border border-white/30 text-white text-sm font-semibold hover:bg-white/25 transition-all duration-300 cursor-pointer whitespace-nowrap"
              >
                Explore Services
                <ArrowRight className="w-4 h-4" />
              </button>
              {onOpenAiAssistant && (
                <button
                  type="button"
                  onClick={onOpenAiAssistant}
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-sky-400/20 backdrop-blur-md border border-teal-300/40 text-teal-100 text-sm font-semibold hover:bg-sky-400/30 transition-all duration-300 cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-4 h-4" />
                  AI Instant Booking
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Benchmark Strip below Hero */}
      <section className="border-b border-slate-200/80 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
          <div>
            <p className="font-display text-2xl sm:text-3xl font-semibold text-[#0F4C81] tabular-nums">
              {services.length || 17}
            </p>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              Specialized clinical &amp; aesthetic dental services
            </p>
          </div>
          <div>
            <p className="font-display text-2xl sm:text-3xl font-semibold text-[#0F4C81] tabular-nums">
              {doctors.length || 1} {doctors.length === 1 ? 'Specialist' : 'Specialists'}
            </p>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              Prosthodontics, implants, orthodontics &amp; endodontics
            </p>
          </div>
          <div>
            <p className="font-display text-2xl sm:text-3xl font-semibold text-[#0F4C81]">
              Class-B
            </p>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              Vacuum autoclave &amp; HEPA-13 operatory filtration
            </p>
          </div>
          <div>
            <p className="font-display text-2xl sm:text-3xl font-semibold text-[#0F4C81]">
              Live Slots
            </p>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              Real-time calendar locking with zero double booking
            </p>
          </div>
        </div>
      </section>

      {/* Featured Dental Services */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-semibold text-teal-800 tracking-wide">Clinical Disciplines</p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-slate-900 mt-1.5 text-balance">
              Featured Dental Services
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/services')}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#0F4C81] hover:text-teal-700 transition-colors cursor-pointer self-start md:self-auto"
          >
            View all {services.length} treatments
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {displayServices.map((svc, idx) => (
            <Reveal key={svc.id} delayMs={idx * 35} className="flex">
              <article className="group cinema-card bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs hover:shadow-lg hover:border-teal-200 flex flex-col w-full">
                <div className="aspect-[4/3] overflow-hidden bg-sky-50">
                  <ResilientImage
                    src={svc.imageUrl}
                    alt={svc.name}
                    className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300 ease-out"
                  />
                </div>
                <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {svc.category} · {svc.durationLabel}
                    </p>
                    <h3 className="font-display text-xl font-semibold text-slate-900 mt-1.5">
                      {svc.name}
                    </h3>
                    <p className="text-sm text-slate-600 mt-2 leading-relaxed line-clamp-3">
                      {svc.shortDescription}
                    </p>
                  </div>
                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-[#0F4C81] tabular-nums">
                      From ₹{svc.price.toLocaleString('en-IN')}
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onNavigate(`/services/${svc.slug}`)}
                        className="text-xs font-semibold text-slate-700 hover:text-[#0F4C81] cursor-pointer"
                      >
                        Details
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenBooking({ serviceId: svc.id })}
                        className="px-3.5 py-2 rounded-lg bg-sky-50 text-[#0F4C81] text-xs font-semibold hover:bg-[#0F4C81] hover:text-white transition-colors cursor-pointer"
                      >
                        Book
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Why Choose Us */}
      <section className="bg-gradient-to-b from-sky-50/70 to-[#FAF9F6] border-y border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
            <div className="lg:col-span-5 flex flex-col justify-between space-y-6">
              <div>
                <p className="text-xs font-semibold text-teal-800">Why Choose Us</p>
                <h2 className="font-display text-3xl sm:text-4xl font-semibold text-slate-900 mt-1.5 text-balance">
                  Evidence-based dentistry designed around patient calm.
                </h2>
                <p className="text-sm sm:text-base text-slate-600 mt-4 leading-relaxed">
                  {settings?.philosophy ||
                    'We combine 3D digital diagnostics, gentle clinical pacing, and clear treatment education so every visit feels predictable and reassuring.'}
                </p>
              </div>
              <div className="rounded-2xl overflow-hidden border border-slate-200 aspect-[4/3] bg-white">
                <ResilientImage
                  src={CLINIC_IMAGES.operatorySuite}
                  alt="Modern digital dental operatory suite"
                />
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6 content-center">
              {[
                {
                  num: '01.',
                  title: 'Digital 3D Precision',
                  body: 'CBCT 3D bone mapping and optical intraoral scanning replace traditional impression trays for accurate diagnostics.',
                },
                {
                  num: '02.',
                  title: 'Specialist Collaboration',
                  body: 'Prosthodontists, implantologists, orthodontists, and endodontists review complex cases together under one roof.',
                },
                {
                  num: '03.',
                  title: 'Hospital-Grade Sterilization',
                  body: 'Validated Class-B vacuum autoclaving, single-use sterile barriers, and medical HEPA-13 air exchange in every suite.',
                },
                {
                  num: '04.',
                  title: 'Transparent Care Plans',
                  body: 'Review high-resolution scans chairside with clear timelines, itemized fees, and zero pressure or exaggerated claims.',
                },
              ].map((pillar) => (
                <div
                  key={pillar.num}
                  className="bg-white/90 backdrop-blur-sm rounded-2xl border border-slate-200/80 p-6 space-y-2.5"
                >
                  <span className="font-mono text-xs font-semibold text-teal-700">{pillar.num}</span>
                  <h3 className="font-display text-xl font-semibold text-slate-900">{pillar.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{pillar.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Meet Our Dentists */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-semibold text-teal-800">Clinical Team</p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-slate-900 mt-1.5">
              Meet Our Dentists
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/doctors')}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#0F4C81] hover:text-teal-700 cursor-pointer self-start md:self-auto"
          >
            Full doctor profiles
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div
          className={
            doctors.length === 1
              ? 'grid grid-cols-1 max-w-md gap-6'
              : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6'
          }
        >
          {doctors.slice(0, 4).map((doc, idx) => (
            <Reveal key={doc.id} delayMs={idx * 35} className="flex">
              <div className="group cinema-card bg-white rounded-2xl border border-slate-200/80 overflow-hidden flex flex-col justify-between shadow-xs hover:shadow-lg w-full">
                <div>
                  <div className="aspect-square overflow-hidden bg-sky-50">
                    <ResilientImage
                      src={doc.photoUrl}
                      alt={doc.name}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300 ease-out"
                    />
                  </div>
                  <div className="p-5 space-y-2">
                    <p className="text-xs font-medium text-teal-800">{doc.specialization}</p>
                    <h3 className="font-display text-lg font-semibold text-slate-900">{doc.name}</h3>
                    <p className="text-xs text-slate-500">{doc.qualification}</p>
                    <p className="text-xs text-slate-600 pt-1 tabular-nums">
                      {doc.experienceYears} years experience · {doc.consultationTimings}
                    </p>
                  </div>
                </div>
                <div className="px-5 pb-5">
                  <button
                    type="button"
                    onClick={() => onOpenBooking({ doctorId: doc.id })}
                    className="w-full py-2.5 px-4 rounded-xl bg-sky-50 text-[#0F4C81] text-xs font-semibold hover:bg-[#0F4C81] hover:text-white transition-colors cursor-pointer"
                  >
                    Book with {doc.name.split(' ').slice(-1)[0]}
                  </button>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* AI Schedule & WhatsApp Automation + Transparent Studio Fee Guide */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20 space-y-12">
        {onOpenAiAssistant && (
          <Reveal>
            <div className="rounded-3xl bg-gradient-to-r from-sky-50 via-white to-teal-50 border border-teal-200/80 p-7 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-xs">
              <div className="space-y-2.5 max-w-2xl">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-teal-800">
                  <Bot className="w-4 h-4" />
                  <span>AI Booking &amp; Doctor WhatsApp Automation</span>
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900">
                  Check Dr. Narayan’s live schedule &amp; dispatch your booking directly to WhatsApp
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Tell our AI assistant your dental concern and preferred day. It checks live open slots in real time, prevents double booking, reserves your appointment ID, and prepares an instant WhatsApp alert for Dr. Narayan.
                </p>
              </div>
              <div className="flex flex-wrap gap-3 shrink-0">
                <button
                  type="button"
                  onClick={onOpenAiAssistant}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#0F4C81] text-white text-sm font-semibold hover:bg-[#0B3A63] transition-colors shadow-sm cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-teal-200" />
                  Launch AI Booking Assistant
                </button>
              </div>
            </div>
          </Reveal>
        )}

        {/* Categorized Treatment & Indicative Fee Schedule (Aurea Dental Studio pattern) */}
        <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-10 space-y-7 shadow-xs">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-teal-800">Fee Transparency</p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 mt-1">
                Clinical Treatments &amp; Indicative Fee Guide
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Final treatment plans and costs are confirmed transparently after diagnostic examination.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {serviceCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setPricingCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                    pricingCategory === cat
                      ? 'bg-[#0F4C81] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {filteredFeeServices.map((svc) => (
              <div
                key={svc.id}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-sky-50/30 px-2 rounded-xl transition-colors"
              >
                <div className="space-y-0.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => onNavigate(`/services/${svc.slug}`)}
                    className="font-semibold text-sm sm:text-base text-slate-900 hover:text-[#0F4C81] text-left cursor-pointer"
                  >
                    {svc.name}
                  </button>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {svc.category} · {svc.durationLabel}
                  </p>
                </div>
                <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                  <span className="font-semibold text-sm text-[#0F4C81] tabular-nums">
                    From ₹{svc.price.toLocaleString('en-IN')}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenBooking({ serviceId: svc.id })}
                    className="px-3.5 py-1.5 rounded-lg border border-teal-200 bg-teal-50/70 text-teal-900 text-xs font-semibold hover:bg-teal-700 hover:text-white transition-colors cursor-pointer"
                  >
                    Book Slot
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Before & After + Clinic Facilities & Equipment */}
      <section className="bg-white border-y border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 space-y-16">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-teal-800">Visual Showcase</p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-slate-900 mt-1.5">
                Smile Transformations &amp; Clinical Facilities
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/gallery')}
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#0F4C81] hover:text-teal-700 cursor-pointer"
            >
              Explore full gallery
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {transformations.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {transformations.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-slate-200/80 bg-[#FAF9F6] overflow-hidden grid grid-cols-1 sm:grid-cols-2 items-stretch"
                >
                  <div className="aspect-[4/3] sm:aspect-auto bg-slate-100">
                    <ResilientImage src={item.imageUrl} alt={item.title} />
                  </div>
                  <div className="p-6 flex flex-col justify-between space-y-3">
                    <div>
                      <p className="text-xs text-slate-500">
                        {item.category}
                        {item.isDemo ? ' · Illustrative Sample Case' : ''}
                      </p>
                      <h3 className="font-display text-lg font-semibold text-slate-900 mt-1">
                        {item.title}
                      </h3>
                      {item.beforeSummary && (
                        <p className="text-xs text-slate-600 mt-3">
                          <strong className="text-slate-800">Before:</strong> {item.beforeSummary}
                        </p>
                      )}
                      {item.afterSummary && (
                        <p className="text-xs text-slate-600 mt-1.5">
                          <strong className="text-teal-800">After:</strong> {item.afterSummary}
                        </p>
                      )}
                    </div>
                    {item.treatmentDuration && (
                      <p className="text-xs text-slate-500 pt-2 border-t border-slate-200/80 tabular-nums">
                        Treatment timeline: {item.treatmentDuration}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Facilities & Equipment Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {facilities.map((fac, idx) => (
              <Reveal key={fac.id} delayMs={idx * 35} className="flex">
                <div className="group cinema-card rounded-2xl border border-slate-200/80 overflow-hidden bg-white hover:shadow-lg w-full">
                  <div className="aspect-[4/3] bg-sky-50 overflow-hidden">
                    <ResilientImage
                      src={fac.imageUrl}
                      alt={fac.title}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300 ease-out"
                    />
                  </div>
                  <div className="p-5 space-y-1.5">
                    <p className="text-xs text-teal-800 font-medium">{fac.category}</p>
                    <h3 className="font-display text-lg font-semibold text-slate-900">{fac.title}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{fac.description}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Patient Testimonials */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="max-w-2xl mb-10">
          <p className="text-xs font-semibold text-teal-800">Patient Voices</p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-slate-900 mt-1.5">
            Patient Testimonials &amp; Care Experiences
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {testimonials.slice(0, 3).map((t, idx) => (
            <Reveal key={t.id} delayMs={idx * 35} className="flex">
              <blockquote className="cinema-card bg-white rounded-2xl border border-slate-200/80 p-6 flex flex-col justify-between space-y-5 hover:shadow-md w-full">
                <div className="space-y-3">
                  <div className="flex items-center gap-1 text-amber-500" aria-label={`${t.rating} out of 5 stars`}>
                    {Array.from({ length: t.rating }).map((_, sIdx) => (
                      <Star key={sIdx} className="w-4 h-4 fill-current" />
                    ))}
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">“{t.quote}”</p>
                </div>
                <footer className="pt-4 border-t border-slate-100 text-xs">
                  <p className="font-semibold text-slate-900">
                    {t.patientName} · {t.treatment}
                  </p>
                  <p className="text-slate-500 mt-0.5">
                    {t.outcomeSummary}
                    {t.isDemo ? ' · Sample Review' : ''}
                  </p>
                </footer>
              </blockquote>
            </Reveal>
          ))}
        </div>
      </section>

      {/* FAQs */}
      <section className="bg-sky-50/50 border-y border-slate-200/80">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
          <div className="text-center mb-10">
            <p className="text-xs font-semibold text-teal-800">Common Questions</p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-slate-900 mt-1.5">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="space-y-3">
            {faqs.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={idx}
                  className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    aria-expanded={isOpen}
                    className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 cursor-pointer"
                  >
                    <span className="font-semibold text-sm sm:text-base text-slate-900">
                      {faq.question}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 text-sm text-slate-600 leading-relaxed">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Contact Details & Location CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="rounded-3xl bg-gradient-to-br from-[#0F4C81] to-teal-800 text-white p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <p className="text-xs font-medium text-teal-200">
              Visit {settings?.clinicName || 'Narayan Dental Care'}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-balance">
              Ready to schedule your clinical consultation in Srinagar Garhwal?
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 text-sm text-sky-100">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-teal-300 shrink-0 mt-1" />
                <span>{settings?.address}</span>
              </div>
              <div className="flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-teal-300 shrink-0 mt-1" />
                <span>Mon–Sat 09:30–19:30 · Sun By Appointment</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-teal-300 shrink-0" />
                <span className="tabular-nums">{settings?.phone}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 text-teal-300 shrink-0" />
                <span className="tabular-nums">Emergency: {settings?.emergencyPhone}</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-wrap lg:justify-end gap-3">
            <button
              type="button"
              onClick={() => onOpenBooking()}
              className="px-6 py-3.5 rounded-xl bg-white text-[#0F4C81] text-sm font-semibold hover:bg-sky-50 transition-colors cursor-pointer"
            >
              Book Appointment
            </button>
            <a
              href={`https://wa.me/${whatsappClean}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl border border-white/30 bg-white/10 text-white text-sm font-semibold hover:bg-white/20 transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp Clinic
            </a>
            <button
              type="button"
              onClick={() => onNavigate('/contact')}
              className="px-5 py-3.5 rounded-xl border border-white/30 text-white text-sm font-semibold hover:bg-white/10 transition-colors cursor-pointer"
            >
              Directions &amp; Map
            </button>
            {onOpenQuickContact && (
              <button
                type="button"
                onClick={onOpenQuickContact}
                className="px-5 py-3.5 rounded-xl border border-teal-300/40 bg-teal-500/20 text-teal-100 text-sm font-semibold hover:bg-teal-500/30 transition-colors cursor-pointer"
              >
                Request Callback
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
