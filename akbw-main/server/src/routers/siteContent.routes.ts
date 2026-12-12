import { Router } from "express";
import type { NextFunction, Request, Response } from "express";
import { checkAdmins } from "../middleware/admin.middleware.js";
import fs from "fs";
import path from "path";
import multer from "multer";
import { LIMITS, getHomeIntro, setHomeIntro, setHomeIntroImage } from "../services/siteContent.service.js";
import { PngError, prepareCutoutPng } from "../utils/pngAlpha.js";

const router = Router();
const wrap =
  (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) =>
    fn(req, res).catch(next);

/** Ommaviy: sayt va ilova bosh sahifasi «AKBW haqida» paneli matnlari (bo'sh — standart matn) */
router.get(
  "/home-intro",
  wrap(async (_req, res) => {
    res.set("Cache-Control", "public, max-age=60");
    res.json({ ok: true, data: await getHomeIntro() });
  }),
);

/** Admin → Tizim → «AKBW haqida»: matnlarni saqlash */
router.get(
  "/admin/home-intro",
  checkAdmins,
  wrap(async (_req, res) => {
    res.json({ ok: true, data: await getHomeIntro(), limits: LIMITS });
  }),
);
router.put(
  "/admin/home-intro",
  checkAdmins,
  wrap(async (req, res) => {
    res.json({ ok: true, data: await setHomeIntro(req.body) });
  }),
);

/** Juftlik örniga yangi rasm: faqat fonsiz PNG; şaffof çetlari qirqiladi — panelda eski rasm ölçamida turadi */
const pngUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const ok = file.mimetype === "image/png" && path.extname(file.originalname).toLowerCase() === ".png";
    if (ok) cb(null, true);
    else cb(new PngError("Faqat PNG rasm yuklang (fonsiz)"));
  },
});
router.post(
  "/admin/home-intro/image",
  checkAdmins,
  (req, res, next) =>
    pngUpload.single("image")(req, res, (err: unknown) => {
      if (!err) return next();
      const message =
        err instanceof PngError
          ? err.message
          : (err as { code?: string })?.code === "LIMIT_FILE_SIZE"
            ? "Rasm juda katta (eng ko'pi 8 MB)"
            : "Rasmni yuklab bo'lmadi";
      res.status(400).json({ ok: false, message });
    }),
  wrap(async (req, res) => {
    if (!req.file) return res.status(400).json({ ok: false, message: "Rasm tanlanmagan" });
    let out;
    try {
      out = prepareCutoutPng(req.file.buffer);
    } catch (e) {
      if (e instanceof PngError) return res.status(400).json({ ok: false, message: e.message });
      throw e;
    }
    const dir = path.join(process.cwd(), "uploads");
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const name = `home-intro-${Date.now()}-${Math.round(Math.random() * 1e6)}.png`;
    await fs.promises.writeFile(path.join(dir, name), out.png);
    const url = `https://${req.get("host")}/uploads/${name}`;
    const data = await setHomeIntroImage(url);
    res.json({ ok: true, data, width: out.width, height: out.height });
  }),
);

export default router;
