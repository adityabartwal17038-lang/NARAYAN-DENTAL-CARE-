import React from 'react';
import { Award, CheckCircle2, Cpu, HeartHandshake, ShieldCheck } from 'lucide-react';
import { CLINIC_IMAGES, ResilientImage } from '../lib/assets.ts';
import type { ClinicSettings, Doctor, GalleryItem } from '../lib/types.ts';

interface AboutPageProps {
  settings: ClinicSettings | null;
  doctors: Doctor[];
  gallery: GalleryItem[];
  onOpenBooking: () => void;
  onNavigate: (path: string) => void;
}

export const AboutPage: React.FC<AboutPageProps> = ({
  settings,
  doctors,
  gallery,
  onOpenBooking,
  onNavigate,
}) => {
  const facilityPhotos = gallery.filter((g) => g.category !== 'Before & After');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-20">
      {/* Intro Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
          <p className="text-xs font-semibold text-teal-800">About {settings?.clinicName}</p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-slate-900 leading-tight text-balance">
            Trusted oro-dental care in the heart of Srinagar Garhwal.
          </h1>
          <p className="text-base text-slate-600 leading-relaxed">
            {settings?.aboutIntro}
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={onOpenBooking}
              className="px-6 py-3 rounded-xl bg-[#0F4C81] text-white text-sm font-semibold hover:bg-[#0B3A63] cursor-pointer"
            >
              Book Consultation
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/doctors')}
              className="px-6 py-3 rounded-xl border border-slate-300 text-slate-800 text-sm font-semibold hover:bg-slate-50 cursor-pointer"
            >
              Meet Our Specialists
            </button>
          </div>
        </div>
        <div className="lg:col-span-6 rounded-3xl overflow-hidden border border-slate-200/80 min-h-[340px]">
          <ResilientImage
            src={settings?.heroImageUrl || CLINIC_IMAGES.heroLounge}
            alt="Narayan Dental Care reception lounge in Srinagar Garhwal"
          />
        </div>
      </section>

      {/* Mission, Vision, Philosophy */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-7 space-y-3">
          <HeartHandshake className="w-6 h-6 text-teal-700" />
          <h2 className="font-display text-2xl font-semibold text-slate-900">Our Mission</h2>
          <p className="text-sm text-slate-600 leading-relaxed">{settings?.mission}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-7 space-y-3">
          <Award className="w-6 h-6 text-[#0F4C81]" />
          <h2 className="font-display text-2xl font-semibold text-slate-900">Our Vision</h2>
          <p className="text-sm text-slate-600 leading-relaxed">{settings?.vision}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-7 space-y-3">
          <CheckCircle2 className="w-6 h-6 text-teal-700" />
          <h2 className="font-display text-2xl font-semibold text-slate-900">Care Philosophy</h2>
          <p className="text-sm text-slate-600 leading-relaxed">{settings?.philosophy}</p>
        </div>
      </section>

      {/* Infrastructure, Equipment & Safety */}
      <section className="bg-white rounded-3xl border border-slate-200/80 p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-6 space-y-5">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-teal-800">
            <Cpu className="w-4 h-4" />
            <span>Infrastructure &amp; Advanced Equipment</span>
          </div>
          <h2 className="font-display text-3xl font-semibold text-slate-900">
            Digital diagnostics, acoustic privacy &amp; hospital-grade sterilization
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Our clinic houses four sound-insulated treatment suites, a dedicated 3D CBCT imaging bay, wireless optical intraoral scanners, and endodontic operating microscopes—reducing chairside time while improving diagnostic clarity.
          </p>
          <div className="rounded-2xl bg-sky-50/70 border border-sky-100 p-5 space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <ShieldCheck className="w-4 h-4 text-teal-700" />
              <span>Patient Safety &amp; Infection Control</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {settings?.safetyNote}
            </p>
          </div>
        </div>
        <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-2xl overflow-hidden border border-slate-200 aspect-[4/3]">
            <ResilientImage
              src={CLINIC_IMAGES.operatorySuite}
              alt="Private dental operatory suite"
            />
          </div>
          <div className="rounded-2xl overflow-hidden border border-slate-200 aspect-[4/3]">
            <ResilientImage
              src={CLINIC_IMAGES.techScanner}
              alt="3D optical intraoral scanner workstation"
            />
          </div>
          {facilityPhotos.slice(0, 2).map((photo) => (
            <div
              key={photo.id}
              className="rounded-2xl overflow-hidden border border-slate-200 aspect-[4/3]"
            >
              <ResilientImage src={photo.imageUrl} alt={photo.title} />
            </div>
          ))}
        </div>
      </section>

      {/* Experienced Dental Professionals */}
      <section className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-teal-800">Multidisciplinary Team</p>
            <h2 className="font-display text-3xl font-semibold text-slate-900 mt-1">
              Experienced Dental Professionals
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/doctors')}
            className="text-sm font-semibold text-[#0F4C81] hover:text-teal-700 cursor-pointer"
          >
            View complete doctor schedules →
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {doctors.map((doc) => (
            <div
              key={doc.id}
              className="bg-white rounded-2xl border border-slate-200/80 p-6 flex items-start gap-5"
            >
              <div className="w-20 h-20 rounded-xl overflow-hidden shrink-0 bg-sky-50">
                <ResilientImage src={doc.photoUrl} alt={doc.name} />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-display text-xl font-semibold text-slate-900">{doc.name}</h3>
                <p className="text-xs font-medium text-teal-800">
                  {doc.specialization} · {doc.qualification}
                </p>
                <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">{doc.bio}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
