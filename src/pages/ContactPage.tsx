import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Send,
} from 'lucide-react';
import { ClinicMap } from '../components/ClinicMap.tsx';
import type { ClinicSettings } from '../lib/types.ts';

interface ContactPageProps {
  settings: ClinicSettings | null;
}

export const ContactPage: React.FC<ContactPageProps> = ({ settings }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const whatsappDigits = (settings?.whatsappNumber || '+919412052400').replace(/[^\d]/g, '');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, phone, subject, message }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to submit inquiry.');
      }
      setSuccess(data.message || 'Thank you. Our care coordinator team has received your inquiry.');
      setName('');
      setEmail('');
      setPhone('');
      setSubject('');
      setMessage('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-14">
      <div className="max-w-2xl space-y-3">
        <p className="text-xs font-semibold text-teal-800">Get in Touch</p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-slate-900">
          Contact &amp; Clinic Location
        </h1>
        <p className="text-base text-slate-600 leading-relaxed">
          Reach our care coordinators for appointment guidance, insurance queries, or urgent dental triage.
        </p>
      </div>

      {/* Emergency Notice */}
      <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-slate-900">
              Urgent Dental Emergency Triage
            </p>
            <p className="text-xs sm:text-sm text-slate-700 mt-0.5">
              For acute tooth pain, facial swelling, knocked-out teeth, or dental trauma, call our priority emergency desk directly.
            </p>
          </div>
        </div>
        <a
          href={`tel:${settings?.emergencyPhone || '+919412052499'}`}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-900 text-white text-xs font-semibold hover:bg-amber-950 whitespace-nowrap shrink-0 tabular-nums"
        >
          <Phone className="w-4 h-4" />
          {settings?.emergencyPhone || '+91 94120 52499'}
        </a>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Contact Info Cards */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200/80 p-7 space-y-6">
            <div className="flex items-start gap-3.5">
              <MapPin className="w-5 h-5 text-[#0F4C81] shrink-0 mt-1" />
              <div>
                <h2 className="font-semibold text-sm text-slate-900">Clinic Address</h2>
                <p className="text-sm text-slate-600 mt-1 leading-relaxed">{settings?.address}</p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <Phone className="w-5 h-5 text-[#0F4C81] shrink-0 mt-1" />
              <div>
                <h2 className="font-semibold text-sm text-slate-900">Phone &amp; WhatsApp</h2>
                <p className="text-sm text-slate-600 mt-1 tabular-nums">{settings?.phone}</p>
                <a
                  href={`https://wa.me/${whatsappDigits}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2.5 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  Message on WhatsApp
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <Mail className="w-5 h-5 text-[#0F4C81] shrink-0 mt-1" />
              <div>
                <h2 className="font-semibold text-sm text-slate-900">Email</h2>
                <a
                  href={`mailto:${settings?.email}`}
                  className="text-sm text-[#0F4C81] hover:underline mt-1 block"
                >
                  {settings?.email}
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <Clock className="w-5 h-5 text-[#0F4C81] shrink-0 mt-1" />
              <div className="w-full">
                <h2 className="font-semibold text-sm text-slate-900 mb-2">Working Hours</h2>
                <ul className="space-y-1.5 text-sm text-slate-600 tabular-nums">
                  {(settings?.workingHours || []).map((wh) => (
                    <li key={wh.day} className="flex justify-between gap-4">
                      <span>{wh.day}</span>
                      <span className="font-medium text-slate-900">{wh.hours}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* Contact Form */}
        <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/80 p-7 sm:p-9">
          <h2 className="font-display text-2xl font-semibold text-slate-900">Send a Message</h2>
          <p className="text-sm text-slate-600 mt-1">
            Have a question about a treatment or upcoming visit? Write to our care team below.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {error && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800">
                {error}
              </div>
            )}
            {success && (
              <div className="rounded-xl bg-teal-50 border border-teal-200 px-4 py-3 text-sm text-teal-900 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
                <span>{success}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1" htmlFor="cName">
                  Full Name *
                </label>
                <input
                  id="cName"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1" htmlFor="cPhone">
                  Phone Number *
                </label>
                <input
                  id="cPhone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1" htmlFor="cEmail">
                  Email Address *
                </label>
                <input
                  id="cEmail"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1" htmlFor="cSubject">
                  Subject *
                </label>
                <input
                  id="cSubject"
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g. Implant consultation query"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1" htmlFor="cMsg">
                Message *
              </label>
              <textarea
                id="cMsg"
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#0F4C81] text-white text-sm font-semibold hover:bg-[#0B3A63] transition-colors cursor-pointer disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              {submitting ? 'Sending…' : 'Submit Inquiry'}
            </button>
          </form>
        </div>
      </div>

      {/* Interactive Google Map */}
      <div className="space-y-4">
        <h2 className="font-display text-2xl font-semibold text-slate-900">Find Us on the Map</h2>
        <ClinicMap
          clinicName={settings?.clinicName || 'Narayan Dental Care'}
          address={settings?.address || 'Srikot, Srinagar, Garhwal, Uttarakhand 246174, India'}
          latitude={settings?.latitude || '30.2094'}
          longitude={settings?.longitude || '78.8034'}
          phone={settings?.phone || '+91 1346 252 400'}
        />
      </div>
    </div>
  );
};
