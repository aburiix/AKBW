import Joi from "joi";

const LEVELS = ["DIRECTOR", "MANAGER", "WORKER"];
const loginRule = Joi.string().trim().lowercase().pattern(/^[a-z0-9_.-]{3,32}$/).messages({
    "string.pattern.base": "Login: 3–32 ta lotin harf, raqam, nuqta, _ yoki -",
});

const createRoleSchema = Joi.object({
    name: Joi.string().trim().min(2).max(50).required(),
    lastName: Joi.string().trim().min(1).max(50).required(),
    phone: Joi.string().trim().pattern(/^\+?\d{9,15}$/).required().messages({ "string.pattern.base": "Telefon raqami notöğri" }),
    password: Joi.string().min(8).max(72).required().messages({ "string.min": "Parol kamida 8 ta belgi bölsin" }),
    level: Joi.string().valid(...LEVELS).required(),
    permissions: Joi.array().items(Joi.string()).default([]),
    login: loginRule.optional(),
});

const updateStaffSchema = Joi.object({
    name: Joi.string().trim().min(2).max(50),
    lastName: Joi.string().trim().min(1).max(50),
    phone: Joi.string().trim().pattern(/^\+?\d{9,15}$/).messages({ "string.pattern.base": "Telefon raqami notöğri" }),
    password: Joi.string().min(8).max(72).allow("").messages({ "string.min": "Parol kamida 8 ta belgi bölsin" }),
    level: Joi.string().valid(...LEVELS),
    permissions: Joi.array().items(Joi.string()),
    login: loginRule,
});

const adminLoginSchema = Joi.object({
    phone: Joi.string().required(),
    password: Joi.string().required(),
});

export { createRoleSchema, adminLoginSchema, updateStaffSchema };
