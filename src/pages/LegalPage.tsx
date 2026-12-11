import React from 'react';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import type { ClinicSettings } from '../lib/types.ts';

interface LegalPageProps {
  mode: 'privacy' | 'terms';
  settings: ClinicSettings | null;
  onNavigate: (path: string) => void;
}

export const LegalPage: React.FC<LegalPageProps> = ({ mode, settings, onNavigate }) => {
  const clinicName = settings?.clinicName || 'Narayan Dental Care';
  const address = settings?.address || 'Srikot, Srinagar, Garhwal, Uttarakhand 246174, India';
  const noticeHours = settings?.slotSettings?.cancellationNoticeHours ?? 12;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-10">
      <button
        type="button"
        onClick={() => onNavigate('/')}
        className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F4C81] hover:text-teal-700 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to {clinicName}
      </button>

      <div className="space-y-3">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-teal-800">
          <ShieldCheck className="w-4 h-4" />
          <span>Clinical Governance &amp; Transparency</span>
        </div>
        <h1 className="font-display text-4xl font-semibold text-slate-900">
          {mode === 'privacy' ? 'Patient Privacy Policy' : 'Terms of Care & Appointment Policy'}
        </h1>
        <p className="text-sm text-slate-500">
          {clinicName} · {address}
        </p>
      </div>

      {mode === 'privacy' ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-8 space-y-6 text-sm text-slate-700 leading-relaxed">
          <section className="space-y-2">
            <h2 className="font-display text-xl font-semibold text-slate-900">
              1. Patient Information Collected
            </h2>
            <p>
              When you schedule an appointment, register in the Patient Portal, or use our AI booking assistant, {clinicName} collects your name, mobile number, email address, appointment preferences, and any dental concern notes you voluntarily submit.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="font-display text-xl font-semibold text-slate-900">
              2. How Your Clinical Records Are Used
            </h2>
            <p>
              Your information is used strictly to verify consultation availability, reserve your appointment slot without double booking, send booking confirmations or schedule updates, and assist Dr. Narayan in preparing for your clinical examination.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="font-display text-xl font-semibold text-slate-900">
              3. Portal Security &amp; Access Controls
            </h2>
            <p>
              Patient accounts are protected by cryptographic password hashing and role-based access verification so patients may only view and manage their own appointment history, notifications, and profile details.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="font-display text-xl font-semibold text-slate-900">
              4. Contact for Privacy Requests
            </h2>
            <p>
              For updates or deletion requests regarding your dental records, contact us at{' '}
              <span className="font-medium text-slate-900">{settings?.email || 'care@narayandentalcare.in'}</span> or call{' '}
              <span className="font-medium text-slate-900">{settings?.phone || '+91 1346 252 400'}</span>.
            </p>
          </section>
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-8 space-y-6 text-sm text-slate-700 leading-relaxed">
          <section className="space-y-2">
            <h2 className="font-display text-xl font-semibold text-slate-900">
              1. Clinical Evaluation &amp; No Guaranteed Outcomes
            </h2>
            <p>
              All service descriptions, indicative fees, and sample gallery cases presented on this website are for general patient education only. Final treatment suitability, duration, and clinical plans are determined strictly after in-person examination and diagnostic imaging by Dr. Narayan. Individual healing and aesthetic outcomes vary based on anatomy, oral hygiene, and systemic health.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="font-display text-xl font-semibold text-slate-900">
              2. Appointment Confirmation &amp; Cancellation Policy
            </h2>
            <p>
              Submitting an appointment online or through the AI assistant immediately holds the chosen time slot as Pending to prevent double booking. Patients may cancel confirmed or pending bookings directly through the Patient Portal at least {noticeHours} hours prior to the scheduled visit time. For urgent same-day changes, please call {settings?.phone || '+91 1346 252 400'}.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="font-display text-xl font-semibold text-slate-900">
              3. Emergency Dental Guidance
            </h2>
            <p>
              Online chat and booking tools are not a substitute for emergency medical triage. For severe swelling, uncontrolled bleeding, or dental trauma, call our priority desk at{' '}
              <span className="font-medium text-slate-900">{settings?.emergencyPhone || '+91 94120 52499'}</span> immediately.
            </p>
          </section>
        </div>
      )}
    </div>
  );
};
