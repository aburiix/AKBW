import Joi from "joi";

const year = new Date().getFullYear();
const cm = (min: number, max: number) => Joi.number().integer().min(min).max(max).allow(null);

/** «Oilam» a'zosi maydonlari (yaratish va tahrir uchun umumiy) */
const fields = {
    name: Joi.string().trim().min(1).max(40),
    relation: Joi.string().valid("SPOUSE", "CHILD", "PARENT", "OTHER").allow(null),
    gender: Joi.string().valid("FEMALE", "MALE"),
    birth_year: Joi.number().integer().min(1920).max(year).allow(null),
    birth_month: Joi.number().integer().min(1).max(12).allow(null),
    height_cm: cm(40, 230),
    chest_cm: cm(30, 200),
    waist_cm: cm(30, 200),
    hips_cm: cm(30, 200),
    clothing_size: Joi.string().trim().max(10).allow(null, ""),
    shoe_size: Joi.string().trim().pattern(/^\d{1,2}([.,]5)?$/).allow(null, ""),
};

/** POST /api/user/me/family — o'zi uchun (is_self) yil majburiy emas: profildan olinadi */
export const createFamilyMemberSchema = Joi.object({
    ...fields,
    is_self: Joi.boolean().default(false),
    name: fields.name.required(),
    gender: fields.gender.required(),
    birth_year: fields.birth_year.when("is_self", { is: true, otherwise: Joi.required().invalid(null) }),
});

/** PUT /api/user/me/family/:id — hammasi ixtiyoriy */
export const updateFamilyMemberSchema = Joi.object(fields).min(1);
