import React from 'react';
import { Calendar, Clock, GraduationCap } from 'lucide-react';
import { Reveal } from '../components/Reveal.tsx';
import { ResilientImage } from '../lib/assets.ts';
import type { Doctor } from '../lib/types.ts';

interface DoctorsPageProps {
  doctors: Doctor[];
  onOpenBooking: (preselect?: { doctorId?: number }) => void;
}

export const DoctorsPage: React.FC<DoctorsPageProps> = ({ doctors, onOpenBooking }) => {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-12">
      <div className="max-w-3xl space-y-3">
        <p className="text-xs font-semibold text-teal-800">Specialist Clinicians</p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-slate-900">
          Our Dental Doctors
        </h1>
        <p className="text-base text-slate-600 leading-relaxed">
          Every treatment at Narayan Dental Care in Srinagar Garhwal is led with conservative, patient-centered precision across oral surgery, prosthodontics, orthodontics, and endodontics.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {doctors.map((doc, idx) => (
          <Reveal key={doc.id} delayMs={idx * 75} className="flex">
            <article className="group cinema-card bg-white rounded-3xl border border-slate-200/80 overflow-hidden grid grid-cols-1 sm:grid-cols-12 items-stretch shadow-xs hover:shadow-lg w-full">
              <div className="sm:col-span-5 bg-sky-50 min-h-[260px] overflow-hidden">
                <ResilientImage
                  src={doc.photoUrl}
                  alt={doc.name}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500 ease-out"
                />
              </div>
              <div className="sm:col-span-7 p-6 sm:p-7 flex flex-col justify-between space-y-5">
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-teal-800">{doc.specialization}</p>
                  <h2 className="font-display text-2xl font-semibold text-slate-900">{doc.name}</h2>
                  <p className="text-xs text-slate-600 flex items-center gap-1.5">
                    <GraduationCap className="w-4 h-4 text-[#0F4C81] shrink-0" />
                    <span>{doc.qualification}</span>
                  </p>
                  <p className="text-xs font-medium text-slate-700 tabular-nums">
                    {doc.experienceYears} years of clinical experience
                  </p>
                  <p className="text-sm text-slate-600 leading-relaxed pt-1">{doc.bio}</p>
                </div>

                <div className="space-y-4 pt-4 border-t border-slate-100">
                  <div className="grid grid-cols-1 gap-1.5 text-xs text-slate-600">
                    <p className="flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                      <span>Days: {doc.consultationDays.join(', ')}</span>
                    </p>
                    <p className="flex items-center gap-2 tabular-nums">
                      <Clock className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                      <span>Timings: {doc.consultationTimings}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenBooking({ doctorId: doc.id })}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#0F4C81] text-white text-sm font-semibold hover:bg-[#0B3A63] transition-colors cursor-pointer"
                  >
                    Book Appointment with {doc.name.split(' ').slice(-1)[0]}
                  </button>
                </div>
              </div>
            </article>
          </Reveal>
        ))}
      </div>
    </div>
  );
};
