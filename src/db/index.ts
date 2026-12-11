import "server-only";
import { neon, neonConfig } from "@neondatabase/serverless";
import { drizzle, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import * as schema from "./schema";

let instance: NeonHttpDatabase<typeof schema> | null = null;

/** Lazily connect so `next build` works without a database. */
export function getDb() {
  if (!instance) {
    const url = process.env.DATABASE_URL;
    if (!url) {
      throw new Error("DATABASE_URL is missing. Copy .env.example to .env.local and paste your Neon URL.");
    }
    // Optional: point the driver at a local Neon-compatible HTTP proxy (for offline testing).
    if (process.env.NEON_FETCH_ENDPOINT) neonConfig.fetchEndpoint = process.env.NEON_FETCH_ENDPOINT;
    instance = drizzle(neon(url), { schema });
  }
  return instance;
}

export { schema };
