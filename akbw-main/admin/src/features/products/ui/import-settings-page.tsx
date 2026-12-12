'use client';

import React from 'react';
import { ImportSettingsForm, FORMULA } from './import-settings-modal';

/** Tizim → Import va narx: kengaytma va ommaviy import narxni shu qoidalar bilan hisoblaydi */
export default function ImportSettingsPage() {
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-black uppercase tracking-tight">
          Import va narx
        </h1>
        <p className="text-xs text-gray-400 font-bold uppercase tracking-widest mt-1">
          {FORMULA}
        </p>
      </div>
      <div className="bg-white text-black rounded-[32px] border border-gray-100 overflow-hidden">
        <ImportSettingsForm />
      </div>
    </div>
  );
}
