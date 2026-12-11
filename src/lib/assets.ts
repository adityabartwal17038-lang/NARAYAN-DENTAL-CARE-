import React, { useEffect, useState } from 'react';
import heroDentalLounge from '../assets/images/hero_dental_lounge_1796722633182.jpg';
import smilePortraitNatural from '../assets/images/smile_portrait_natural_1796722633770.jpg';
import dentalTechScanner from '../assets/images/dental_tech_scanner_1796722634235.jpg';
import smileMakeoverNew from '../assets/images/smile_makeover_new_1796996559133.jpg';
import smileMakeoverRadiant from '../assets/images/smile_makeover_radiant_1796996559952.jpg';
import drNarayanPortrait from '../assets/images/dr_narayan_portrait_1796996959107.jpg';
import dentalImplantCare from '../assets/images/dental_implant_care_1796996959203.jpg';
import rootCanalCare from '../assets/images/root_canal_care_1796996960135.jpg';
import teethCleaningCare from '../assets/images/teeth_cleaning_care_1796996958833.jpg';
import clearAlignerCare from '../assets/images/clear_aligner_care_1796996960239.jpg';
import teethWhiteningCare from '../assets/images/teeth_whitening_care_1796996960261.jpg';

const ASSET_MAP: Record<string, string> = {
  '/src/assets/images/hero_dental_lounge_1796722633182.jpg': heroDentalLounge,
  '/src/assets/images/smile_portrait_natural_1796722633770.jpg': smilePortraitNatural,
  '/src/assets/images/dental_tech_scanner_1796722634235.jpg': dentalTechScanner,
  '/src/assets/images/smile_makeover_new_1796996559133.jpg': smileMakeoverNew,
  '/src/assets/images/smile_makeover_radiant_1796996559952.jpg': smileMakeoverRadiant,
  '/src/assets/images/dr_narayan_portrait_1796996959107.jpg': drNarayanPortrait,
  '/src/assets/images/dental_implant_care_1796996959203.jpg': dentalImplantCare,
  '/src/assets/images/root_canal_care_1796996960135.jpg': rootCanalCare,
  '/src/assets/images/teeth_cleaning_care_1796996958833.jpg': teethCleaningCare,
  '/src/assets/images/clear_aligner_care_1796996960239.jpg': clearAlignerCare,
  '/src/assets/images/teeth_whitening_care_1796996960261.jpg': teethWhiteningCare,
  // Legacy fallback mappings for any cached records
  '/src/assets/images/doctor_male_implant_1796722636156.jpg': drNarayanPortrait,
  '/src/assets/images/doctor_female_ortho_1796722634611.jpg': clearAlignerCare,
  '/src/assets/images/doctor_female_lead_1796722633997.jpg': dentalImplantCare,
};

export function resolveAssetUrl(url: string | undefined | null): string {
  if (!url) return heroDentalLounge;
  if (ASSET_MAP[url]) return ASSET_MAP[url];
  return url;
}

export const CLINIC_IMAGES = {
  heroLounge: heroDentalLounge,
  smilePortrait: smilePortraitNatural,
  doctorLead: drNarayanPortrait,
  doctorImplant: drNarayanPortrait,
  doctorOrtho: clearAlignerCare,
  techScanner: dentalTechScanner,
  operatorySuite: '/assets/clinic/operatory_suite.png',
};

interface ResilientImageProps {
  src: string | undefined | null;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export const ResilientImage: React.FC<ResilientImageProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackLabel,
}) => {
  const [failed, setFailed] = useState(false);
  const resolved = resolveAssetUrl(src);

  useEffect(() => {
    setFailed(false);
  }, [resolved]);

  if (failed || !resolved) {
    return React.createElement(
      'div',
      {
        className: `flex flex-col items-center justify-center bg-gradient-to-br from-sky-50 via-[#FAF9F6] to-teal-50 text-slate-600 p-6 text-center ${className}`,
        role: 'img',
        'aria-label': alt,
      },
      React.createElement(
        'svg',
        {
          className: 'w-8 h-8 text-teal-700/70 mb-2',
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: '1.5',
        },
        React.createElement('path', {
          d: 'M7 3c-2.2 0-4 1.8-4 4.2 0 2.5 1.3 5 2 7.5.6 2 1 4.3 2 5.3.7.7 1.4.2 1.8-.9.4-1.2 1-3.6 3.2-3.6s2.8 2.4 3.2 3.6c.4 1.1 1.1 1.6 1.8.9 1-1 1.4-3.3 2-5.3.7-2.5 2-5 2-7.5C21 4.8 19.2 3 17 3c-2.1 0-3.4 1.1-5 1.1S9.1 3 7 3z',
        })
      ),
      React.createElement(
        'span',
        { className: 'text-xs font-medium text-slate-700 line-clamp-2' },
        fallbackLabel || alt
      )
    );
  }

  return React.createElement('img', {
    src: resolved,
    alt,
    referrerPolicy: 'no-referrer',
    onError: () => setFailed(true),
    className,
  });
};
