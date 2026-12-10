'use client';

import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { startRegistration } from '@simplewebauthn/browser';
import { Fingerprint, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { BASE_URL } from '@/shared/config/api/URLs';

/**
 * Loyiha egasi: parolsiz birinçi Touch ID ulaş. Havola serverda yaratiladi (15 daqiqa, bir marta),
 * token URL ning # qismida — serverga va loglarga tuşmaydi.
 */
export default function OwnerSetupPage() {
  const [token, setToken] = useState<string | null>(null);
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>(
    'idle',
  );
  const [msg, setMsg] = useState('');

  useEffect(() => {
    const m = window.location.hash.match(/t=([^&]+)/);
    if (m) {
      setToken(decodeURIComponent(m[1]!));
      // token manzil qatorida va tarixda qolmasin
      history.replaceState(null, '', window.location.pathname);
    }
  }, []);

  const connect = async () => {
    if (!token) return;
    setState('busy');
    setMsg('');
    const h = { headers: { Authorization: `Bearer ${token}` } };
    try {
      const { options, challenge_id } = (
        await axios.post(`${BASE_URL}/owner/setup/options`, {}, h)
      ).data;
      const response = await startRegistration({ optionsJSON: options });
      const r = (
        await axios.post(
          `${BASE_URL}/owner/setup/verify`,
          {
            challenge_id,
            response,
            device_name: navigator.platform.includes('Mac')
              ? 'Mac (Touch ID)'
              : 'Qurilma',
          },
          h,
        )
      ).data;
      setState('done');
      setMsg(r.message);
    } catch (e: unknown) {
      const err = e as {
        name?: string;
        response?: { data?: { message?: string } };
      };
      setState('error');
      setMsg(
        err?.name === 'NotAllowedError'
          ? 'Bekor qilindi. Qayta bosing.'
          : err?.name === 'InvalidStateError'
            ? 'Bu qurilma allaqaçon ulangan — Touch ID bilan kiravering.'
            : err?.response?.data?.message || 'Ulab bölmadi',
      );
    }
  };

  return (
    <div className="min-h-screen bg-bg flex items-center justify-center p-6">
      <div className="max-w-md w-full text-center">
        <div className="font-logo text-6xl leading-none tracking-wide mb-4">
          AKBW
        </div>
        <span className="lbl inline-block border border-line2 rounded-md px-2 py-1.5 mb-6">
          Loyiha egasi
        </span>

        <div className="bg-s1 p-8 rounded-[18px] border border-line space-y-5">
          {state === 'done' ? (
            <>
              <CheckCircle2 size={48} className="mx-auto text-green-600" />
              <p className="text-sm">{msg}</p>
              <a
                href="/uz/login"
                className="inline-flex items-center justify-center w-full h-14 rounded-xl bg-black text-white text-xs font-black uppercase tracking-widest"
              >
                Touch ID bilan kiriş
              </a>
            </>
          ) : !token ? (
            <p className="text-sm text-mute">
              Bu sahifa faqat bir martalik havola orqali oçiladi. Yangi havola
              uçun Claude ga yozing.
            </p>
          ) : (
            <>
              <Fingerprint size={48} className="mx-auto" />
              <p className="text-sm text-mute">
                Tugmani bosing, Mac «akbw.uz uçun passkey saqlansinmi?» deb
                söraydi — <b>Continue</b> ni bosib, barmoğingizni Touch ID ga
                qöying.
              </p>
              {state === 'error' && (
                <p className="flex items-center justify-center gap-2 text-sm text-red-600">
                  <AlertCircle size={16} /> {msg}
                </p>
              )}
              <button
                onClick={connect}
                disabled={state === 'busy'}
                className="w-full h-14 rounded-xl bg-black text-white text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {state === 'busy' ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  <Fingerprint size={18} />
                )}
                Touch ID ni ulaş
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
