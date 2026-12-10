'use client';

import React, { useState } from 'react';
import { downloadFactoriesExcel } from '@/shared/config/api/factory/factory.requests';
import {
  Plus,
  FileSpreadsheet,
  Loader2 as XlLoader,
  Search,
  MoreHorizontal,
  Pencil,
  Trash2,
  Building2,
  CheckCircle2,
  XCircle,
  Ban,
  FileSignature,
  MessageSquare,
} from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import AddFactoryModal from './add-factory-modal';
import SheetsCard from './SheetsCard';
import { Link, useRouter } from '@/shared/config/i18n/navigation';
import DeleteConfirmModal from './delete-confirm-modal';
import {
  useFactories,
  useDeleteFactory,
  useSetFactoryStatus,
  useResendCredentials,
  useSetFactoryContract,
} from '../lib/hooks';
import type {
  FactoryStatus,
  IFactory,
} from '@/shared/config/api/factory/factory.model';
import Loading from '@/widgets/loading/ui';

/** Faoliyat şakli belgisi */
const LEGAL_BADGE: Record<
  'MCHJ' | 'YATT' | 'JISMONIY',
  { label: string; className: string }
> = {
  MCHJ: { label: 'MÇJ', className: 'bg-indigo-50 text-indigo-700' },
  YATT: { label: 'YATT', className: 'bg-sky-50 text-sky-700' },
  JISMONIY: { label: 'Jismoniy', className: 'bg-orange-50 text-orange-700' },
};

const STATUS_BADGE: Record<
  FactoryStatus,
  { label: string; className: string }
> = {
  PENDING: { label: 'Ariza', className: 'bg-amber-50 text-amber-700' },
  ACTIVE: { label: 'Faol', className: 'bg-green-50 text-green-700' },
  REJECTED: { label: 'Rad etilgan', className: 'bg-gray-100 text-gray-500' },
  BLOCKED: { label: 'Bloklangan', className: 'bg-red-50 text-red-600' },
};

type Tab = 'all' | 'PENDING' | 'ACTIVE' | 'closed';

/** Faoliyat şakli bo'yiça bölimlar (menyu: Sotuvçilar → MChJ / YaTT / ÖÖBQ) */
export type SellerSection = 'mchj' | 'yatt' | 'oobq';
const SECTION: Record<
  SellerSection,
  { legal: string; title: string; sub: string }
> = {
  mchj: {
    legal: 'MCHJ',
    title: 'MChJ',
    sub: "Mas'uliyati çeklangan jamiyatlar",
  },
  yatt: { legal: 'YATT', title: 'YaTT', sub: 'Yakka tartibdagi tadbirkorlar' },
  oobq: {
    legal: 'JISMONIY',
    title: 'ÖÖBQ',
    sub: 'Özini özi band qilgan jismoniy şaxslar (pasport bilan)',
  },
};

export default function Factories({ section }: { section?: SellerSection }) {
  const sec = section ? SECTION[section] : null;
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState<string>('');
  const { data: factoriesData, isLoading } = useFactories();
  const deleteMutation = useDeleteFactory();
  const statusMutation = useSetFactoryStatus();
  const resendMutation = useResendCredentials();
  const contractMutation = useSetFactoryContract();
  const [tab, setTab] = useState<Tab>('all');

  const [xlBusy, setXlBusy] = useState(false);

  const [open, setOpen] = useState(false);
  const [selectedFactory, setSelectedFactory] = useState<IFactory | null>(null);
  const [deletingFactory, setDeletingFactory] = useState<IFactory | null>(null);

  if (isLoading)
    return (
      <div className="flex items-center justify-center p-20">
        <Loading />
      </div>
    );

  const factories = (factoriesData?.data || []).filter(
    (f) => !sec || f.legal_type === sec.legal,
  );

  const pendingCount = factories.filter((f) => f.status === 'PENDING').length;

  const byTab = (f: IFactory) =>
    tab === 'all' ||
    (tab === 'closed'
      ? f.status === 'REJECTED' || f.status === 'BLOCKED'
      : f.status === tab);

  const filteredFactories = factories
    .filter(byTab)
    .filter(
      (f) =>
        f.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        f.phone.includes(searchQuery) ||
        f.bts_region_code?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        f.bts_city_code?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        f.bts_branch_code?.toLowerCase().includes(searchQuery.toLowerCase()),
    );

  const handleEdit = (factory: IFactory) => {
    setSelectedFactory(factory);
    setOpen(true);
  };

  /** Rad etish / bloklashda sabab so'raladi (brend kirishda shu sababni ko'radi) */
  const changeStatus = (factory: IFactory, status: FactoryStatus) => {
    let reason: string | undefined;
    if (status === 'REJECTED' || status === 'BLOCKED') {
      const answer = window.prompt(
        status === 'REJECTED'
          ? 'Rad etish sababi (brendga ko‘rsatiladi):'
          : 'Bloklash sababi (brendga ko‘rsatiladi):',
        '',
      );
      if (answer === null) return; // bekor qilindi
      reason = answer.trim();
    }
    statusMutation.mutate({ id: factory.id, status, reason });
  };

  /** Verifikatsiya: Didoxda imzolangan şartnomani belgilaş (raqami ixtiyoriy) */
  const markContract = (factory: IFactory) => {
    if (factory.contract_signed_at) {
      if (
        !window.confirm(
          `«${factory.name}» şartnoma belgisini olib taşlaysizmi? Yangi mahsulotlari sotuvga çiqmay qoladi.`,
        )
      )
        return;
      contractMutation.mutate({ id: factory.id, signed: false });
      return;
    }
    const number = window.prompt(
      `«${factory.name}» bilan komissiya şartnomasi Didoxda imzolandimi?\nŞartnoma / Didox hujjat raqami (ixtiyoriy):`,
      '',
    );
    if (number === null) return;
    contractMutation.mutate({
      id: factory.id,
      signed: true,
      number: number.trim(),
    });
  };

  const resendCredentials = (factory: IFactory) => {
    if (
      !window.confirm(
        `«${factory.name}» uçun yangi parol yaratilib ${factory.phone} raqamiga SMS qilinadi. Eski parol işlamay qoladi. Davom etasizmi?`,
      )
    )
      return;
    resendMutation.mutate(factory.id);
  };

  const handleDelete = (factory: IFactory) => {
    setDeletingFactory(factory);
  };

  const confirmDelete = async () => {
    if (deletingFactory) {
      await deleteMutation.mutateAsync(deletingFactory.id);
      setDeletingFactory(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-black uppercase tracking-tight">
            {sec ? sec.title : 'Sotuvçilar'}
          </h1>
          <p className="text-xs text-gray-400 font-bold uppercase tracking-widest">
            {sec ? sec.sub : 'Barça sotuvçilar va ularning arizalari'}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            disabled={xlBusy}
            onClick={async () => {
              setXlBusy(true);
              try {
                await downloadFactoriesExcel();
              } catch {
                alert('Excel yuklab bölmadi. Qayta urinib köring.');
              } finally {
                setXlBusy(false);
              }
            }}
            title="Barça hamkorlar va arizalar (pasport töliq körinadi — faylni begonaga bermang)"
            className="rounded-2xl px-5 py-6 h-auto font-black uppercase tracking-widest text-xs flex items-center gap-2 cursor-pointer"
          >
            {xlBusy ? (
              <XlLoader size={18} className="animate-spin" />
            ) : (
              <FileSpreadsheet size={18} />
            )}
            Excel
          </Button>
          <Button
            onClick={() => {
              setSelectedFactory(null);
              setOpen(true);
            }}
            className="rounded-2xl bg-black text-white px-6 py-6 h-auto font-black uppercase tracking-widest text-xs flex items-center gap-2 shadow-xl shadow-black/10 transition-all hover:scale-105 active:scale-95 cursor-pointer"
          >
            <Plus size={18} />
            Brend qo‘shish
          </Button>
        </div>
      </div>

      {!sec && <SheetsCard />}

      <AddFactoryModal
        isOpen={open}
        factory={selectedFactory}
        onClose={() => {
          setOpen(false);
          setSelectedFactory(null);
        }}
      />

      <DeleteConfirmModal
        isOpen={!!deletingFactory}
        onClose={() => setDeletingFactory(null)}
        onConfirm={confirmDelete}
        title="Brendni o‘chirasizmi?"
        description={`Siz haqiqatan ham "${deletingFactory?.name}" brendini o‘chirmoqchimisiz? Bu amalni ortga qaytarib bo‘lmaydi.`}
      />

      <div className="flex flex-wrap gap-2">
        {(
          [
            ['all', 'Hammasi'],
            ['PENDING', `Arizalar${pendingCount ? ` (${pendingCount})` : ''}`],
            ['ACTIVE', 'Faol'],
            ['closed', 'Rad etilgan / bloklangan'],
          ] as [Tab, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-4 py-2 rounded-full text-[11px] font-black uppercase tracking-widest transition-colors cursor-pointer ${
              tab === key
                ? 'bg-black text-white'
                : 'bg-white border border-gray-100 text-gray-500 hover:bg-gray-50'
            } ${key === 'PENDING' && pendingCount && tab !== key ? 'text-amber-700 border-amber-200' : ''}`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="bg-white p-4 rounded-[24px] border border-gray-100 flex flex-col md:flex-row gap-4 items-center shadow-sm">
        <div className="relative flex-1 w-full">
          <Search
            className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
            size={18}
          />
          <Input
            placeholder="Zavod nomi, telefon yoki BTS kodi..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-12 h-12 bg-gray-50 border-none rounded-2xl text-sm focus-visible:ring-1 focus-visible:ring-black/5"
          />
        </div>
      </div>

      <div className="bg-white rounded-[32px] border border-gray-100 overflow-hidden shadow-sm">
        <div className="overflow-x-auto no-scrollbar">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50/50 border-b border-gray-100">
                <th className="px-6 py-4 text-left text-[10px] uppercase tracking-[0.2em] font-black text-gray-400">
                  Brend
                </th>
                <th className="px-6 py-4 text-left text-[10px] uppercase tracking-[0.2em] font-black text-gray-400">
                  Holat
                </th>
                <th className="px-6 py-4 text-left text-[10px] uppercase tracking-[0.2em] font-black text-gray-400">
                  Telefon
                </th>
                <th className="px-6 py-4 text-left text-[10px] uppercase tracking-[0.2em] font-black text-gray-400">
                  Manzil
                </th>
                <th className="px-6 py-4 text-left text-[10px] uppercase tracking-[0.2em] font-black text-gray-400">
                  BTS Kodi
                </th>
                <th className="px-6 py-4 text-left text-[10px] uppercase tracking-[0.2em] font-black text-gray-400">
                  To‘lov turi
                </th>
                <th className="px-6 py-4 text-right text-[10px] uppercase tracking-[0.2em] font-black text-gray-400">
                  Amallar
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filteredFactories.map((factory: IFactory) => (
                <tr
                  key={factory.id}
                  onClick={(e) => {
                    // tugma / havola / maydon bosilsa — profilga ötmaymiz
                    if (
                      (e.target as HTMLElement).closest(
                        'button,a,input,select,textarea,[role="menu"]',
                      )
                    )
                      return;
                    router.push(`/factory/profile/${factory.id}`);
                  }}
                  title="Profilni oçish"
                  className="hover:bg-gray-50/50 transition-colors group cursor-pointer"
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center text-gray-400">
                        <Building2 size={20} />
                      </div>
                      <div>
                        <Link
                          href={`/factory/profile/${factory.id}`}
                          className="text-sm font-bold tracking-tight group-hover:underline underline-offset-4"
                        >
                          {factory.name}
                        </Link>
                        <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">
                          ID: #{factory.id} · {factory.login}
                        </p>
                        {factory.legal_type && (
                          <p
                            className="mt-1 text-[11px] text-gray-600"
                            title={
                              factory.terms_accepted_at
                                ? `Oferta roziligi: ${new Date(factory.terms_accepted_at).toLocaleString('ru-RU')}`
                                : undefined
                            }
                          >
                            <span
                              className={`mr-1.5 text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded ${LEGAL_BADGE[factory.legal_type].className}`}
                            >
                              {LEGAL_BADGE[factory.legal_type].label}
                            </span>
                            {factory.legal_name}
                            {factory.director_name &&
                              ` · dir. ${factory.director_name}`}
                            {factory.passport_masked &&
                              ` · pasport ${factory.passport_masked}`}
                            {factory.legal_type === 'JISMONIY' &&
                              (factory.self_employed
                                ? ' · özini özi band ✓'
                                : ' · özini özi band ✗')}
                            {factory.bank_inn && (
                              <span className="text-gray-400">
                                {' '}
                                ·{' '}
                                {factory.bank_inn.length === 14
                                  ? 'JŞŞIR'
                                  : 'STIR'}{' '}
                                {factory.bank_inn}
                              </span>
                            )}
                          </p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span
                      title={factory.reject_reason || undefined}
                      className={`text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full ${STATUS_BADGE[factory.status ?? 'ACTIVE'].className}`}
                    >
                      {STATUS_BADGE[factory.status ?? 'ACTIVE'].label}
                    </span>
                    {factory.status === 'ACTIVE' && (
                      <span
                        title={
                          factory.contract_signed_at
                            ? `Şartnoma${factory.contract_number ? ` № ${factory.contract_number}` : ''}, ${new Date(factory.contract_signed_at).toLocaleDateString('ru-RU')}`
                            : factory.contract_requested_at
                              ? `Brend söragan: ${new Date(factory.contract_requested_at).toLocaleString('ru-RU')}`
                              : 'Şartnoma imzolanmagan — mahsuloti sotuvga çiqmaydi'
                        }
                        className={`mt-1.5 block w-fit text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full ${
                          factory.contract_signed_at
                            ? 'bg-green-50 text-green-700'
                            : factory.contract_requested_at
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-red-50 text-red-600'
                        }`}
                      >
                        {factory.contract_signed_at
                          ? 'Şartnoma ✓'
                          : factory.contract_requested_at
                            ? 'Şartnoma söralgan'
                            : 'Şartnoma yöq'}
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-sm font-bold">
                    {factory.phone}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-600 truncate max-w-[200px]">
                    {factory.address}
                  </td>
                  <td className="px-6 py-4">
                    {factory.bts_branch_code ? (
                      <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-1 bg-blue-50 text-blue-600 rounded-full">
                        {factory.bts_region_code} - {factory.bts_city_code} -{' '}
                        {factory.bts_branch_code}
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold text-amber-600">
                        BTS filiali tanlanmagan
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-sm font-bold text-gray-600">
                    {factory.payment_type}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          className="h-8 w-8 p-0 rounded-xl hover:bg-gray-100 cursor-pointer"
                        >
                          <span className="sr-only">Open menu</span>
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent
                        align="end"
                        className="rounded-2xl border-gray-100 p-2 shadow-xl"
                      >
                        <DropdownMenuLabel className="text-[10px] uppercase tracking-widest font-black text-gray-400 px-3 py-2">
                          Amallar
                        </DropdownMenuLabel>
                        {factory.status !== 'ACTIVE' && (
                          <DropdownMenuItem
                            onClick={() => changeStatus(factory, 'ACTIVE')}
                            className="rounded-xl gap-3 px-3 py-2 text-green-700 cursor-pointer"
                          >
                            <CheckCircle2 size={16} />
                            <span className="text-xs font-bold uppercase tracking-wider">
                              {factory.status === 'PENDING'
                                ? 'Tasdiqlash'
                                : 'Faollashtirish'}
                            </span>
                          </DropdownMenuItem>
                        )}
                        {factory.status === 'PENDING' && (
                          <DropdownMenuItem
                            onClick={() => changeStatus(factory, 'REJECTED')}
                            className="rounded-xl gap-3 px-3 py-2 cursor-pointer"
                          >
                            <XCircle size={16} className="text-gray-400" />
                            <span className="text-xs font-bold uppercase tracking-wider">
                              Rad etish
                            </span>
                          </DropdownMenuItem>
                        )}
                        {factory.status === 'ACTIVE' && (
                          <DropdownMenuItem
                            onClick={() => markContract(factory)}
                            className={`rounded-xl gap-3 px-3 py-2 cursor-pointer ${factory.contract_signed_at ? '' : 'text-green-700'}`}
                          >
                            <FileSignature size={16} />
                            <span className="text-xs font-bold uppercase tracking-wider">
                              {factory.contract_signed_at
                                ? 'Şartnomani bekor qiliş'
                                : 'Şartnoma imzolandi'}
                            </span>
                          </DropdownMenuItem>
                        )}
                        {factory.status === 'ACTIVE' && (
                          <DropdownMenuItem
                            onClick={() => resendCredentials(factory)}
                            className="rounded-xl gap-3 px-3 py-2 cursor-pointer"
                          >
                            <MessageSquare
                              size={16}
                              className="text-gray-400"
                            />
                            <span className="text-xs font-bold uppercase tracking-wider">
                              Login-parolni SMS qiliş
                            </span>
                          </DropdownMenuItem>
                        )}
                        {factory.status === 'ACTIVE' && (
                          <DropdownMenuItem
                            onClick={() => changeStatus(factory, 'BLOCKED')}
                            className="rounded-xl gap-3 px-3 py-2 text-red-500 cursor-pointer"
                          >
                            <Ban size={16} />
                            <span className="text-xs font-bold uppercase tracking-wider">
                              Bloklash
                            </span>
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem
                          onClick={() => handleEdit(factory)}
                          className="rounded-xl gap-3 px-3 py-2 cursor-pointer"
                        >
                          <Pencil size={16} className="text-gray-400" />
                          <span className="text-xs font-bold uppercase tracking-wider">
                            Tahrirlash
                          </span>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator className="bg-gray-50" />
                        <DropdownMenuItem
                          onClick={() => handleDelete(factory)}
                          className="rounded-xl gap-3 px-3 py-2 text-red-500 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 size={16} />
                          <span className="text-xs font-bold uppercase tracking-wider">
                            O‘chirish
                          </span>
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                </tr>
              ))}
              {filteredFactories.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-20 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <Building2 size={40} className="text-gray-200" />
                      <p className="text-sm font-bold text-gray-400 uppercase tracking-widest">
                        Brendlar topilmadi
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
