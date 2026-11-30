import { seedDatabase } from "../db/seed.js";

const result = seedDatabase({ reset: false });
console.log(result.seeded ? "Database seeded with BhashaCare demo data." : "Database already populated (skipped duplicate seed).");
