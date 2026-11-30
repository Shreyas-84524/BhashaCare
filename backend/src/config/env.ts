import path from "node:path";
import dotenv from "dotenv";

dotenv.config();

const nodeEnv = process.env.NODE_ENV ?? "development";

export const env = {
  nodeEnv,
  isProduction: nodeEnv === "production",
  port: Number(process.env.PORT ?? 4000),
  frontendOrigin: process.env.FRONTEND_ORIGIN ?? "http://localhost:3000",
  jwtSecret: process.env.JWT_SECRET ?? "bhashacare-dev-jwt-secret-change-in-production",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "7d",
  dbPath: path.resolve(process.cwd(), process.env.DB_PATH ?? "./data/bhashacare.db"),
  demoMode: (process.env.DEMO_MODE ?? (nodeEnv === "production" ? "false" : "true")).toLowerCase() === "true",
  geminiApiKey: process.env.GEMINI_API_KEY?.trim() ?? "",
};
