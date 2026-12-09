import type { NextFunction, Request, Response } from "express";
import { prisma } from "../db/client.js";
import { getAllBalances, getFactoryBalance, makeBalance } from "../services/factoryBalance.service.js";
import { addFactoryNotification, sendToFactoryTelegram } from "../services/hstBot.service.js";

const fmt = (n: number) => n.toLocaleString("ru-RU").replace(/,/g, " ");
const shapePayout = (p: {
    id: number;
    amount: number;
    note: string | null;
    admin_name: string | null;
    paid_at: Date;
    createdAt: Date;
}) => ({ id: p.id, amount: p.amount, note: p.note, admin_name: p.admin_name, paid_at: p.paid_at, created_at: p.createdAt });

// ===================== ADMIN =====================

/** Barcha brendlar: ishlagan, to'langan, qarz (AKBW → brend) */
export const adminPayoutSummary = async (_req: Request, res: Response, next: NextFunction) => {
    try {
        const [factories, { sales, paid }] = await Promise.all([
            prisma.factories.findMany({
                select: {
                    id: true,
                    name: true,
                    logo: true,
                    phone: true,
                    status: true,
                    bank_name: true,
                    bank_account: true,
                    bank_mfo: true,
                    bank_inn: true,
                    commission_percent: true,
                },
                orderBy: { id: "asc" },
            }),
            getAllBalances(),
        ]);
        const data = factories
            .map((f) => {
                const p = paid.get(f.id);
                return {
                    ...f,
                    ...makeBalance(
                        sales.get(f.id)?.earned ?? 0,
                        sales.get(f.id)?.commission ?? 0,
                        f.commission_percent,
                        p?.paid ?? 0,
                    ),
                    last_payout_at: p?.last ?? null,
                };
            })
            .sort((a, b) => b.debt - a.debt || b.earned - a.earned);
        const totals = data.reduce(
            (t, f) => ({
                earned: t.earned + f.earned,
                commission: t.commission + f.commission,
                net: t.net + f.net,
                paid: t.paid + f.paid,
                debt: t.debt + Math.max(0, f.debt),
            }),
            { earned: 0, commission: 0, net: 0, paid: 0, debt: 0 },
        );
        return res.json({ ok: true, data, totals });
    } catch (error) {
        next(error);
    }
};

/** Bitta brend: balans + to'lovlar tarixi */
export const adminFactoryPayouts = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const id = Number(req.params.id);
        const factory = await prisma.factories.findUnique({
            where: { id },
            select: {
                id: true,
                name: true,
                logo: true,
                phone: true,
                bank_name: true,
                bank_account: true,
                bank_mfo: true,
                bank_inn: true,
                commission_percent: true,
            },
        });
        if (!factory) return res.status(404).json({ ok: false, message: "Brend topilmadi" });
        const [balance, payouts] = await Promise.all([
            getFactoryBalance(id),
            prisma.factoryPayouts.findMany({ where: { factory_id: id }, orderBy: { paid_at: "desc" } }),
        ]);
        return res.json({ ok: true, factory, balance, payouts: payouts.map(shapePayout) });
    } catch (error) {
        next(error);
    }
};

/** To'lov kiritish: AKBW brendga pul o'tkazdi → qarz kamayadi */
export const adminCreatePayout = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const id = Number(req.params.id);
        const amount = Math.round(Number(req.body?.amount));
        const note = typeof req.body?.note === "string" ? req.body.note.trim().slice(0, 300) || null : null;
        const paidAtRaw = req.body?.paid_at ? new Date(req.body.paid_at) : new Date();
        const paid_at = isNaN(paidAtRaw.getTime()) || paidAtRaw > new Date() ? new Date() : paidAtRaw;

        if (!Number.isFinite(amount) || amount <= 0) {
            return res.status(400).json({ ok: false, message: "Summa musbat son bölishi kerak" });
        }
        const factory = await prisma.factories.findUnique({ where: { id }, select: { id: true, name: true } });
        if (!factory) return res.status(404).json({ ok: false, message: "Brend topilmadi" });

        const balance = await getFactoryBalance(id);
        if (amount > balance.debt) {
            return res.status(400).json({
                ok: false,
                message: `Summa qarzdan katta. Hozirgi qarz: ${fmt(Math.max(0, balance.debt))} söm`,
                balance,
            });
        }

        const admin = (req as any).admin as { id: number; name?: string; lastName?: string } | undefined;
        const payout = await prisma.factoryPayouts.create({
            data: {
                factory_id: id,
                amount,
                note,
                paid_at,
                admin_id: admin?.id ?? null,
                admin_name: admin ? [admin.name, admin.lastName].filter(Boolean).join(" ") : null,
            },
        });
        const after = { ...balance, paid: balance.paid + amount, debt: balance.debt - amount };

        // brendga xabar: kabinet + HST bot (fonda)
        const body = `${fmt(amount)} söm ötkazildi. Qolgan balans: ${fmt(after.debt)} söm`;
        void addFactoryNotification(id, { type: "PAYOUT", title: "AKBW tölov ötkazdi", body, link: "/payouts" });
        void sendToFactoryTelegram(
            id,
            `💸 AKBW tölov ötkazdi\n\nSumma: ${fmt(amount)} söm${note ? `\nIzoh: ${note}` : ""}\nQolgan balans: ${fmt(after.debt)} söm`,
        );

        return res.status(201).json({ ok: true, message: "Tölov saqlandi", payout: shapePayout(payout), balance: after });
    } catch (error) {
        next(error);
    }
};

/** Xato kiritilgan to'lovni o'chirish (qarz qaytib oshadi) */
export const adminDeletePayout = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const pid = Number(req.params.payoutId);
        const p = await prisma.factoryPayouts.findUnique({ where: { id: pid } });
        if (!p) return res.status(404).json({ ok: false, message: "Tölov topilmadi" });
        await prisma.factoryPayouts.delete({ where: { id: pid } });
        const balance = await getFactoryBalance(p.factory_id);
        return res.json({ ok: true, message: "Tölov öçirildi", balance });
    } catch (error) {
        next(error);
    }
};

// ===================== BREND KABINETI =====================

/** Brend: balans va to'langanlar tarixi */
export const myPayouts = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const id = Number((req as any).factoryId ?? req.user);
        const [balance, payouts] = await Promise.all([
            getFactoryBalance(id),
            prisma.factoryPayouts.findMany({ where: { factory_id: id }, orderBy: { paid_at: "desc" } }),
        ]);
        return res.json({
            ok: true,
            balance,
            payouts: payouts.map((p) => ({ id: p.id, amount: p.amount, note: p.note, paid_at: p.paid_at })),
        });
    } catch (error) {
        next(error);
    }
};
