'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Loader2,
  Eye,
  EyeOff,
  AlertCircle,
  Clock,
  Fingerprint,
} from 'lucide-react';
import { useOwnerEnter } from '@/features/owner/useOwnerEnter';
import OwnerBrandPicker from '@/features/owner/OwnerBrandPicker';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/lib/utils';
import { useLoginFactory } from '../lib/hooks';
import AuthShell, { authInput, authLabel } from './auth-shell';

export default function LoginForm() {
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const loginMutation = useLoginFactory();
  const owner = useOwnerEnter();

  const err: any = loginMutation.error;
  const errStatus: string | undefined = err?.response?.data?.status; // PENDING / REJECTED / BLOCKED
  const errMessage: string | undefined = err
    ? err.response?.data?.message ||
      (err.response
        ? 'Xatolik yuz berdi'
        : 'Server bilan aloqa yöq. Internetni tekşiring.')
    : undefined;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loginMutation.mutate({ login: login.trim(), password });
  };

  return (
    <AuthShell>
      <div className="w-full max-w-sm mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-black uppercase tracking-tighter">
            Kiriş
          </h1>
          <p className="text-xs text-gray-400 font-bold uppercase tracking-widest mt-2">
            Hamkorlar kabinetiga
          </p>
        </div>

        {errMessage && (
          <div
            className={cn(
              'flex gap-3 rounded-2xl p-4 mb-5 text-sm',
              errStatus === 'PENDING'
                ? 'bg-amber-50 text-amber-800'
                : 'bg-red-50 text-red-700',
            )}
          >
            {errStatus === 'PENDING' ? (
              <Clock size={18} className="shrink-0" />
            ) : (
              <AlertCircle size={18} className="shrink-0" />
            )}
            <p>{errMessage}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <label className={authLabel} htmlFor="login">
              Login
            </label>
            <input
              id="login"
              className={authInput}
              placeholder="brend_nomi"
              value={login}
              autoComplete="username"
              autoCapitalize="none"
              onChange={(e) => setLogin(e.target.value)}
              required
            />
          </div>

          <div className="space-y-2">
            <label className={authLabel} htmlFor="password">
              Parol
            </label>
            <div className="relative">
              <input
                id="password"
                type={show ? 'text' : 'password'}
                className={cn(authInput, 'pr-12')}
                placeholder="••••••••"
                value={password}
                autoComplete="current-password"
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                onClick={() => setShow((v) => !v)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-black cursor-pointer"
                aria-label={show ? 'Parolni yaşiriş' : 'Parolni körsatiş'}
              >
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <Button
            type="submit"
            disabled={loginMutation.isPending}
            className="w-full h-14 rounded-2xl bg-black text-white font-black uppercase tracking-widest text-[10px] shadow-xl shadow-black/10 hover:scale-[1.01] active:scale-[0.98] transition-all cursor-pointer"
          >
            {loginMutation.isPending ? (
              <Loader2 className="animate-spin" size={20} />
            ) : (
              'Kiriş'
            )}
          </Button>

          <p className="text-xs text-gray-400 text-center">
            Parolni unutdingizmi? AKBW admini bilan boğlaning.
          </p>
        </form>

        {/* Loyiha egasi: Touch ID bilan istalgan brend kabinetiga */}
        <button
          type="button"
          onClick={owner.start}
          disabled={owner.busy}
          className="mt-5 w-full h-12 rounded-2xl border border-gray-200 flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-widest text-gray-500 hover:text-black hover:border-black transition-colors cursor-pointer disabled:opacity-50"
        >
          {owner.busy ? (
            <Loader2 size={16} className="animate-spin" />
          ) : (
            <Fingerprint size={16} />
          )}
          AKBW egasi: Touch ID
        </button>
        {owner.brands && (
          <OwnerBrandPicker
            brands={owner.brands}
            busyId={owner.busyId}
            onPick={owner.pick}
            onClose={() => owner.setBrands(null)}
          />
        )}

        <div className="mt-8 pt-6 border-t border-gray-100 text-center">
          <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">
            Brendingiz hali AKBW’da yöqmi?{' '}
            <Link
              href="/uz/register"
              className="text-black underline decoration-1 underline-offset-4 hover:decoration-2"
            >
              Ariza qoldiriş
            </Link>
          </p>
        </div>
      </div>
    </AuthShell>
  );
}
