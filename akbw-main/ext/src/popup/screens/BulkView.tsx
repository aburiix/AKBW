import { useEffect, useMemo, useState } from "react";
import type { AppSettings } from "@/types/settings";
import type { CategoryNode } from "@/types/product";
import { Icon } from "@/components/Icon";
import { Button } from "@/components/Button";
import { PanelCloseButton } from "@/components/PanelCloseButton";
import { useToasts } from "@/hooks/useToasts";
import { useCatalog } from "@/hooks/useCatalog";
import { onStorageChanged } from "@/storage";
import { parseUrls, type BulkJob } from "@/background/bulk";

interface BulkViewProps {
  settings: AppSettings;
  loaded: boolean;
  onBack: () => void;
}

const STATUS: Record<string, { label: string; cls: string }> = {
  pending: { label: "Navbatda", cls: "text-zinc-400" },
  working: { label: "Ishlanmoqda…", cls: "text-blue-500" },
  ok: { label: "Kutishda", cls: "text-emerald-600 dark:text-emerald-400" },
  error: { label: "Xato", cls: "text-red-500" },
  skipped: { label: "O'tkazildi", cls: "text-zinc-400" },
};

function flatten(nodes: CategoryNode[], depth = 0): { id: number; label: string }[] {
  return nodes.flatMap((n) => [
    { id: n.id, label: `${"— ".repeat(depth)}${n.name}` },
    ...flatten(n.children ?? [], depth + 1),
  ]);
}

/**
 * Ommaviy import: havolalarni joylang → kengaytma har birini fon tabida ochib, ma'lumotni
 * avtomatik oladi va serverga yuboradi. Natija — admin paneldagi qoralamalar.
 */
export function BulkView({ settings, loaded, onBack }: BulkViewProps) {
  const { notify } = useToasts();
  const { catalog } = useCatalog(settings, loaded);
  const [text, setText] = useState("");
  const [categoryId, setCategoryId] = useState<number | "">("");
  const [job, setJob] = useState<BulkJob | null>(null);

  useEffect(() => {
    void chrome.storage.local.get("bulkJob").then((r) => setJob((r.bulkJob as BulkJob | undefined) ?? null));
    return onStorageChanged((changes) => {
      if ("bulkJob" in changes) setJob((changes.bulkJob.newValue as BulkJob | undefined) ?? null);
    });
  }, []);

  const urls = useMemo(() => parseUrls(text), [text]);
  const categories = useMemo(() => flatten(catalog.categories), [catalog.categories]);
  const done = job?.items.filter((i) => i.status === "ok").length ?? 0;
  const failed = job?.items.filter((i) => i.status === "error").length ?? 0;
  const total = job?.items.length ?? 0;

  const start = async (): Promise<void> => {
    const r = (await chrome.runtime.sendMessage({
      type: "BULK_START",
      urls,
      categoryIds: categoryId === "" ? [] : [categoryId],
    })) as { ok: boolean; message?: string } | undefined;
    if (r?.ok) {
      notify("info", `${urls.length} ta havola navbatga qo'yildi. Popup'ni yopsangiz ham davom etadi.`);
      setText("");
    } else notify("error", r?.message ?? "Boshlab bo'lmadi");
  };

  const stop = async (): Promise<void> => {
    await chrome.runtime.sendMessage({ type: "BULK_STOP" });
    notify("info", "To'xtatildi.");
  };

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-1.5 border-b border-zinc-200 bg-white px-2.5 py-2 dark:border-zinc-800 dark:bg-zinc-900">
        <button
          type="button"
          onClick={onBack}
          className="rounded-lg p-2 text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          aria-label="Orqaga"
        >
          <Icon name="back" size={16} />
        </button>
        <h2 className="text-[13px] font-semibold text-zinc-800 dark:text-zinc-100">Ommaviy import</h2>
        <div className="flex-1" />
        <PanelCloseButton />
      </header>

      <div className="flex-1 space-y-3 overflow-y-auto px-3.5 py-3">
        {!job?.running && (
          <section className="space-y-3 rounded-xl border border-zinc-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900">
            <label className="block text-[12px] font-medium text-zinc-700 dark:text-zinc-300">
              Havolalar (har qatorga bitta, 200 tagacha)
              <textarea
                className="mt-1.5 h-36 w-full resize-y rounded-lg border border-zinc-200 bg-zinc-50 p-2 font-mono text-[11px] dark:border-zinc-700 dark:bg-zinc-950"
                placeholder={"https://detail.1688.com/offer/…\nhttps://item.taobao.com/item.htm?id=…"}
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
            </label>
            <label className="block text-[12px] font-medium text-zinc-700 dark:text-zinc-300">
              Kategoriya (hammasiga, ixtiyoriy)
              <select
                className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-white p-2 text-[12px] dark:border-zinc-700 dark:bg-zinc-950"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value === "" ? "" : Number(e.target.value))}
              >
                <option value="">— keyin admin panelda tanlayman —</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
            <p className="text-[11px] leading-snug text-zinc-500">
              Har bir havola fon tabida ochiladi, nom, narx, tavsif va rasmlar avtomatik olinadi. Narx kurs + kargo + ustama
              bilan, matn AI bilan tayyorlanadi. Hammasi <b>«Kutishda»</b> bo'limiga tushadi — admin panelda tekshirib tasdiqlaysiz.
              1688/Taobao uchun avval shu brauzerda saytga kiring.
            </p>
            <Button size="sm" disabled={!urls.length} onClick={() => void start()} fullWidth>
              {urls.length ? `${urls.length} ta havolani import qilish` : "Havolalarni joylang"}
            </Button>
          </section>
        )}

        {job && total > 0 && (
          <section className="space-y-2 rounded-xl border border-zinc-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-semibold">
                {job.running ? "Ishlanmoqda" : "Tugadi"}: {done}/{total}
                {failed ? ` · ${failed} ta xato` : ""}
              </span>
              {job.running && (
                <Button size="sm" variant="danger" onClick={() => void stop()}>
                  To'xtatish
                </Button>
              )}
            </div>
            <ul className="max-h-72 space-y-1.5 overflow-y-auto">
              {job.items.map((i, n) => (
                <li key={`${i.url}-${n}`} className="rounded-lg bg-zinc-50 p-2 text-[11px] dark:bg-zinc-950">
                  <div className="truncate font-mono text-zinc-500">{i.url}</div>
                  <div className={STATUS[i.status]?.cls}>
                    {STATUS[i.status]?.label}
                    {i.message ? ` — ${i.message}` : ""}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
