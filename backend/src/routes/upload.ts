import path from "path";
import fs from "fs";
import multer from "multer";
import { Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { prisma } from "../lib/prisma";
import { banCheck } from "../middleware/auth";

const uploadDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().slice(0, 8);
    const safe =
      [".jpg", ".jpeg", ".png", ".gif", ".webp"].includes(ext) ? ext : ".jpg";
    cb(null, `${uuidv4()}${safe}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 }, // 2MB — shared hosting friendly
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith("image/")) {
      cb(new Error("Only images are allowed"));
      return;
    }
    cb(null, true);
  },
});

export const uploadRouter = Router();
uploadRouter.use(banCheck);

uploadRouter.post("/", upload.single("file"), async (req, res) => {
  try {
    const sessionId = String(req.body?.sessionId || req.headers["x-session-id"] || "");
    if (!sessionId) {
      return res.status(400).json({ error: "sessionId required" });
    }
    const user = await prisma.user.findUnique({ where: { sessionId } });
    if (!user || user.isBanned) {
      return res.status(403).json({ error: "Forbidden" });
    }
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    const url = `/uploads/${req.file.filename}`;
    res.json({
      ok: true,
      url,
      type: "image",
      size: req.file.size,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Upload failed" });
  }
});
