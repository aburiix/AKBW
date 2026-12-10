'use client';

import { useFactoryAuthStore } from '@/features/auth/model/auth.store';
import LoginForm from '@/features/auth/ui/login-form';

export default function LoginPage() {
  return (
    <main className="w-full flex items-center justify-center">
      <LoginForm />
    </main>
  );
}
