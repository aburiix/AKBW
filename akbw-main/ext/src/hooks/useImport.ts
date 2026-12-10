import { useCallback, useEffect, useRef, useState } from "react";
import type { AppSettings } from "@/types/settings";
import { importRaw, type ImportResult } from "@/services/api";
import { toErrorMessage } from "@/utils/errors";

export type ImportStatus = "idle" | "loading" | "success" | "error";

export interface ImportState {
  status: ImportStatus;
  progress: number;
  message?: string;
}

/** Sahifadan tanlangan xom ma'lumot — narx, tarjima va rasmlar serverda qayta ishlanadi */
export interface ImportDraft {
  title: string;
  price: string;
  description: string;
  images: string[];
  categoryIds: number[];
  sizeIds: number[];
  colorIds: number[];
  discount?: number;
  url: string;
  /** rang/o'lcham variantlari matni (1688) */
  skuText?: string;
  weightKg?: number | null;
}

const INTERVAL_MS = 250;
const MAX_PROGRESS = 92;

export function useImport() {
  const [state, setState] = useState<ImportState>({ status: "idle", progress: 0 });
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearInterval(timer.current);
    },
    [],
  );

  const stopProgress = useCallback(() => {
    if (timer.current !== null) {
      window.clearInterval(timer.current);
      timer.current = null;
    }
  }, []);

  const start = useCallback(
    async (draft: ImportDraft, settings: AppSettings): Promise<ImportResult> => {
      setState({ status: "loading", progress: 6 });
      // server AI + rasmlarni ko'chirish 10–60 s olishi mumkin — sekinlashib boruvchi progress
      timer.current = window.setInterval(() => {
        setState((prev) =>
          prev.status === "loading"
            ? { ...prev, progress: Math.min(prev.progress + (MAX_PROGRESS - prev.progress) * 0.04 + 0.2, MAX_PROGRESS) }
            : prev,
        );
      }, INTERVAL_MS);

      try {
        if (!draft.title.trim()) throw new Error("Mahsulot nomini tanlang.");
        if (!draft.price.trim()) throw new Error("Narxni tanlang.");
        if (!draft.images.length) throw new Error("Kamida bitta rasm tanlang.");

        const r = await importRaw(
          {
            url: draft.url,
            title: draft.title,
            description: draft.description,
            price: draft.price,
            images: draft.images,
            categories: draft.categoryIds,
            sizes: draft.sizeIds,
            colors: draft.colorIds,
            ...(draft.skuText ? { sku_text: draft.skuText } : {}),
            ...(draft.weightKg ? { weight_kg: draft.weightKg } : {}),
          },
          settings,
        );

        stopProgress();
        setState({ status: "success", progress: 100 });
        const warn = r.warnings?.length ? ` Tekshiring: ${r.warnings.join("; ")}.` : "";
        return {
          ok: true,
          message: `#${r.id} «Kutishda»: ${r.name} — ${r.price.toLocaleString("ru-RU")} söm.${warn} Admin panelda tasdiqlang.`,
          data: r,
        };
      } catch (error) {
        stopProgress();
        const message = toErrorMessage(error);
        setState({ status: "error", progress: 100, message });
        throw new Error(message);
      }
    },
    [stopProgress],
  );

  const reset = useCallback(() => {
    stopProgress();
    setState({ status: "idle", progress: 0 });
  }, [stopProgress]);

  return { state, start, reset };
}
