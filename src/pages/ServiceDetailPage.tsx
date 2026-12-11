import React, { useState } from 'react';
import { ArrowLeft, CalendarCheck, CheckCircle2, ChevronDown, Clock, ShieldAlert } from 'lucide-react';
import { ResilientImage } from '../lib/assets.ts';
import type { DentalService } from '../lib/types.ts';

interface ServiceDetailPageProps {
  service: DentalService | undefined;
  allServices: DentalService[];
  onNavigate: (path: string) => void;
  onOpenBooking: (preselect?: { serviceId?: number }) => void;
}

export const ServiceDetailPage: React.FC<ServiceDetailPageProps> = ({
  service,
  allServices,
  onNavigate,
  onOpenBooking,
}) => {
  const [openFaq, setOpenFaq] = useState<number>(0);

  if (!service) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-display text-3xl font-semibold text-slate-900">Service Not Found</h1>
        <p className="text-sm text-slate-600">
          The requested dental treatment page could not be found.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/services')}
          className="px-5 py-2.5 rounded-xl bg-[#0F4C81] text-white text-sm font-semibold cursor-pointer"
        >
          Back to All Services
        </button>
      </div>
    );
  }

  const related = allServices
    .filter((s) => s.id !== service.id && s.category === service.category)
    .slice(0, 3);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-16">
      <div>
        <button
          type="button"
          onClick={() => onNavigate('/services')}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-950 mb-6 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          All Dental Services
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-7 space-y-5 flex flex-col justify-center">
            <p className="text-xs font-semibold text-teal-800">
              {service.category} · {service.durationLabel}
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-semibold text-slate-900 leading-tight text-balance">
              {service.name}
            </h1>
            <p className="text-base text-slate-600 leading-relaxed">{service.description}</p>
            <div className="flex flex-wrap items-center gap-6 pt-2 text-sm tabular-nums">
              <div>
                <span className="text-xs text-slate-500 block">Expected Duration</span>
                <span className="font-semibold text-slate-900 inline-flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-teal-700" />
                  {service.durationLabel}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Indicative Fee</span>
                <span className="font-semibold text-[#0F4C81]">From ₹{service.price.toLocaleString('en-IN')}</span>
              </div>
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => onOpenBooking({ serviceId: service.id })}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#0F4C81] text-white text-sm font-semibold hover:bg-[#0B3A63] transition-colors cursor-pointer"
              >
                <CalendarCheck className="w-4 h-4" />
                Book Appointment for {service.name}
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-3xl overflow-hidden border border-slate-200 min-h-[300px] bg-sky-50">
            <ResilientImage src={service.imageUrl} alt={service.name} />
          </div>
        </div>
      </div>

      {/* Benefits & Procedure */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-3xl border border-slate-200/80 p-8 space-y-5">
          <h2 className="font-display text-2xl font-semibold text-slate-900">Clinical Benefits</h2>
          <ul className="space-y-3.5">
            {service.benefits.map((b, i) => (
              <li key={i} className="flex items-start gap-3 text-sm text-slate-700 leading-relaxed">
                <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0 mt-1" />
                <span>{b}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-white rounded-3xl border border-slate-200/80 p-8 space-y-5">
          <h2 className="font-display text-2xl font-semibold text-slate-900">
            Treatment Procedure
          </h2>
          <ol className="space-y-4">
            {service.procedureSteps.map((step, i) => (
              <li key={i} className="flex items-start gap-3.5 text-sm text-slate-700 leading-relaxed">
                <span className="font-mono text-xs font-semibold text-[#0F4C81] bg-sky-50 border border-sky-200 rounded-lg px-2 py-1 shrink-0 tabular-nums">
                  0{i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>

      {/* Medically Responsible Disclosure */}
      <div className="rounded-2xl border border-slate-200 bg-sky-50/50 p-6 flex items-start gap-3.5 text-xs sm:text-sm text-slate-700">
        <ShieldAlert className="w-5 h-5 text-[#0F4C81] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>Clinical Note:</strong> Suitability, treatment timeline, and final clinical outcomes depend on your individual oral anatomy, bone and gum health, and adherence to post-treatment care. An in-person examination and diagnostic imaging are required before initiating treatment.
        </p>
      </div>

      {/* FAQs */}
      {service.faqs && service.faqs.length > 0 && (
        <div className="space-y-5">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900">
            Frequently Asked Questions
          </h2>
          <div className="space-y-3">
            {service.faqs.map((f, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={idx} className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 cursor-pointer"
                  >
                    <span className="font-semibold text-sm sm:text-base text-slate-900">
                      {f.question}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-500 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 text-sm text-slate-600 leading-relaxed">
                      {f.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Related Services */}
      {related.length > 0 && (
        <div className="space-y-5 pt-4 border-t border-slate-200">
          <h2 className="font-display text-2xl font-semibold text-slate-900">
            Related Treatments
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {related.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => onNavigate(`/services/${r.slug}`)}
                className="text-left bg-white rounded-2xl border border-slate-200 p-5 hover:border-teal-500 transition-colors cursor-pointer"
              >
                <p className="text-xs text-slate-500 tabular-nums">{r.durationLabel}</p>
                <h3 className="font-display text-lg font-semibold text-slate-900 mt-1">{r.name}</h3>
                <p className="text-xs text-slate-600 mt-1.5 line-clamp-2">{r.shortDescription}</p>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
