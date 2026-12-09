import Link from 'next/link';
import { OFERTA_HTML, OFERTA_VERSION } from './oferta-content';

/**
 * Ommaviy oferta — AKBW hamkorlik şartlari. Ochiq sahifa (kirmasdan ham öqiladi):
 * röyxatdan ötiş formasidagi rozilik belgisi şu sahifaga havola qiladi.
 */
export default function OfertaPage({ locale }: { locale: string }) {
  return (
    <div className="w-full max-w-3xl mx-auto py-8 md:py-12">
      <div className="flex items-center justify-between gap-4 mb-8">
        <Link
          href={`/${locale}/register`}
          className="text-[10px] font-black uppercase tracking-widest text-gray-400 hover:text-black"
        >
          ← Röyxatdan ötiş
        </Link>
        <span className="text-[10px] font-bold uppercase tracking-widest text-gray-400">
          Tahrir {OFERTA_VERSION}
        </span>
      </div>
      <div
        className="oferta"
        // Matn bizniki (statik), foydalanuvçi kiritgan narsa yöq
        dangerouslySetInnerHTML={{ __html: OFERTA_HTML }}
      />
      <style>{`
        .oferta { line-height: 1.65; font-size: 14.5px; }
        .oferta .dhero { margin-bottom: 28px; }
        .oferta .dhero h2 { font-size: 34px; font-weight: 900; letter-spacing: -0.02em; line-height: 1.1; }
        .oferta .dhero p { opacity: .7; margin-top: 10px; }
        .oferta .lbl { display: inline-block; margin-top: 10px; font-size: 10px; font-weight: 800; letter-spacing: .14em; text-transform: uppercase; opacity: .5; }
        .oferta .intro { border: 1px solid color-mix(in srgb, currentColor 14%, transparent); border-radius: 24px; padding: 20px 22px; margin-bottom: 18px; }
        .oferta .stack { display: grid; gap: 14px; }
        .oferta .card { border: 1px solid color-mix(in srgb, currentColor 12%, transparent); border-radius: 24px; padding: 20px 22px; }
        .oferta h3 { font-size: 17px; font-weight: 900; margin-bottom: 10px; }
        .oferta p { margin: 8px 0; }
        .oferta ul, .oferta ol { padding-left: 20px; display: grid; gap: 6px; margin: 8px 0; }
        .oferta ul { list-style: disc; } .oferta ol { list-style: decimal; }
        .oferta b { font-weight: 800; }
        .oferta .note { font-size: 13px; opacity: .65; }
        .oferta .warn, .oferta .imp { border-radius: 16px; padding: 12px 14px; margin-top: 10px; background: color-mix(in srgb, #ef4444 12%, transparent); }
        .oferta .stage { border-radius: 16px; padding: 12px 14px; margin-top: 10px; background: color-mix(in srgb, currentColor 5%, transparent); }
        .oferta table { width: 100%; border-collapse: collapse; margin: 10px 0; font-size: 13.5px; }
        .oferta td, .oferta th { border: 1px solid color-mix(in srgb, currentColor 14%, transparent); padding: 8px 10px; text-align: left; vertical-align: top; }
        .oferta .nw { white-space: nowrap; }
      `}</style>
    </div>
  );
}
