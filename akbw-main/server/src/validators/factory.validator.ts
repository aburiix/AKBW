import Joi from "joi";

const factoryCreateValidator = Joi.object({
    name: Joi.string().required(),
    // Faoliyat şakli majburiy (MChJ / YaTT / ÖÖBQ)
    legal_type: Joi.string().valid("MCHJ", "YATT", "JISMONIY").required().messages({ "any.required": "Faoliyat şaklini tanlang: MChJ, YaTT yoki ÖÖBQ" }),
    payment_type: Joi.string().valid('MONTH', 'THREEMONTH', 'SIXMONTH', 'YEAR').default('MONTH'),
    commission_percent: Joi.number().min(0).max(50).default(5),
    phone: Joi.string().required(),
    address: Joi.string().required(),
    bts_region_code: Joi.string().required(),
    bts_city_code: Joi.string().required(),
    bts_branch_code: Joi.string().required(),
    login: Joi.string().required(),
    password: Joi.string().required(),
    bank_name: Joi.string(),
    bank_account: Joi.string(),
    bank_mfo: Joi.string(),
    bank_inn: Joi.string(),
});

const factoryUpdateValidator = Joi.object({
    name: Joi.string().optional(),
    // turini özgartiriş mumkin, ammo bo'şatib bölmaydi
    legal_type: Joi.string().valid("MCHJ", "YATT", "JISMONIY").optional(),
    payment_type: Joi.string().valid('MONTH', 'THREEMONTH', 'SIXMONTH', 'YEAR').optional(),
    // AKBW komissiyasi, % (shartnoma 1-ilovasi)
    commission_percent: Joi.number().min(0).max(50).optional(),
    phone: Joi.string().optional(),
    address: Joi.string().optional(),
    bts_region_code: Joi.string().optional(),
    bts_city_code: Joi.string().optional(),
    bts_branch_code: Joi.string().optional(),
    login: Joi.string().optional(),
    password: Joi.string().allow('').optional(),
    // o'zi ro'yxatdan o'tgan brendda bank maydonlari bo'sh bo'lishi mumkin
    bank_name: Joi.string().allow("", null).optional(),
    bank_account: Joi.string().allow("", null).optional(),
    bank_mfo: Joi.string().allow("", null).optional(),
    bank_inn: Joi.string().allow("", null).optional(),
});


/** Brendning o'zi ro'yxatdan o'tishi (ochiq forma): BTS va bank rekvizitlari keyin to'ldiriladi */
const factorySelfRegisterValidator = Joi.object({
    name: Joi.string().trim().min(2).max(100).required(),
    phone: Joi.string().trim().pattern(/^\+?[0-9\s()-]{9,20}$/).required()
        .messages({ "string.pattern.base": "Telefon raqami noto'g'ri" }),
    address: Joi.string().trim().min(5).max(300),
    adress: Joi.string().trim().min(5).max(300), // eski forma nomi
    // Huquqiy shakl: har biriga o'z maydonlari
    legal_type: Joi.string().valid("MCHJ", "YATT", "JISMONIY").required()
        .messages({ "any.only": "Faoliyat şaklini tanlang: MÇJ, YATT yoki jismoniy şaxs", "any.required": "Faoliyat şaklini tanlang: MÇJ, YATT yoki jismoniy şaxs" }),
    // MChJ — korxona nomi; YATT / jismoniy shaxs — F.I.Sh.
    legal_name: Joi.string().trim().min(3).max(200).required()
        .messages({ "any.required": "Korxona nomi yoki F.I.Ş. ni yozing", "string.empty": "Korxona nomi yoki F.I.Ş. ni yozing", "string.min": "Korxona nomi yoki F.I.Ş. ni töliq yozing" }),
    director_name: Joi.when("legal_type", {
        is: "MCHJ",
        then: Joi.string().trim().min(5).max(200).required()
            .messages({ "any.required": "Direktor F.I.Ş. ni yozing", "string.empty": "Direktor F.I.Ş. ni yozing", "string.min": "Direktor F.I.Ş. ni töliq yozing" }),
        otherwise: Joi.any().strip(),
    }),
    // Jismoniy shaxs — huquqiy hujjati yo'q, pasport bilan ro'yxatdan o'tadi
    passport: Joi.when("legal_type", {
        is: "JISMONIY",
        then: Joi.string().trim().uppercase().replace(/\s+/g, "").pattern(/^[A-Z]{2}\d{7}$/).required()
            .messages({ "string.pattern.base": "Pasport seriya va raqami: 2 ta harf va 7 ta raqam (masalan AA1234567)", "any.required": "Pasport seriya va raqamini yozing", "string.empty": "Pasport seriya va raqamini yozing" }),
        otherwise: Joi.any().strip(),
    }),
    // Pasport ma'lumotlarini yig'ishga alohida rozilik — pasport maydoni yonida, majburiy
    accept_passport: Joi.when("legal_type", {
        is: "JISMONIY",
        then: Joi.boolean().valid(true).required()
            .messages({ "any.only": "Pasport ma'lumotlaringizni yiğiş va qayta işlaşga rozilik bering", "any.required": "Pasport ma'lumotlaringizni yiğiş va qayta işlaşga rozilik bering" }),
        otherwise: Joi.any().strip(),
    }),
    // Jismoniy shaxs faqat «o'zini o'zi band qilgan» maqomi bilan sota oladi (2026 yildan marketpleys savdosi ro'yxatda)
    self_employed: Joi.when("legal_type", {
        is: "JISMONIY",
        then: Joi.boolean().valid(true).required()
            .messages({ "any.only": "Sotiş uçun Soliq ilovasida «özini özi band qilgan» sifatida röyxatdan öting va buni belgilang", "any.required": "Sotiş uçun Soliq ilovasida «özini özi band qilgan» sifatida röyxatdan öting va buni belgilang" }),
        otherwise: Joi.any().strip(),
    }),
    // Shaxsga doir ma'lumotlarni qayta ishlashga alohida rozilik — majburiy
    accept_pd: Joi.boolean().valid(true).required()
        .messages({ "any.only": "Şaxsga doir ma'lumotlaringizni qayta işlaşga rozilik bering", "any.required": "Şaxsga doir ma'lumotlaringizni qayta işlaşga rozilik bering" }),
    // MChJ — STIR (9 raqam); YATT — STIR (9) yoki JShShIR (14); jismoniy shaxs — JShShIR (14)
    tax_id: Joi.when("legal_type", {
        switch: [
            { is: "MCHJ", then: Joi.string().trim().pattern(/^\d{9}$/).required().messages({ "string.pattern.base": "MÇJ STIR i 9 ta raqam bölsin", "any.required": "STIR ni yozing", "string.empty": "STIR ni yozing" }) },
            { is: "YATT", then: Joi.string().trim().pattern(/^(\d{9}|\d{14})$/).required().messages({ "string.pattern.base": "YATT STIR i 9 yoki JŞŞIR 14 ta raqam bölsin", "any.required": "STIR ni yozing", "string.empty": "STIR ni yozing" }) },
        ],
        otherwise: Joi.string().trim().pattern(/^\d{14}$/).required().messages({ "string.pattern.base": "JŞŞIR 14 ta raqam bölsin", "any.required": "JŞŞIR ni yozing", "string.empty": "JŞŞIR ni yozing" }),
    }),
    // oferta (hamkorlik shartlari) bilan tanishib rozi bo'lish — majburiy (aksept)
    accept_terms: Joi.boolean().valid(true).required()
        .messages({ "any.only": "Hamkorlik şartlari bilan tanişib, rozilik belgisini qöying", "any.required": "Hamkorlik şartlari bilan tanişib, rozilik belgisini qöying" }),
    terms_version: Joi.string().trim().max(40).allow(""),
    // login va parolni server beradi (SMS); eski formalar yuborsa — e'tiborsiz
    login: Joi.any().strip(),
    password: Joi.any().strip(),
    bank_name: Joi.string().trim().max(100).allow(""),
    bank_account: Joi.string().trim().pattern(/^\d{20}$/).allow("")
        .messages({ "string.pattern.base": "Hisob raqami 20 ta raqam bölsin" }),
    bank_mfo: Joi.string().trim().pattern(/^\d{5}$/).allow("")
        .messages({ "string.pattern.base": "MFO 5 ta raqam bölsin" }),
    bank_inn: Joi.string().trim().pattern(/^(\d{9}|\d{14})$/).allow("")
        .messages({ "string.pattern.base": "INN 9 yoki 14 raqam (JShShIR) bo'lsin" }),
}).or("address", "adress");

/** Admin: shartnoma (verifikatsiya) imzolangan / bekor */
const factoryContractValidator = Joi.object({
    signed: Joi.boolean().required(),
    number: Joi.string().trim().max(100).allow("").optional(),
    signed_at: Joi.date().iso().optional(),
});

/** Admin: arizani tasdiqlash / rad etish / bloklash */
const factoryStatusValidator = Joi.object({
    status: Joi.string().valid("PENDING", "ACTIVE", "REJECTED", "BLOCKED").required(),
    reason: Joi.string().trim().max(300).allow("").optional(),
});

/** Brend kabineti: o'z profilini tahrirlash (nom va login — faqat admin) */
const factoryProfileValidator = Joi.object({
    phone: Joi.string().trim().pattern(/^\+?[0-9\s()-]{9,20}$/)
        .messages({ "string.pattern.base": "Telefon raqami notoğri" }),
    address: Joi.string().trim().min(5).max(300),
    name: Joi.string().trim().min(2).max(100),
    logo: Joi.string().trim().uri({ scheme: ["http", "https"] }).max(500).allow(""),
    description: Joi.string().trim().max(1000).allow(""),
    bts_region_code: Joi.string().trim().pattern(/^\d{1,4}$/),
    bts_city_code: Joi.string().trim().pattern(/^\d{1,6}$/),
    bts_branch_code: Joi.string().trim().pattern(/^\d{1,8}$/),
    bank_name: Joi.string().trim().max(100).allow(""),
    bank_account: Joi.string().trim().pattern(/^\d{20}$/).allow("")
        .messages({ "string.pattern.base": "Hisob raqami 20 ta raqam bölsin" }),
    bank_mfo: Joi.string().trim().pattern(/^\d{5}$/).allow("")
        .messages({ "string.pattern.base": "MFO 5 ta raqam bölsin" }),
    bank_inn: Joi.string().trim().pattern(/^(\d{9}|\d{14})$/).allow("")
        .messages({ "string.pattern.base": "INN 9 yoki 14 raqam (JŞŞIR) bölsin" }),
    // bank rekvizitlari özgarsa — joriy parol majburiy (pul şu hisobga ötadi)
    current_password: Joi.string().max(72).allow(""),
}).and("bts_region_code", "bts_city_code", "bts_branch_code").min(1);

const factoryLoginChangeValidator = Joi.object({
    new_login: Joi.string().trim().lowercase().pattern(/^[a-z0-9_.-]{3,32}$/).required()
        .messages({ "string.pattern.base": "Login 3–32 belgi: lotin harflari, raqam, _ . -" }),
    current_password: Joi.string().max(72).required(),
});

const factoryPasswordValidator = Joi.object({
    current_password: Joi.string().max(72).required(),
    new_password: Joi.string().min(8).max(72).required()
        .messages({ "string.min": "Yangi parol kamida 8 belgi bölsin" }),
});

export {
    factoryProfileValidator,
    factoryPasswordValidator,
    factoryLoginChangeValidator,
    factoryCreateValidator,
    factoryUpdateValidator,
    factorySelfRegisterValidator,
    factoryStatusValidator,
    factoryContractValidator
};