import React, { useMemo, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { Reveal } from '../components/Reveal.tsx';
import { ResilientImage } from '../lib/assets.ts';
import type { DentalService } from '../lib/types.ts';

interface ServicesPageProps {
  services: DentalService[];
  onNavigate: (path: string) => void;
  onOpenBooking: (preselect?: { serviceId?: number }) => void;
}

export const ServicesPage: React.FC<ServicesPageProps> = ({
  services,
  onNavigate,
  onOpenBooking,
}) => {
  const [category, setCategory] = useState<string>('All');
  const [query, setQuery] = useState<string>('');

  const categories = useMemo(() => {
    const unique = Array.from(new Set(services.map((s) => s.category)));
    return ['All', ...unique];
  }, [services]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return services.filter((s) => {
      if (category !== 'All' && s.category !== category) return false;
      if (q && !`${s.name} ${s.shortDescription} ${s.category}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [services, category, query]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-10">
      <div className="max-w-3xl space-y-3">
        <p className="text-xs font-semibold text-teal-800">Comprehensive Care Directory</p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-slate-900">
          Dental Services &amp; Treatments
        </h1>
        <p className="text-base text-slate-600 leading-relaxed">
          Explore our complete clinical spectrum—from routine preventive cleanings to 3D-guided dental implants, clear aligners, and porcelain restorations. Select any service to review its procedure, duration, and FAQs.
        </p>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                category === cat
                  ? 'bg-white text-slate-950 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search treatments…"
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-2">
          <p className="font-semibold text-slate-900">No matching services found</p>
          <p className="text-sm text-slate-600">Try clearing your search filter to view all dental services.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((svc, idx) => (
            <Reveal key={svc.id} delayMs={(idx % 6) * 60} className="flex">
              <article className="group cinema-card bg-white rounded-2xl border border-slate-200/80 overflow-hidden flex flex-col justify-between shadow-xs hover:shadow-lg hover:border-teal-200 w-full">
                <div>
                  <div className="aspect-[4/3] bg-sky-50 overflow-hidden">
                    <ResilientImage
                      src={svc.imageUrl}
                      alt={svc.name}
                      className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500 ease-out"
                    />
                  </div>
                  <div className="p-6 space-y-2">
                    <p className="text-xs text-slate-500 tabular-nums">
                      {svc.category} · {svc.durationLabel}
                    </p>
                    <h2 className="font-display text-xl font-semibold text-slate-900">
                      {svc.name}
                    </h2>
                    <p className="text-sm text-slate-600 leading-relaxed">{svc.shortDescription}</p>
                  </div>
                </div>

                <div className="px-6 pb-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-[#0F4C81] tabular-nums">
                    From ₹{svc.price.toLocaleString('en-IN')}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onNavigate(`/services/${svc.slug}`)}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:border-slate-400 cursor-pointer"
                    >
                      View Details
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenBooking({ serviceId: svc.id })}
                      className="px-3.5 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-semibold hover:bg-[#0B3A63] cursor-pointer"
                    >
                      Book
                    </button>
                  </div>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
};
