import type { NextFunction, Request, Response } from "express";
import { prisma } from "../db/client.js";
import { botLink, ensureLinkCode, getBotUsername, newLinkCode } from "../services/hstBot.service.js";

const factoryIdOf = (req: Request) => Number((req as any).factoryId ?? req.user);

const shapeConnected = (w: { id: number; name: string; tg_username: string | null; createdAt: Date }) => ({
    id: w.id,
    name: w.name,
    username: w.tg_username,
    connected_at: w.createdAt,
});

/** «Xabarchi»: bot havolasi + ulangan Telegram'lar */
export const getMessenger = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const id = factoryIdOf(req);
        const [code, username, workers] = await Promise.all([
            ensureLinkCode(id),
            getBotUsername(),
            prisma.workers.findMany({ where: { factory_id: id }, orderBy: { createdAt: "asc" } }),
        ]);
        return res.json({
            ok: true,
            bot: { username, url: username ? `https://t.me/${username}` : null },
            code,
            link: botLink(username, code),
            connected: workers.map(shapeConnected),
        });
    } catch (error) {
        next(error);
    }
};

/** Yangi link: eskisi ishlamay qoladi (ulanganlar o'chmaydi) */
export const resetMessengerLink = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const id = factoryIdOf(req);
        let code = "";
        for (let i = 0; i < 5 && !code; i++) {
            try {
                code = newLinkCode();
                await prisma.factories.update({ where: { id }, data: { tg_link_code: code } });
            } catch {
                code = "";
            }
        }
        if (!code) throw new Error("Link kodini yaratib bölmadi");
        const username = await getBotUsername();
        return res.json({ ok: true, message: "Yangi link yaratildi. Eski link endi işlamaydi.", code, link: botLink(username, code) });
    } catch (error) {
        next(error);
    }
};

/** Telegram'ni uzish */
export const disconnectTelegram = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const r = await prisma.workers.deleteMany({ where: { id: Number(req.params.id), factory_id: factoryIdOf(req) } });
        if (!r.count) return res.status(404).json({ ok: false, message: "Topilmadi" });
        return res.json({ ok: true, message: "Telegram uzildi — endi bu akkauntga xabar bormaydi" });
    } catch (error) {
        next(error);
    }
};

export const listNotifications = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const id = factoryIdOf(req);
        const [data, unread] = await Promise.all([
            prisma.factoryNotifications.findMany({ where: { factory_id: id }, orderBy: { createdAt: "desc" }, take: 30 }),
            prisma.factoryNotifications.count({ where: { factory_id: id, read_at: null } }),
        ]);
        return res.json({ ok: true, data, unread });
    } catch (error) {
        next(error);
    }
};

/** O'qildi: ids berilsa — o'shalar, bo'lmasa — hammasi */
export const readNotifications = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const id = factoryIdOf(req);
        const ids: number[] = Array.isArray(req.body?.ids) ? req.body.ids.map(Number).filter(Number.isInteger) : [];
        await prisma.factoryNotifications.updateMany({
            where: { factory_id: id, read_at: null, ...(ids.length ? { id: { in: ids } } : {}) },
            data: { read_at: new Date() },
        });
        return res.json({ ok: true });
    } catch (error) {
        next(error);
    }
};
