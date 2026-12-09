import Joi from "joi";

const factoryCreateValidator = Joi.object({
    name: Joi.string().required(),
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