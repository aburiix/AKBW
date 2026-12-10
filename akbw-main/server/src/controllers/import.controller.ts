import type { NextFunction, Request, Response } from "express";
import {
    ImportError,
    aiAvailable,
    computePrice,
    getImportSettings,
    importProduct,
    parseSourcePrice,
    publishDraft,
    updateImportSettings,
} from "../services/import.service.js";
import { ChannelError, publishProduct as postToChannel } from "../services/channel.service.js";
import { importFromLink } from "../services/link-import.service.js";

const fail = (res: Response, e: unknown, next: NextFunction) => {
    if (e instanceof ImportError) return res.status(e.code).json({ ok: false, message: e.message });
    return next(e);
};

/** Ommaviy manzil (rasm havolalari uchun): PUBLIC_API_URL yoki so'rov manzili */
const publicBase = (req: Request) =>
    (process.env.PUBLIC_API_URL || `${req.protocol}://${req.get("host")}`).replace(/\/+$/, "");

export const getSettings = async (_req: Request, res: Response, next: NextFunction) => {
    try {
        return res.json({ ok: true, settings: await getImportSettings(), ai_available: aiAvailable() });
    } catch (e) {
        return fail(res, e, next);
    }
};

export const putSettings = async (req: Request, res: Response, next: NextFunction) => {
    try {
        return res.json({ ok: true, settings: await updateImportSettings(req.body), ai_available: aiAvailable() });
    } catch (e) {
        return fail(res, e, next);
    }
};

/** Kengaytma narxni oldindan ko'rsatishi uchun */
export const previewPrice = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const src = parseSourcePrice(req.body.price);
        if (!src) return res.status(400).json({ ok: false, message: "Narx topilmadi" });
        const r = computePrice(src, req.body.weight_kg ?? null, await getImportSettings());
        return res.json({ ok: true, ...r });
    } catch (e) {
        return fail(res, e, next);
    }
};

export const importOne = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const r = await importProduct(req.body, publicBase(req));
        return res.status(201).json({ ok: true, ...r, message: "Mahsulot «Kutishda» bo'limiga qo'shildi — admin panelda tekshirib tasdiqlang" });
    } catch (e) {
        return fail(res, e, next);
    }
};

/** Admin panel: faqat havola beriladi — server sahifani o'zi ochib "Kutishda" mahsulot yaratadi */
export const importLink = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const r = await importFromLink(req.body, publicBase(req));
        return res.status(201).json({ ok: true, ...r, message: "Mahsulot «Kutishda» bo'limiga qo'shildi — tekshirib tasdiqlang" });
    } catch (e) {
        return fail(res, e, next);
    }
};

/** Qoralamani chop etish (+ ixtiyoriy Telegram kanalga yuborish) */
export const publish = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const id = Number(req.params.id);
        const r = await publishDraft(id);
        let channel: { ok: boolean; error?: string } | undefined;
        if (req.body?.post_to_channel) {
            try {
                await postToChannel(id);
                channel = { ok: true };
            } catch (e) {
                channel = { ok: false, error: e instanceof ChannelError ? e.message : "Kanalga yuborib bo'lmadi" };
            }
        }
        return res.json({ ok: true, ...r, channel, message: r.already ? "Mahsulot allaqachon chop etilgan" : "Mahsulot chop etildi" });
    } catch (e) {
        return fail(res, e, next);
    }
};
