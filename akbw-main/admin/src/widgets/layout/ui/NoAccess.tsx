import { Lock } from 'lucide-react';
import { Link } from '@/shared/config/i18n/navigation';

/** Xodimga bu bölimga ruxsat berilmagan */
export default function NoAccess() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center text-center gap-3">
      <div className="w-14 h-14 rounded-full bg-s2 grid place-items-center">
        <Lock size={24} className="text-mute2" />
      </div>
      <h2 className="text-xl font-semibold">Bu bölimga ruxsatingiz yöq</h2>
      <p className="text-mute2 text-sm max-w-sm">
        Kerak bölsa, ruxsat uçun Direktorga murojaat qiling.
      </p>
      <Link href="/" className="mt-2 text-sm font-semibold underline">
        Bosh sahifaga
      </Link>
    </div>
  );
}
