import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { seedDatabase } from "./db/seed.js";
import { errorHandler, notFoundHandler } from "./middleware/error.js";
import aiRoutes from "./routes/ai.routes.js";
import appointmentsRoutes from "./routes/appointments.routes.js";
import authRoutes from "./routes/auth.routes.js";
import consultationsRoutes from "./routes/consultations.routes.js";
import doctorsRoutes from "./routes/doctors.routes.js";
import dosesRoutes from "./routes/doses.routes.js";
import historyRoutes from "./routes/history.routes.js";
import notificationsRoutes from "./routes/notifications.routes.js";
import padRoutes from "./routes/pad.routes.js";
import prescriptionsRoutes from "./routes/prescriptions.routes.js";
import stateRoutes from "./routes/state.routes.js";

// Ensure schema exists and demo data is populated on cold start (idempotent)
seedDatabase({ reset: false });

const allowedOrigins = env.frontendOrigin
  .split(",")
  .map(o => o.trim())
  .filter(Boolean);

export const app = express();

app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(
  cors({
    origin(origin, callback) {
      if (!origin) {
        callback(null, true);
        return;
      }
      if (allowedOrigins.includes(origin) || allowedOrigins.includes("*")) {
        callback(null, true);
        return;
      }
      if (process.env.ALLOW_VERCEL_PREVIEWS === "true" && /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin)) {
        callback(null, true);
        return;
      }
      if (!env.isProduction && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error(`Origin ${origin} is not allowed by CORS.`));
    },
    credentials: true,
  }),
);
app.use(cookieParser());
app.use(express.json({ limit: "10mb" }));

app.get("/api/health", (_req, res) => {
  res.status(200).json({
    ok: true,
    service: "bhashacare-backend",
    demoMode: env.demoMode,
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/appointments", appointmentsRoutes);
app.use("/api", stateRoutes);
app.use("/api", doctorsRoutes);
app.use("/api", dosesRoutes);
app.use("/api", notificationsRoutes);
app.use("/api", prescriptionsRoutes);
app.use("/api", historyRoutes);
app.use("/api", consultationsRoutes);
app.use("/api", padRoutes);
app.use("/api", aiRoutes);

app.use(notFoundHandler);
app.use(errorHandler);
