import { Request, Response, NextFunction } from "express";
import { config } from "../config";
import { hashIp } from "../utils/security";
import { prisma } from "../lib/prisma";

export async function banCheck(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const ip =
      (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
      req.ip ||
      "unknown";
    const ipHash = hashIp(ip);
    const banned = await prisma.bannedIp.findUnique({ where: { ipHash } });
    if (banned) {
      return res.status(403).json({ error: "Access denied" });
    }
    next();
  } catch {
    next();
  }
}

export function adminAuth(req: Request, res: Response, next: NextFunction) {
  const key = req.headers["x-admin-secret"] || req.query.key;
  if (key !== config.adminSecret) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  next();
}
