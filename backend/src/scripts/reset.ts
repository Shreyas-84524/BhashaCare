import { env } from "../config/env.js";
import { seedDatabase } from "../db/seed.js";

if (env.isProduction && !env.demoMode) {
  console.error("Refusing to reset database in production mode without DEMO_MODE=true.");
  process.exit(1);
}

seedDatabase({ reset: true });
console.log("Database reset and reseeded cleanly with BhashaCare demo data.");
