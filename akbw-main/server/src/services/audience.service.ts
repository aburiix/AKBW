import { prisma } from "../db/client.js";
import { inferAudience, sortAges, type AgeGroup, type Gender } from "../utils/audience.util.js";

/**
 * Mahsulotni saqlashda «kim uchun» maydonlari: yuborilgani ustun; yuborilmagan bo'lsa — kategoriyadan taxmin.
 * given.gender === undefined — yuborilmagan; null — ataylab «belgilanmagan».
 */
export async function resolveAudience(
    categoryIds: number[],
    given: { gender?: Gender | null; age_groups?: string[] },
): Promise<{ gender: Gender | null; age_groups: AgeGroup[] }> {
    const needInfer = given.gender === undefined || !given.age_groups?.length;
    let inferred: { gender: Gender | null; age_groups: AgeGroup[] } = { gender: null, age_groups: [] };
    if (needInfer && categoryIds.length) {
        const cats = await prisma.categories.findMany({
            where: { id: { in: categoryIds } },
            select: {
                translations: { where: { lang: "uz" }, select: { name: true } },
                parent: { select: { translations: { where: { lang: "uz" }, select: { name: true } } } },
            },
        });
        inferred = inferAudience(
            cats.map((c) => ({ name: c.translations[0]?.name ?? "", parentName: c.parent?.translations[0]?.name ?? null })),
        );
    }
    return {
        gender: given.gender !== undefined ? given.gender : inferred.gender,
        age_groups: given.age_groups?.length ? sortAges(given.age_groups) : inferred.age_groups,
    };
}
