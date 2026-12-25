import React from 'react';
import { DEFAULT_SCHOOL_LOGO, type SchoolProfile } from '../types/ssms';

export function OfficialLetterhead({
  profile,
  documentTitle,
  documentNumber,
}: {
  profile: SchoolProfile;
  documentTitle?: string;
  documentNumber?: string;
}) {
  return (
    <div className="mb-6 text-[#0F2140]">
      <div className="flex items-center gap-4 pb-3 border-b-[3px] border-[#0F2140]">
        <img
          src={profile.logoUrl || DEFAULT_SCHOOL_LOGO}
          alt={`Logo ${profile.name}`}
          referrerPolicy="no-referrer"
          className="w-16 h-16 object-contain shrink-0 rounded"
        />
        <div className="flex-1 text-center pr-4">
          <p className="text-[11px] font-semibold tracking-wide text-slate-600">
            PEMERINTAH {profile.province.toUpperCase()} — DINAS PENDIDIKAN
          </p>
          <h2 className="text-lg font-bold text-[#0F2140] leading-tight mt-0.5">
            {profile.name.toUpperCase()}
          </h2>
          <p className="text-xs text-slate-700 mt-1">
            {profile.address}, {profile.village}, Kec. {profile.district}, {profile.regency}, {profile.province} {profile.postalCode}
          </p>
          <p className="text-[11px] text-slate-600 tabular-nums mt-0.5">
            NPSN: {profile.npsn} · NSS: {profile.nss} · Telp: {profile.phone} · Email: {profile.email}
          </p>
        </div>
      </div>
      <div className="h-[2px] bg-[#C69A2B] mt-[2px]" />
      {(documentTitle || documentNumber) && (
        <div className="text-center mt-5 mb-2">
          {documentTitle && <h3 className="text-base font-bold text-[#0F2140] underline underline-offset-4">{documentTitle}</h3>}
          {documentNumber && <p className="text-xs text-slate-600 font-mono mt-1">Nomor: {documentNumber}</p>}
        </div>
      )}
    </div>
  );
}
