import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  ExternalLink,
  MessageCircle,
  Search,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../lib/authContext.tsx';
import { ResilientImage } from '../lib/assets.ts';
import type {
  AppointmentRecord,
  ClinicSettings,
  DentalService,
  Doctor,
  TimeSlotOption,
} from '../lib/types.ts';

interface BookingWizardProps {
  services: DentalService[];
  doctors: Doctor[];
  settings: ClinicSettings | null;
  initialServiceId?: number;
  initialDoctorId?: number;
  onNavigate: (path: string) => void;
  onBooked?: () => void;
  onOpenAiAssistant?: () => void;
}

interface NotificationDelivery {
  channel: 'in_app' | 'email' | 'whatsapp';
  deliveryStatus: 'delivered' | 'not_configured' | 'failed';
  detail: string;
}

export const BookingWizard: React.FC<BookingWizardProps> = ({
  services,
  doctors,
  settings,
  initialServiceId,
  initialDoctorId,
  onNavigate,
  onBooked,
  onOpenAiAssistant,
}) => {
  const { user, patient, apiFetch } = useAuth();
  const [step, setStep] = useState<number>(1);
  const [serviceId, setServiceId] = useState<number>(
    initialServiceId || services[0]?.id || 0
  );
  const [doctorId, setDoctorId] = useState<number>(
    initialDoctorId || doctors[0]?.id || 0
  );
  const [appointmentDate, setAppointmentDate] = useState<string>(() => {
    const tomorrow = new Date(Date.now() + 86400000);
    return tomorrow.toISOString().slice(0, 10);
  });
  const [timeSlot, setTimeSlot] = useState<string>('');
  const [slots, setSlots] = useState<TimeSlotOption[]>([]);
  const [slotNotice, setSlotNotice] = useState<string>('');
  const [slotsLoading, setSlotsLoading] = useState<boolean>(false);

  const [patientName, setPatientName] = useState<string>(user?.fullName || '');
  const [patientPhone, setPatientPhone] = useState<string>(
    patient?.phone || user?.phone || ''
  );
  const [patientEmail, setPatientEmail] = useState<string>(user?.email || '');
  const [problemDescription, setProblemDescription] = useState<string>('');

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [confirmedAppt, setConfirmedAppt] = useState<AppointmentRecord | null>(null);
  const [notifResults, setNotifResults] = useState<NotificationDelivery[]>([]);
  const [doctorWhatsappUrl, setDoctorWhatsappUrl] = useState<string>('');
  const [doctorWhatsappDetail, setDoctorWhatsappDetail] = useState<string>('');

  // Lookup state
  const [lookupCode, setLookupCode] = useState<string>('');
  const [lookupEmail, setLookupEmail] = useState<string>('');
  const [lookupResult, setLookupResult] = useState<AppointmentRecord | null>(null);
  const [lookupError, setLookupError] = useState<string>('');
  const [lookupLoading, setLookupLoading] = useState<boolean>(false);

  useEffect(() => {
    if (initialServiceId) setServiceId(initialServiceId);
  }, [initialServiceId]);

  useEffect(() => {
    if (initialDoctorId) setDoctorId(initialDoctorId);
  }, [initialDoctorId]);

  useEffect(() => {
    if (!serviceId && services.length > 0) setServiceId(services[0].id);
  }, [services, serviceId]);

  useEffect(() => {
    if (!doctorId && doctors.length > 0) setDoctorId(doctors[0].id);
  }, [doctors, doctorId]);

  useEffect(() => {
    if (user) {
      if (!patientName) setPatientName(user.fullName);
      if (!patientEmail) setPatientEmail(user.email);
      if (!patientPhone && (patient?.phone || user.phone)) {
        setPatientPhone(patient?.phone || user.phone);
      }
    }
  }, [user, patient, patientName, patientEmail, patientPhone]);

  useEffect(() => {
    if (!doctorId || !appointmentDate) return;
    let cancelled = false;

    const fetchSlots = (silent: boolean) => {
      if (!silent) {
        setSlotsLoading(true);
        setSlotNotice('');
        setTimeSlot('');
      }
      fetch(`/api/slots?doctorId=${doctorId}&date=${encodeURIComponent(appointmentDate)}&serviceId=${serviceId}`)
        .then(async (res) => {
          if (res.status === 404) {
            const dow = new Date(`${appointmentDate}T12:00:00`).getDay();
            const defaultTimes =
              dow === 0
                ? ['10:00', '10:30', '11:00', '11:30', '12:00', '12:30']
                : [
                    '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30',
                    '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00', '17:30', '18:00',
                  ];
            return {
              slots: defaultTimes.map((time) => ({ time, available: true, reason: '' })),
              reason: 'Requests are dispatched directly to Dr. Narayan via WhatsApp.',
            };
          }
          return res.json();
        })
        .then((data) => {
          if (cancelled) return;
          const nextSlots: TimeSlotOption[] = Array.isArray(data.slots) ? data.slots : [];
          setSlots(nextSlots);
          setSlotNotice(data.reason || '');
          setTimeSlot((prev) => {
            if (!prev) return prev;
            const match = nextSlots.find((s) => s.time === prev);
            if (match && !match.available) {
              setSlotNotice('Your previously highlighted slot was just reserved. Please pick another open time.');
              return '';
            }
            return prev;
          });
        })
        .catch(() => {
          if (!cancelled && !silent) setSlotNotice('Could not load available time slots.');
        })
        .finally(() => {
          if (!cancelled && !silent) setSlotsLoading(false);
        });
    };

    fetchSlots(false);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible' && !confirmedAppt) {
        fetchSlots(true);
      }
    }, 10000);
    const onFocus = () => {
      if (!confirmedAppt) fetchSlots(true);
    };
    window.addEventListener('focus', onFocus);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [doctorId, appointmentDate, serviceId, confirmedAppt]);

  const selectedService = services.find((s) => s.id === serviceId);
  const selectedDoctor = doctors.find((d) => d.id === doctorId);
  const minDate = new Date().toISOString().slice(0, 10);
  const maxDate = new Date(
    Date.now() + (settings?.slotSettings?.maxAdvanceDays ?? 60) * 86400000
  )
    .toISOString()
    .slice(0, 10);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!serviceId || !doctorId || !appointmentDate || !timeSlot) {
      setErrorMsg('Please select a service, dentist, date, and open time slot.');
      return;
    }
    if (patientName.trim().length < 2) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!/^[+\d\s()-]{7,30}$/.test(patientPhone.trim())) {
      setErrorMsg('Please enter a valid mobile number.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(patientEmail.trim())) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      const resp = await apiFetch<{
        appointment: AppointmentRecord;
        notificationResults: NotificationDelivery[];
        doctorWhatsappUrl?: string;
        doctorWhatsappDelivery?: NotificationDelivery;
      }>('/api/appointments', {
        method: 'POST',
        body: JSON.stringify({
          serviceId,
          doctorId,
          appointmentDate,
          timeSlot,
          patientName: patientName.trim(),
          patientPhone: patientPhone.trim(),
          patientEmail: patientEmail.trim(),
          problemDescription: problemDescription.trim(),
        }),
      });
      setConfirmedAppt(resp.appointment);
      setNotifResults(resp.notificationResults || []);
      setDoctorWhatsappUrl(resp.doctorWhatsappUrl || '');
      setDoctorWhatsappDetail(resp.doctorWhatsappDelivery?.detail || '');
      setStep(5);
      onBooked?.();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to submit booking. Please try again.';
      if (msg.includes('(404)')) {
        const waNum = (settings?.whatsappNumber || '+919412052400').replace(/\D/g, '');
        const svcName = selectedService?.name || 'Dental Consultation';
        const docName = selectedDoctor?.name || 'Dr. Narayan';
        const code = `NDC-WA-${Math.floor(1000 + Math.random() * 9000)}`;
        const waText = [
          `Hello ${docName}, I would like to book an appointment at ${settings?.clinicName || 'Narayan Dental Care'}.`,
          `Reference: ${code}`,
          `Patient: ${patientName.trim()} (${patientPhone.trim()})`,
          `Treatment: ${svcName}`,
          `Preferred Date & Time: ${appointmentDate} at ${timeSlot}`,
          problemDescription.trim() ? `Notes: ${problemDescription.trim()}` : '',
        ]
          .filter(Boolean)
          .join('\n');
        setConfirmedAppt({
          id: Date.now(),
          bookingCode: code,
          doctorId,
          serviceId,
          appointmentDate,
          timeSlot,
          patientName: patientName.trim(),
          patientPhone: patientPhone.trim(),
          patientEmail: patientEmail.trim(),
          problemDescription: problemDescription.trim(),
          status: 'Pending',
          doctorName: docName,
          serviceName: svcName,
          durationLabel: selectedService?.durationLabel,
          price: selectedService?.price,
        });
        setDoctorWhatsappUrl(`https://wa.me/${waNum}?text=${encodeURIComponent(waText)}`);
        setDoctorWhatsappDetail('Send this summary directly to Dr. Narayan on WhatsApp to finalize your slot.');
        setStep(5);
        return;
      }
      setErrorMsg(msg);
      // Refresh slots immediately in case of concurrent conflict
      fetch(`/api/slots?doctorId=${doctorId}&date=${encodeURIComponent(appointmentDate)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d && Array.isArray(d.slots)) setSlots(d.slots);
        })
        .catch(() => {});
    } finally {
      setSubmitting(false);
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError('');
    setLookupResult(null);
    if (!lookupCode.trim() || !lookupEmail.trim()) {
      setLookupError('Enter both your unique Appointment ID and email address.');
      return;
    }
    setLookupLoading(true);
    try {
      const res = await fetch(
        `/api/appointments/lookup?code=${encodeURIComponent(
          lookupCode.trim()
        )}&email=${encodeURIComponent(lookupEmail.trim())}`
      );
      const data = await res.json();
      if (!res.ok) {
        setLookupError(data.error || 'Booking not found.');
      } else {
        setLookupResult(data.appointment);
      }
    } catch {
      setLookupError('Unable to check booking status.');
    } finally {
      setLookupLoading(false);
    }
  };

  return (
    <div className="space-y-12">
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
        {/* Progress Stepper */}
        <div className="border-b border-slate-200/80 bg-sky-50/40 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-xs sm:text-sm">
            {[
              { n: 1, label: '01. Service' },
              { n: 2, label: '02. Dentist' },
              { n: 3, label: '03. Date & Slot' },
              { n: 4, label: '04. Patient Details' },
            ].map((item) => (
              <button
                key={item.n}
                type="button"
                disabled={step === 5 || (item.n > step && item.n > 2 && !timeSlot)}
                onClick={() => {
                  if (step !== 5) setStep(item.n);
                }}
                className={`px-3 py-1.5 rounded-lg font-medium transition-colors whitespace-nowrap cursor-pointer disabled:cursor-default ${
                  step === item.n
                    ? 'bg-[#0F4C81] text-white'
                    : step > item.n
                    ? 'bg-teal-50 text-teal-800 hover:bg-teal-100'
                    : 'text-slate-500'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3">
            {onOpenAiAssistant && (
              <button
                type="button"
                onClick={onOpenAiAssistant}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800 transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Book via AI &amp; WhatsApp
              </button>
            )}
            {settings && !settings.bookingEnabled && (
              <span className="text-xs font-medium text-amber-800 bg-amber-50 px-3 py-1 rounded-md border border-amber-200">
                Online booking is currently paused
              </span>
            )}
          </div>
        </div>

        <div className="p-6 sm:p-10">
          {errorMsg && (
            <div className="mb-6 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* STEP 1: Select Service */}
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-semibold text-slate-900">Select a Dental Service</h2>
                <p className="text-sm text-slate-600 mt-1">
                  Choose the consultation or treatment you need. Expected visit durations are shown transparently.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {services.map((svc) => {
                  const active = svc.id === serviceId;
                  return (
                    <button
                      key={svc.id}
                      type="button"
                      onClick={() => setServiceId(svc.id)}
                      className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                        active
                          ? 'border-[#0F4C81] bg-sky-50/70 ring-2 ring-[#0F4C81]/20'
                          : 'border-slate-200 hover:border-teal-400 bg-white'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-semibold text-slate-900 text-base">{svc.name}</h3>
                        <span className="text-sm font-semibold text-[#0F4C81] tabular-nums shrink-0">
                          ₹{svc.price.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        {svc.category} · {svc.durationLabel}
                      </p>
                      <p className="text-xs text-slate-600 mt-2 line-clamp-2 leading-relaxed">
                        {svc.shortDescription}
                      </p>
                    </button>
                  );
                })}
              </div>
              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  disabled={!serviceId}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#0F4C81] text-white text-sm font-semibold hover:bg-[#0B3A63] transition-colors cursor-pointer disabled:opacity-50"
                >
                  Continue to Dentist Selection
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: Select Dentist */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-semibold text-slate-900">Choose Your Preferred Dentist</h2>
                <p className="text-sm text-slate-600 mt-1">
                  All clinicians practice integrated digital care. Select a specialist below.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {doctors.map((doc) => {
                  const active = doc.id === doctorId;
                  return (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => setDoctorId(doc.id)}
                      className={`text-left p-4 rounded-2xl border flex items-start gap-4 transition-all cursor-pointer ${
                        active
                          ? 'border-[#0F4C81] bg-sky-50/70 ring-2 ring-[#0F4C81]/20'
                          : 'border-slate-200 hover:border-teal-400 bg-white'
                      }`}
                    >
                      <div className="w-16 h-16 rounded-xl overflow-hidden shrink-0 bg-slate-100">
                        <ResilientImage src={doc.photoUrl} alt={doc.name} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-semibold text-slate-900">{doc.name}</h3>
                        <p className="text-xs text-teal-800 font-medium mt-0.5">{doc.specialization}</p>
                        <p className="text-xs text-slate-500 mt-1">
                          {doc.experienceYears} yrs experience · {doc.consultationTimings}
                        </p>
                        <p className="text-xs text-slate-500 mt-1">
                          {doc.consultationDays.join(', ')}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  disabled={!doctorId}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#0F4C81] text-white text-sm font-semibold hover:bg-[#0B3A63] transition-colors cursor-pointer disabled:opacity-50"
                >
                  Choose Date &amp; Time
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: Date & Live Slots */}
          {step === 3 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-semibold text-slate-900">Select Appointment Date &amp; Time</h2>
                <p className="text-sm text-slate-600 mt-1">
                  Reserved and confirmed slots are blocked automatically to prevent double booking.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="space-y-3">
                  <label className="block text-sm font-medium text-slate-800" htmlFor="bookingDate">
                    Appointment Date
                  </label>
                  <div className="relative">
                    <Calendar className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="bookingDate"
                      type="date"
                      min={minDate}
                      max={maxDate}
                      value={appointmentDate}
                      onChange={(e) => setAppointmentDate(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-300 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
                    />
                  </div>
                  {selectedDoctor && (
                    <div className="rounded-xl bg-sky-50/60 border border-sky-100 p-4 text-xs text-slate-700 space-y-1">
                      <p className="font-semibold text-slate-900">{selectedDoctor.name}</p>
                      <p>Consults: {selectedDoctor.consultationDays.join(', ')}</p>
                      <p className="tabular-nums">Hours: {selectedDoctor.consultationTimings}</p>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-2 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-slate-800">Available Time Slots</span>
                    <span className="text-xs text-slate-500">
                      {slots.filter((s) => s.available).length} open
                    </span>
                  </div>

                  {slotsLoading ? (
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                      {Array.from({ length: 8 }).map((_, i) => (
                        <div key={i} className="h-11 rounded-xl bg-slate-100 animate-pulse" />
                      ))}
                    </div>
                  ) : slots.length === 0 ? (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-sm text-slate-600">
                      {slotNotice || 'No available consultation slots for this date. Please select another day.'}
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
                      {slots.map((slot) => {
                        const selected = timeSlot === slot.time;
                        return (
                          <button
                            key={slot.time}
                            type="button"
                            disabled={!slot.available}
                            onClick={() => setTimeSlot(slot.time)}
                            className={`h-11 px-3 rounded-xl border text-sm font-medium tabular-nums transition-all flex items-center justify-center gap-1.5 ${
                              !slot.available
                                ? 'bg-slate-100 border-slate-200 text-slate-400 line-through cursor-not-allowed'
                                : selected
                                ? 'bg-teal-700 border-teal-700 text-white shadow-sm cursor-pointer'
                                : 'bg-white border-slate-300 text-slate-800 hover:border-teal-600 hover:bg-teal-50/40 cursor-pointer'
                            }`}
                            title={slot.available ? 'Available' : slot.reason}
                          >
                            <Clock className="w-3.5 h-3.5 opacity-75" />
                            <span>{slot.time}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  disabled={!timeSlot}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#0F4C81] text-white text-sm font-semibold hover:bg-[#0B3A63] transition-colors cursor-pointer disabled:opacity-50"
                >
                  Enter Patient Details
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: Patient Info & Submit */}
          {step === 4 && (
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200/80 pb-5">
                <div>
                  <h2 className="text-2xl font-semibold text-slate-900">Your Contact Details</h2>
                  <p className="text-sm text-slate-600 mt-1">
                    Review your selected slot and submit your appointment request.
                  </p>
                </div>
                <div className="text-xs sm:text-sm bg-sky-50 border border-sky-100 rounded-xl px-4 py-3 text-slate-700 space-y-0.5 tabular-nums">
                  <p className="font-semibold text-slate-900">
                    {selectedService?.name} · {selectedDoctor?.name}
                  </p>
                  <p>
                    {appointmentDate} at {timeSlot} ({selectedService?.durationLabel})
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-medium text-slate-800 mb-1.5" htmlFor="pName">
                    Full Name *
                  </label>
                  <input
                    id="pName"
                    type="text"
                    required
                    value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
                    placeholder="e.g. Rohan Rawat"
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-800 mb-1.5" htmlFor="pPhone">
                    Mobile Number *
                  </label>
                  <input
                    id="pPhone"
                    type="tel"
                    required
                    value={patientPhone}
                    onChange={(e) => setPatientPhone(e.target.value)}
                    placeholder="e.g. +91 94120 12345"
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-slate-800 mb-1.5" htmlFor="pEmail">
                    Email Address *
                  </label>
                  <input
                    id="pEmail"
                    type="email"
                    required
                    value={patientEmail}
                    onChange={(e) => setPatientEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-slate-800 mb-1.5" htmlFor="pProblem">
                    Brief Description of Dental Concern (Optional)
                  </label>
                  <textarea
                    id="pProblem"
                    rows={3}
                    value={problemDescription}
                    onChange={(e) => setProblemDescription(e.target.value)}
                    placeholder="Share any symptoms, tooth sensitivity, or specific goals for your visit..."
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="px-5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-7 py-3 rounded-xl bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <UserCheck className="w-4 h-4" />
                  {submitting ? 'Submitting Request…' : 'Confirm Appointment Request'}
                </button>
              </div>
            </form>
          )}

          {/* STEP 5: Confirmation */}
          {step === 5 && confirmedAppt && (
            <div className="space-y-6 max-w-2xl mx-auto text-center py-4">
              <div className="w-14 h-14 rounded-2xl bg-teal-50 border border-teal-200 text-teal-700 mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div>
                <p className="text-xs font-medium text-teal-800">Appointment Request Submitted</p>
                <h2 className="text-3xl font-semibold text-slate-900 mt-1">
                  Booking ID: <span className="font-mono">{confirmedAppt.bookingCode}</span>
                </h2>
                <p className="text-sm text-slate-600 mt-2">
                  Your time slot is now reserved while our clinic coordinator reviews and confirms your booking.
                </p>
              </div>

              <div className="text-left rounded-2xl border border-slate-200 bg-[#FAF9F6] p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm tabular-nums">
                <div>
                  <span className="text-xs text-slate-500 block">Status</span>
                  <span className="font-semibold text-amber-800">{confirmedAppt.status}</span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Service</span>
                  <span className="font-semibold text-slate-900">{confirmedAppt.serviceName}</span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Dentist</span>
                  <span className="font-semibold text-slate-900">{confirmedAppt.doctorName}</span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Date &amp; Time</span>
                  <span className="font-semibold text-slate-900">
                    {confirmedAppt.appointmentDate} · {confirmedAppt.timeSlot}
                  </span>
                </div>
              </div>

              {/* Honest notification delivery report */}
              <div className="text-left rounded-2xl border border-slate-200 p-5 space-y-2.5">
                <p className="text-xs font-semibold text-slate-800">Notification Delivery Status</p>
                {notifResults.map((nr) => (
                  <div
                    key={nr.channel}
                    className="flex items-center justify-between gap-3 text-xs border-t border-slate-100 pt-2 first:border-t-0 first:pt-0"
                  >
                    <span className="font-medium capitalize text-slate-700">
                      {nr.channel.replace('_', '-')}
                    </span>
                    <span
                      className={
                        nr.deliveryStatus === 'delivered'
                          ? 'text-teal-700 font-semibold'
                          : nr.deliveryStatus === 'not_configured'
                          ? 'text-slate-500'
                          : 'text-rose-700 font-medium'
                      }
                    >
                      {nr.deliveryStatus === 'delivered'
                        ? 'Delivered'
                        : nr.deliveryStatus === 'not_configured'
                        ? 'Gateway Not Configured'
                        : 'Delivery Failed'}{' '}
                      — {nr.detail}
                    </span>
                  </div>
                ))}
              </div>

              {doctorWhatsappUrl && (
                <div className="rounded-2xl border border-teal-200 bg-teal-50/70 p-4 space-y-2.5 text-left">
                  <p className="text-xs font-semibold text-teal-900">
                    Direct Doctor WhatsApp Dispatch
                  </p>
                  {doctorWhatsappDetail && (
                    <p className="text-xs text-slate-600">{doctorWhatsappDetail}</p>
                  )}
                  <a
                    href={doctorWhatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-5 py-2.5 rounded-xl bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800 transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Send Booking to {confirmedAppt.doctorName} on WhatsApp
                    <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                  </a>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('/portal')}
                  className="px-5 py-2.5 rounded-xl bg-[#0F4C81] text-white text-sm font-semibold hover:bg-[#0B3A63] cursor-pointer"
                >
                  Open Patient Portal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmedAppt(null);
                    setTimeSlot('');
                    setDoctorWhatsappUrl('');
                    setDoctorWhatsappDetail('');
                    setStep(1);
                  }}
                  className="px-5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Book Another Appointment
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Check Booking Status Lookup Card */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-lg">
            <h3 className="text-xl font-semibold text-slate-900">Check Existing Booking Status</h3>
            <p className="text-sm text-slate-600 mt-1">
              Enter your unique Appointment ID and email address to view real-time confirmation status.
            </p>
          </div>
          <form onSubmit={handleLookup} className="flex flex-col sm:flex-row gap-3 flex-1 max-w-2xl">
            <input
              type="text"
              value={lookupCode}
              onChange={(e) => setLookupCode(e.target.value)}
              placeholder="Appointment ID (e.g. RCD-2026-...)"
              className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
            />
            <input
              type="email"
              value={lookupEmail}
              onChange={(e) => setLookupEmail(e.target.value)}
              placeholder="Booking Email"
              className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
            />
            <button
              type="submit"
              disabled={lookupLoading}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 whitespace-nowrap cursor-pointer"
            >
              <Search className="w-4 h-4" />
              {lookupLoading ? 'Checking…' : 'Check Status'}
            </button>
          </form>
        </div>

        {lookupError && (
          <p className="mt-4 text-sm text-rose-700">{lookupError}</p>
        )}

        {lookupResult && (
          <div className="mt-5 rounded-2xl border border-slate-200 bg-sky-50/50 p-5 grid grid-cols-1 sm:grid-cols-4 gap-4 text-sm tabular-nums">
            <div>
              <span className="text-xs text-slate-500 block">Booking ID</span>
              <span className="font-mono font-semibold text-slate-900">{lookupResult.bookingCode}</span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Treatment &amp; Dentist</span>
              <span className="font-semibold text-slate-900">{lookupResult.serviceName}</span>
              <span className="block text-xs text-slate-600">{lookupResult.doctorName}</span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Date &amp; Time</span>
              <span className="font-semibold text-slate-900">
                {lookupResult.appointmentDate} · {lookupResult.timeSlot}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Current Status</span>
              <span className="font-semibold text-[#0F4C81]">{lookupResult.status}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
