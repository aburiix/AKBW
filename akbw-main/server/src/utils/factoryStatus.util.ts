import { prisma } from "../db/client.js";

/**
 * Brend (Factories) kabinetidan foydalanishi mumkinmi — faqat ACTIVE.
 * Admin brendni bloklasa yoki rad etsa, eski token ham ishlamay qoladi.
 * Har so'rovda bazaga bormaslik uchun 30 soniyalik kesh; admin holatni o'zgartirsa kesh darhol tozalanadi.
 */
const TTL_MS = 30_000;
const cache = new Map<number, { active: boolean; changedAt: number; at: number }>();

/**
 * @param iat token berilgan vaqt (soniya). Parol keyinroq almashtirilgan bo'lsa — token eskirgan.
 */
export async function isFactoryActive(id: number, iat?: number): Promise<boolean> {
    if (!Number.isInteger(id) || id <= 0) return false;
    let hit = cache.get(id);
    if (!hit || Date.now() - hit.at >= TTL_MS) {
        const f = await prisma.factories.findUnique({ where: { id }, select: { status: true, password_changed_at: true } });
        hit = { active: f?.status === "ACTIVE", changedAt: f?.password_changed_at?.getTime() ?? 0, at: Date.now() };
        cache.set(id, hit);
    }
    if (!hit.active) return false;
    if (iat !== undefined && hit.changedAt && Math.floor(hit.changedAt / 1000) > iat) return false;
    return true;
}

export function forgetFactoryStatus(id: number) {
    cache.delete(id);
}

/** Kirishda ko'rsatiladigan sabab (ACTIVE bo'lmasa) */
export function factoryStatusMessage(status: string, reason?: string | null): string {
    switch (status) {
        case "PENDING":
            return "Arizangiz ko'rib chiqilmoqda. Admin tasdiqlagach kabinetga kirishingiz mumkin.";
        case "REJECTED":
            return `Arizangiz rad etildi${reason ? `: ${reason}` : ""}. Savollar bo'lsa, AKBW bilan bog'laning.`;
        case "BLOCKED":
            return `Hisobingiz bloklangan${reason ? `: ${reason}` : ""}. AKBW bilan bog'laning.`;
        default:
            return "Hisobingiz faol emas.";
    }
}
