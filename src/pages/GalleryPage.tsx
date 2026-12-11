import React, { useMemo, useState } from 'react';
import { Reveal } from '../components/Reveal.tsx';
import { ResilientImage } from '../lib/assets.ts';
import type { GalleryItem } from '../lib/types.ts';

interface GalleryPageProps {
  gallery: GalleryItem[];
  onOpenBooking: () => void;
}

export const GalleryPage: React.FC<GalleryPageProps> = ({ gallery, onOpenBooking }) => {
  const [filter, setFilter] = useState<string>('All');
  const categories = ['All', 'Before & After', 'Clinic Facility', 'Equipment'];

  const items = useMemo(() => {
    if (filter === 'All') return gallery;
    return gallery.filter((g) => g.category === filter);
  }, [gallery, filter]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="max-w-2xl space-y-3">
          <p className="text-xs font-semibold text-teal-800">Clinic &amp; Smile Portfolio</p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-slate-900">
            Gallery &amp; Facilities
          </h1>
          <p className="text-base text-slate-600 leading-relaxed">
            Explore our treatment suites, digital diagnostic equipment, and illustrative clinical transformation cases. Individual dental outcomes vary by patient anatomy.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-xl self-start">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                filter === cat
                  ? 'bg-white text-slate-950 font-semibold shadow-xs'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {items.map((item, idx) => (
          <Reveal key={item.id} delayMs={(idx % 6) * 65} className="flex">
            <article className="group cinema-card bg-white rounded-2xl border border-slate-200/80 overflow-hidden flex flex-col justify-between shadow-xs hover:shadow-lg w-full">
              <div>
                <div className="aspect-[4/3] bg-sky-50 overflow-hidden">
                  <ResilientImage
                    src={item.imageUrl}
                    alt={item.title}
                    className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500 ease-out"
                  />
                </div>
                <div className="p-6 space-y-2.5">
                  <p className="text-xs text-teal-800 font-medium">
                    {item.category}
                    {item.isDemo ? ' · Sample Showcase' : ''}
                  </p>
                  <h2 className="font-display text-xl font-semibold text-slate-900">{item.title}</h2>
                  <p className="text-sm text-slate-600 leading-relaxed">{item.description}</p>
                  {item.beforeSummary && (
                    <p className="text-xs text-slate-600 pt-1">
                      <strong className="text-slate-800">Before:</strong> {item.beforeSummary}
                    </p>
                  )}
                  {item.afterSummary && (
                    <p className="text-xs text-slate-600">
                      <strong className="text-teal-800">After:</strong> {item.afterSummary}
                    </p>
                  )}
                </div>
              </div>
              {item.treatmentDuration && (
                <div className="px-6 py-3 border-t border-slate-100 text-xs text-slate-500 tabular-nums">
                  Timeline: {item.treatmentDuration}
                </div>
              )}
            </article>
          </Reveal>
        ))}
      </div>

      <div className="bg-sky-50/70 border border-sky-100 rounded-3xl p-8 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-2xl font-semibold text-slate-900">
            Schedule a private clinical tour or consultation
          </h3>
          <p className="text-sm text-slate-600 mt-1">
            Review digital smile simulation options directly with our specialist team.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenBooking}
          className="px-6 py-3 rounded-xl bg-[#0F4C81] text-white text-sm font-semibold hover:bg-[#0B3A63] whitespace-nowrap cursor-pointer"
        >
          Book Appointment
        </button>
      </div>
    </div>
  );
};
