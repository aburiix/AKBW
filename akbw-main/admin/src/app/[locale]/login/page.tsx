'use client';

import React, { useState } from 'react';
import { useAdminAuthStore } from '@/shared/store/auth.store';
import { UserRound, Lock, Fingerprint } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { toast } from 'sonner';
import { extractError } from '@/shared/lib/extractError';
import { adminLoginRequest } from '@/shared/config/api/admin/admin.request';
import { ownerLoginAdmin } from '@/shared/config/api/owner/owner.request';
import BrandMark from '@/shared/ui/brand-mark';

export default function LoginPage() {
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { setAdminToken } = useAdminAuthStore();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!phone || phone.trim().length === 0) {
      toast.error('Login yoki telefon raqami kiritilmadi');
      return;
    }

    if (!password || password.trim().length === 0) {
      toast.error('Parol kiritilmadi');
      return;
    }

    setIsLoading(true);
    try {
      const res = await adminLoginRequest({ phone: phone.trim(), password });
      if (res.ok) {
        setAdminToken(res.token, res.refreshToken, res.admin?.access);
      } else {
        toast.error(res.message || 'Login xatolik');
      }
    } catch (error: any) {
      console.error(error);
      toast.error(extractError(error) || "Noto'g'ri telefon raqami yoki parol");
    } finally {
      setIsLoading(false);
    }
  };

  const handleTouchId = async () => {
    setIsLoading(true);
    try {
      const res = await ownerLoginAdmin();
      if (res.ok) setAdminToken(res.token, res.refreshToken, res.admin?.access);
      else toast.error(res.message || 'Kirib bölmadi');
    } catch (error: any) {
      if (error?.name === 'NotAllowedError') toast.error('Bekor qilindi');
      else toast.error(extractError(error) || 'Touch ID bilan kirib bölmadi');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg flex items-center justify-center p-6">
      <div className="max-w-md w-full">
        <div className="text-center mb-10">
          <BrandMark part="Admin" size="lg" className="mb-6" />
          <p className="text-sm text-mute">
            Boshqaruv paneliga login (yoki telefon) va parol orqali kiring
          </p>
        </div>

        <div className="bg-s1 p-8 sm:p-10 rounded-[18px] border border-line">
          <form onSubmit={handleLogin} className="space-y-6">
            <div>
              <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-3 block px-1">
                Login yoki telefon
              </label>
              <div className="relative group">
                <UserRound
                  className="absolute left-5 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-black transition-colors"
                  size={20}
                />
                <Input
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="aziz.karimov yoki +998…"
                  className="pl-14 h-16 bg-gray-50 border-none rounded-xl font-bold text-lg tracking-widest focus:ring-2 focus:ring-black/5 transition-all"
                  required
                />
              </div>
            </div>

            <div>
              <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-3 block px-1">
                Parol
              </label>
              <div className="relative group">
                <Lock
                  className="absolute left-5 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-black transition-colors"
                  size={20}
                />
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="pl-14 h-16 bg-gray-50 border-none rounded-xl font-bold text-lg tracking-widest focus:ring-2 focus:ring-black/5 transition-all"
                  required
                />
              </div>
            </div>

            <Button
              type="submit"
              disabled={isLoading}
              className="w-full h-16 bg-black text-white rounded-xl font-black uppercase tracking-widest text-xs shadow-xl shadow-black/10 hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? 'Tekshirilmoqda...' : 'Kirish'}
            </Button>
          </form>

          {/* Loyiha egasi: Touch ID / Face ID (passkey) */}
          <button
            type="button"
            onClick={handleTouchId}
            disabled={isLoading}
            className="mt-4 w-full h-14 rounded-xl border border-line2 flex items-center justify-center gap-2 text-xs font-black uppercase tracking-widest hover:bg-black/5 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Fingerprint size={18} />
            Touch ID bilan kiriş
          </button>

          <div className="mt-8 text-center px-4">
            <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest leading-relaxed">
              Xavfsizlik yuzasidan barcha amallar tizimda qayd etiladi
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
