import express from "express";
import path from "path";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import rateLimit from "express-rate-limit";
import { config } from "./config";
import { apiRouter } from "./routes/api";
import { adminRouter } from "./routes/admin";
import { uploadRouter } from "./routes/upload";

export function createApp() {
  const app = express();

  app.set("trust proxy", 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
      contentSecurityPolicy: false,
    })
  );
  app.use(
    cors({
      origin: config.frontendUrl,
      credentials: true,
    })
  );
  app.use(compression());
  app.use(express.json({ limit: "32kb" }));

  app.use(
    "/uploads",
    express.static(path.join(process.cwd(), "uploads"), {
      maxAge: "1d",
      fallthrough: false,
    })
  );

  app.use(
    rateLimit({
      windowMs: config.rateLimitWindowMs,
      max: config.rateLimitMax,
      standardHeaders: true,
      legacyHeaders: false,
    })
  );

  app.get("/", (_req, res) => {
    res.json({ name: "AnonConnect API", status: "ok" });
  });

  app.use("/api", apiRouter);
  app.use("/api/admin", adminRouter);
  app.use("/api/upload", uploadRouter);

  app.use(
    (
      err: Error,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      console.error(err);
      const msg = err.message?.includes("Only images")
        ? err.message
        : err.message?.includes("File too large")
          ? "Image must be under 2MB"
          : "Internal server error";
      res.status(500).json({ error: msg });
    }
  );

  return app;
}
