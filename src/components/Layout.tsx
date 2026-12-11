import React, { useState } from 'react';
import { Menu, Phone, X } from 'lucide-react';
import type { ClinicSettings } from '../lib/types.ts';
import { resolveAssetUrl } from '../lib/assets.ts';

interface LayoutProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  onOpenBooking: (preselect?: { serviceId?: number; doctorId?: number }) => void;
  settings: ClinicSettings | null;
  children: React.ReactNode;
}

const NAV_LINKS = [
  { label: 'Home', path: '/' },
  { label: 'About Us', path: '/about' },
  { label: 'Services', path: '/services' },
  { label: 'Doctors', path: '/doctors' },
  { label: 'Gallery', path: '/gallery' },
  { label: 'Contact', path: '/contact' },
  { label: 'Patient Portal', path: '/portal' },
];

export const Layout: React.FC<LayoutProps> = ({
  currentPath,
  onNavigate,
  onOpenBooking,
  settings,
  children,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const clinicName = settings?.clinicName || 'Narayan Dental Care';

  const handleLink = (path: string) => {
    setMobileOpen(false);
    onNavigate(path);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between gap-6">
          {/* Zone 1: Clean single-element Brand mark */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              handleLink('/');
            }}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 rounded-md"
          >
            {settings?.logoUrl ? (
              <img
                src={resolveAssetUrl(settings.logoUrl)}
                alt={clinicName}
                referrerPolicy="no-referrer"
                className="h-8 w-8 rounded-md object-cover"
              />
            ) : (
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#0F4C81] to-teal-600 text-white">
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M7 3c-2.2 0-4 1.8-4 4.2 0 2.5 1.3 5 2 7.5.6 2 1 4.3 2 5.3.7.7 1.4.2 1.8-.9.4-1.2 1-3.6 3.2-3.6s2.8 2.4 3.2 3.6c.4 1.1 1.1 1.6 1.8.9 1-1 1.4-3.3 2-5.3.7-2.5 2-5 2-7.5C21 4.8 19.2 3 17 3c-2.1 0-3.4 1.1-5 1.1S9.1 3 7 3z" />
                </svg>
              </span>
            )}
            <span className="font-display text-lg font-semibold tracking-tight text-slate-900">
              {clinicName}
            </span>
          </a>

          {/* Zone 2: Clean single-line typography navigation */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600" aria-label="Main navigation">
            {NAV_LINKS.map((link) => {
              const active =
                link.path === '/'
                  ? currentPath === '/'
                  : currentPath === link.path || currentPath.startsWith(`${link.path}/`);
              return (
                <a
                  key={link.path}
                  href={link.path}
                  onClick={(e) => {
                    e.preventDefault();
                    handleLink(link.path);
                  }}
                  className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                    active
                      ? 'border-teal-700 text-slate-950 font-semibold'
                      : 'border-transparent hover:text-slate-950 hover:border-slate-300'
                  }`}
                >
                  {link.label}
                </a>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action + mobile drawer trigger */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onOpenBooking()}
              className="hidden sm:inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#0F4C81] text-white text-sm font-semibold hover:bg-[#0B3A63] transition-colors whitespace-nowrap shrink-0 shadow-sm cursor-pointer"
            >
              Book Appointment
            </button>
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-xl border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 cursor-pointer"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2 shadow-lg">
            {NAV_LINKS.map((link) => {
              const active = currentPath === link.path;
              return (
                <a
                  key={link.path}
                  href={link.path}
                  onClick={(e) => {
                    e.preventDefault();
                    handleLink(link.path);
                  }}
                  className={`block px-3 py-2.5 rounded-lg text-sm font-medium ${
                    active ? 'bg-sky-50 text-[#0F4C81] font-semibold' : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {link.label}
                </a>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenBooking();
              }}
              className="w-full mt-2 px-4 py-3 rounded-xl bg-[#0F4C81] text-white text-sm font-semibold hover:bg-[#0B3A63]"
            >
              Book Appointment
            </button>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="bg-slate-950 text-slate-300 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          <div className="space-y-4">
            <h3 className="font-display text-xl font-semibold text-white">{clinicName}</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              {settings?.tagline || 'Advanced Oro-Dental, Implant & Family Care · Srinagar Garhwal'}
            </p>
            <p className="text-xs text-slate-400 leading-relaxed">
              {settings?.address || 'Srikot, Srinagar, Garhwal, Uttarakhand 246174, India'}
            </p>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-white mb-4">Navigation</h4>
            <ul className="space-y-2.5 text-sm">
              {NAV_LINKS.map((l) => (
                <li key={l.path}>
                  <a
                    href={l.path}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(l.path);
                    }}
                    className="text-slate-400 hover:text-teal-300 transition-colors"
                  >
                    {l.label}
                  </a>
                </li>
              ))}
              <li>
                <a
                  href="/book"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/book');
                  }}
                  className="text-slate-400 hover:text-teal-300 transition-colors"
                >
                  Book Appointment
                </a>
              </li>
              <li>
                <a
                  href="/admin"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/admin');
                  }}
                  className="text-slate-400 hover:text-teal-300 transition-colors"
                >
                  Admin Portal
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-white mb-4">Clinic Hours</h4>
            <ul className="space-y-2 text-sm text-slate-400 tabular-nums">
              {(settings?.workingHours || []).map((wh) => (
                <li key={wh.day} className="flex justify-between gap-4">
                  <span>{wh.day}</span>
                  <span className="text-slate-200">{wh.hours}</span>
                </li>
              ))}
            </ul>
            <div className="mt-5 pt-4 border-t border-slate-800 space-y-1.5 text-sm">
              <p className="flex items-center gap-2 text-slate-200">
                <Phone className="w-4 h-4 text-teal-400" />
                <span>{settings?.phone || '+91 1346 252 400'}</span>
              </p>
              <p className="text-xs text-slate-400">
                Emergency Dental Line: <span className="text-slate-200">{settings?.emergencyPhone || '+91 94120 52499'}</span>
              </p>
            </div>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-white mb-4">Connect</h4>
            <div className="flex flex-wrap gap-3 text-sm">
              {settings?.socialLinks?.instagram && (
                <a
                  href={settings.socialLinks.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg border border-slate-800 hover:border-teal-500 text-slate-300 hover:text-white transition-colors"
                >
                  Instagram
                </a>
              )}
              {settings?.socialLinks?.facebook && (
                <a
                  href={settings.socialLinks.facebook}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg border border-slate-800 hover:border-teal-500 text-slate-300 hover:text-white transition-colors"
                >
                  Facebook
                </a>
              )}
              {settings?.socialLinks?.linkedin && (
                <a
                  href={settings.socialLinks.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg border border-slate-800 hover:border-teal-500 text-slate-300 hover:text-white transition-colors"
                >
                  LinkedIn
                </a>
              )}
              {settings?.socialLinks?.youtube && (
                <a
                  href={settings.socialLinks.youtube}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg border border-slate-800 hover:border-teal-500 text-slate-300 hover:text-white transition-colors"
                >
                  YouTube
                </a>
              )}
            </div>
            <p className="mt-6 text-xs text-slate-500 leading-relaxed">
              Clinical treatments follow individual diagnostic evaluation. Results vary based on oral health, anatomy, and adherence to care instructions.
            </p>
          </div>
        </div>

        <div className="border-t border-slate-800/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
            <span>© {new Date().getFullYear()} {clinicName}. All rights reserved.</span>
            <div className="flex items-center gap-5">
              <a
                href="/privacy"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/privacy');
                }}
                className="hover:text-teal-300 transition-colors"
              >
                Privacy Policy
              </a>
              <a
                href="/terms"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/terms');
                }}
                className="hover:text-teal-300 transition-colors"
              >
                Terms of Care
              </a>
              <span>{settings?.email || 'care@narayandentalcare.in'}</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
