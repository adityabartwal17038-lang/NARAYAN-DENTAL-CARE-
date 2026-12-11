import React, { useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
} from '@vis.gl/react-google-maps';
import { MapPin, Navigation } from 'lucide-react';

interface ClinicMapProps {
  clinicName: string;
  address: string;
  latitude: string;
  longitude: string;
  phone: string;
}

const ClinicMarker: React.FC<{
  position: { lat: number; lng: number };
  clinicName: string;
  address: string;
  phone: string;
}> = ({ position, clinicName, address, phone }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [open, setOpen] = useState(true);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={position}
        title={clinicName}
        onClick={() => setOpen((prev) => !prev)}
      >
        <Pin background="#0E7490" borderColor="#0F4C81" glyphColor="#FFFFFF" scale={1.15} />
      </AdvancedMarker>
      {open && marker && (
        <InfoWindow anchor={marker} maxWidth={260} onCloseClick={() => setOpen(false)}>
          <div className="p-1 text-slate-900">
            <p className="font-semibold text-sm text-slate-900">{clinicName}</p>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">{address}</p>
            <p className="text-xs text-teal-800 font-medium mt-1.5">{phone}</p>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

export const ClinicMap: React.FC<ClinicMapProps> = ({
  clinicName,
  address,
  latitude,
  longitude,
  phone,
}) => {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  const lat = Number.parseFloat(latitude) || 30.2094;
  const lng = Number.parseFloat(longitude) || 78.8034;
  const center = { lat, lng };
  const directionsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${clinicName} ${address}`
  )}`;

  if (!apiKey) {
    return (
      <div className="w-full h-[380px] md:h-[440px] rounded-2xl border border-slate-200 bg-sky-50/70 flex flex-col items-center justify-center p-8 text-center">
        <MapPin className="w-8 h-8 text-teal-700 mb-3" />
        <h3 className="text-lg font-semibold text-slate-900">{clinicName}</h3>
        <p className="text-sm text-slate-600 max-w-md mt-1">{address}</p>
        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 transition-colors"
        >
          <Navigation className="w-4 h-4" />
          Open in Google Maps
        </a>
      </div>
    );
  }

  return (
    <div className="w-full h-[380px] md:h-[440px] rounded-2xl overflow-hidden border border-slate-200 shadow-sm bg-sky-50">
      <APIProvider apiKey={apiKey} libraries={['marker']} language="en" region="IN">
        <GoogleMap
          mapId="DEMO_MAP_ID"
          defaultCenter={center}
          defaultZoom={15}
          gestureHandling="cooperative"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          style={{ width: '100%', height: '100%' }}
        >
          <ClinicMarker position={center} clinicName={clinicName} address={address} phone={phone} />
        </GoogleMap>
      </APIProvider>
    </div>
  );
};
