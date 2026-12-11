import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  LogOut,
  Plus,
  User,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../lib/authContext.tsx';
import type { AppointmentRecord, ClinicSettings, NotificationItem } from '../lib/types.ts';

interface PatientPortalPageProps {
  settings: ClinicSettings | null;
  onOpenBooking: () => void;
}

function statusStyle(status: string): string {
  switch (status) {
    case 'Confirmed':
      return 'text-teal-800 bg-teal-50 border-teal-200';
    case 'Completed':
      return 'text-sky-900 bg-sky-50 border-sky-200';
    case 'Cancelled':
      return 'text-rose-800 bg-rose-50 border-rose-200';
    default:
      return 'text-amber-900 bg-amber-50 border-amber-200';
  }
}

export const PatientPortalPage: React.FC<PatientPortalPageProps> = ({
  settings,
  onOpenBooking,
}) => {
  const { user, patient, loading, setLocalSession, loginWithGoogle, logout, refreshProfile, apiFetch } =
    useAuth();

  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [portalTab, setPortalTab] = useState<'upcoming' | 'past' | 'profile' | 'notifications'>(
    'upcoming'
  );
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [actionMsg, setActionMsg] = useState('');
  const [actionErr, setActionErr] = useState('');

  // Profile form state
  const [profName, setProfName] = useState('');
  const [profPhone, setProfPhone] = useState('');
  const [profDob, setProfDob] = useState('');
  const [profGender, setProfGender] = useState('');
  const [profAddress, setProfAddress] = useState('');
  const [profEmergency, setProfEmergency] = useState('');
  const [profNotes, setProfNotes] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const loadPortalData = useCallback(async (silent = false) => {
    if (!user) return;
    if (!silent) setDataLoading(true);
    try {
      const [apptRes, notifRes] = await Promise.all([
        apiFetch<{ appointments: AppointmentRecord[] }>('/api/patient/appointments'),
        apiFetch<{ notifications: NotificationItem[] }>('/api/patient/notifications'),
      ]);
      setAppointments(apptRes.appointments || []);
      setNotifications(notifRes.notifications || []);
    } catch (err: unknown) {
      if (!silent) {
        setActionErr(err instanceof Error ? err.message : 'Unable to load portal data.');
      }
    } finally {
      if (!silent) setDataLoading(false);
    }
  }, [apiFetch, user]);

  useEffect(() => {
    if (user) {
      void loadPortalData(false);
      setProfName(patient?.fullName || user.fullName || '');
      setProfPhone(patient?.phone || user.phone || '');
      setProfDob(patient?.dateOfBirth || '');
      setProfGender(patient?.gender || '');
      setProfAddress(patient?.address || '');
      setProfEmergency(patient?.emergencyContact || '');
      setProfNotes(patient?.medicalNotes || '');

      const onRefresh = () => {
        if (document.visibilityState === 'visible') {
          void loadPortalData(true);
        }
      };
      const interval = window.setInterval(onRefresh, 12000);
      window.addEventListener('focus', onRefresh);
      return () => {
        window.clearInterval(interval);
        window.removeEventListener('focus', onRefresh);
      };
    }
  }, [user, patient, loadPortalData]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSubmitting(true);
    try {
      const endpoint = authTab === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload =
        authTab === 'login'
          ? { email, password }
          : { fullName, phone, email, password };
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Authentication failed.');
      setLocalSession(data.token, data.user);
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setAuthError('');
    try {
      await loginWithGoogle();
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in failed.');
    }
  };

  const handleCancelAppointment = async (apptId: number) => {
    setActionErr('');
    setActionMsg('');
    try {
      await apiFetch(`/api/patient/appointments/${apptId}/cancel`, {
        method: 'PATCH',
        body: JSON.stringify({ reason: 'Cancelled by patient in portal' }),
      });
      setActionMsg('Appointment cancelled and time slot released.');
      await loadPortalData();
    } catch (err: unknown) {
      setActionErr(err instanceof Error ? err.message : 'Unable to cancel appointment.');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionErr('');
    setActionMsg('');
    setSavingProfile(true);
    try {
      await apiFetch('/api/patient/profile', {
        method: 'PUT',
        body: JSON.stringify({
          fullName: profName,
          phone: profPhone,
          dateOfBirth: profDob,
          gender: profGender,
          address: profAddress,
          emergencyContact: profEmergency,
          medicalNotes: profNotes,
        }),
      });
      await refreshProfile();
      setActionMsg('Your patient profile has been updated.');
    } catch (err: unknown) {
      setActionErr(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const markNotifRead = async (id: number) => {
    try {
      await apiFetch(`/api/patient/notifications/${id}/read`, { method: 'PATCH' });
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    } catch {
      // ignore
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-24 text-center text-sm text-slate-500">
        Loading patient portal…
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-8 space-y-6">
          <div className="text-center space-y-1.5">
            <p className="text-xs font-semibold text-teal-800">Private Patient Access</p>
            <h1 className="font-display text-3xl font-semibold text-slate-900">Patient Portal</h1>
            <p className="text-sm text-slate-600">
              View upcoming visits, manage cancellations, and review clinic alerts securely.
            </p>
          </div>

          <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setAuthTab('login');
                setAuthError('');
              }}
              className={`py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                authTab === 'login' ? 'bg-white text-slate-950 font-semibold shadow-xs' : 'text-slate-600'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthTab('register');
                setAuthError('');
              }}
              className={`py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                authTab === 'register' ? 'bg-white text-slate-950 font-semibold shadow-xs' : 'text-slate-600'
              }`}
            >
              Register
            </button>
          </div>

          {authError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800">
              {authError}
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {authTab === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1" htmlFor="regName">
                    Full Name *
                  </label>
                  <input
                    id="regName"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1" htmlFor="regPhone">
                    Phone Number *
                  </label>
                  <input
                    id="regPhone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1" htmlFor="authEmail">
                Email Address *
              </label>
              <input
                id="authEmail"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1" htmlFor="authPass">
                Password *
              </label>
              <input
                id="authPass"
                type="password"
                required
                minLength={authTab === 'register' ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={authTab === 'register' ? 'Minimum 8 characters' : 'Enter your password'}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
              />
            </div>

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full py-3 rounded-xl bg-[#0F4C81] text-white text-sm font-semibold hover:bg-[#0B3A63] transition-colors cursor-pointer disabled:opacity-50"
            >
              {authSubmitting
                ? 'Please wait…'
                : authTab === 'login'
                ? 'Sign In to Patient Portal'
                : 'Create Patient Account'}
            </button>
          </form>

          <div className="relative flex py-1 items-center">
            <div className="flex-grow border-t border-slate-200" />
            <span className="flex-shrink mx-3 text-xs text-slate-400">or</span>
            <div className="flex-grow border-t border-slate-200" />
          </div>

          <button
            type="button"
            onClick={handleGoogleLogin}
            className="w-full py-2.5 px-4 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
          >
            Continue with Google
          </button>
        </div>
      </div>
    );
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  const upcomingAppts = appointments.filter(
    (a) => (a.status === 'Pending' || a.status === 'Confirmed') && a.appointmentDate >= todayStr
  );
  const pastAppts = appointments.filter(
    (a) => a.status === 'Completed' || a.status === 'Cancelled' || a.appointmentDate < todayStr
  );
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
      {/* Header Bar */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-teal-800">Patient Portal</p>
          <h1 className="font-display text-3xl font-semibold text-slate-900 mt-1">
            Welcome, {user.fullName}
          </h1>
          <p className="text-xs text-slate-500 mt-1">{user.email}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onOpenBooking}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F4C81] text-white text-sm font-semibold hover:bg-[#0B3A63] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            New Appointment
          </button>
          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-xl w-fit">
        {[
          { key: 'upcoming', label: `Upcoming (${upcomingAppts.length})` },
          { key: 'past', label: `Past & Cancelled (${pastAppts.length})` },
          { key: 'profile', label: 'My Profile' },
          { key: 'notifications', label: `Notifications (${unreadCount} unread)` },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setPortalTab(t.key as typeof portalTab)}
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
              portalTab === t.key
                ? 'bg-white text-slate-950 font-semibold shadow-xs'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {actionMsg && (
        <div className="rounded-xl bg-teal-50 border border-teal-200 px-4 py-3 text-sm text-teal-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-teal-700" />
          <span>{actionMsg}</span>
        </div>
      )}
      {actionErr && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800">
          {actionErr}
        </div>
      )}

      {/* Upcoming & Past Appointments */}
      {(portalTab === 'upcoming' || portalTab === 'past') && (
        <div className="space-y-4">
          {dataLoading ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-sm text-slate-500">
              Loading your appointments…
            </div>
          ) : (portalTab === 'upcoming' ? upcomingAppts : pastAppts).length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
              <p className="font-semibold text-slate-900">
                {portalTab === 'upcoming' ? 'No upcoming appointments' : 'No past appointments yet'}
              </p>
              <p className="text-sm text-slate-600">
                {portalTab === 'upcoming'
                  ? 'Book your next dental check-up or specialist consultation online.'
                  : 'Completed and cancelled appointments will appear here.'}
              </p>
            </div>
          ) : (
            (portalTab === 'upcoming' ? upcomingAppts : pastAppts).map((appt) => (
              <div
                key={appt.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-6 flex flex-col md:flex-row md:items-center justify-between gap-5"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <span className="font-mono font-semibold text-slate-700">
                      {appt.bookingCode}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-md border font-semibold ${statusStyle(appt.status)}`}>
                      {appt.status}
                    </span>
                  </div>
                  <h3 className="font-display text-xl font-semibold text-slate-900">
                    {appt.serviceName}
                  </h3>
                  <p className="text-sm text-slate-600">
                    {appt.doctorName} · {appt.doctorSpecialization}
                  </p>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 pt-1 tabular-nums">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-teal-700" />
                      {appt.appointmentDate}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-teal-700" />
                      {appt.timeSlot} ({appt.durationLabel})
                    </span>
                  </div>
                  {appt.problemDescription && (
                    <p className="text-xs text-slate-500 pt-1">Note: {appt.problemDescription}</p>
                  )}
                </div>

                {portalTab === 'upcoming' &&
                  (appt.status === 'Pending' || appt.status === 'Confirmed') && (
                    <div className="flex flex-col items-start md:items-end gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleCancelAppointment(appt.id)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-800 text-xs font-semibold hover:bg-rose-100 cursor-pointer"
                      >
                        <XCircle className="w-4 h-4" />
                        Cancel Appointment
                      </button>
                      <span className="text-[11px] text-slate-500">
                        Policy: ≥ {settings?.slotSettings?.cancellationNoticeHours ?? 12}h notice
                      </span>
                    </div>
                  )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Profile Tab */}
      {portalTab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-white rounded-3xl border border-slate-200/80 p-7 sm:p-9 space-y-5"
        >
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
            <User className="w-5 h-5 text-[#0F4C81]" />
            <h2 className="font-display text-2xl font-semibold text-slate-900">
              Patient Health &amp; Contact Profile
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={profName}
                onChange={(e) => setProfName(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Phone Number *</label>
              <input
                type="tel"
                required
                value={profPhone}
                onChange={(e) => setProfPhone(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Date of Birth</label>
              <input
                type="date"
                value={profDob}
                onChange={(e) => setProfDob(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Gender</label>
              <select
                value={profGender}
                onChange={(e) => setProfGender(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="">Prefer not to say</option>
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Address</label>
              <input
                type="text"
                value={profAddress}
                onChange={(e) => setProfAddress(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Emergency Contact</label>
              <input
                type="text"
                value={profEmergency}
                onChange={(e) => setProfEmergency(e.target.value)}
                placeholder="Name and phone number"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Allergies &amp; Medical Notes
              </label>
              <textarea
                rows={3}
                value={profNotes}
                onChange={(e) => setProfNotes(e.target.value)}
                placeholder="Medication allergies, blood thinners, or comfort preferences..."
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="px-6 py-3 rounded-xl bg-[#0F4C81] text-white text-sm font-semibold hover:bg-[#0B3A63] cursor-pointer disabled:opacity-50"
          >
            {savingProfile ? 'Saving…' : 'Save Profile Changes'}
          </button>
        </form>
      )}

      {/* Notifications Tab */}
      {portalTab === 'notifications' && (
        <div className="space-y-3">
          {notifications.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-600">
              No appointment notifications yet.
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`rounded-2xl border p-5 flex items-start justify-between gap-4 ${
                  n.isRead ? 'bg-white border-slate-200/80' : 'bg-sky-50/70 border-sky-200'
                }`}
              >
                <div className="flex items-start gap-3">
                  <Bell className="w-4 h-4 text-[#0F4C81] shrink-0 mt-1" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{n.title}</p>
                    <p className="text-xs sm:text-sm text-slate-600 mt-1">{n.message}</p>
                    <p className="text-[11px] text-slate-400 mt-1.5 tabular-nums">
                      {new Date(n.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => void markNotifRead(n.id)}
                    className="text-xs font-semibold text-[#0F4C81] hover:underline whitespace-nowrap cursor-pointer"
                  >
                    Mark Read
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
