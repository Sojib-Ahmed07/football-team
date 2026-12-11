/**
 * Adds 14 sample players so you can try the team maker straight away.
 * Run: npm run db:seed   (safe to skip if you'd rather add your own players)
 */
import { config } from "dotenv";
import { neon, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { players, type NewPlayer } from "./schema";

config({ path: ".env.local" });
config();

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is missing in .env.local");

if (process.env.NEON_FETCH_ENDPOINT) neonConfig.fetchEndpoint = process.env.NEON_FETCH_ENDPOINT;
const db = drizzle(neon(url));

const sample: NewPlayer[] = [
  { name: "Rakib", rating: 8.5, position: "FWD" },
  { name: "Sami", rating: 7, position: "GK" },
  { name: "Tanvir", rating: 6, position: "GK" },
  { name: "Arif", rating: 7.5, position: "MID" },
  { name: "Nayeem", rating: 6.5, position: "DEF" },
  { name: "Fahim", rating: 5.5, position: "DEF" },
  { name: "Shuvo", rating: 8, position: "MID" },
  { name: "Imran", rating: 5, position: "FWD" },
  { name: "Mahin", rating: 6, position: "MID" },
  { name: "Rafi", rating: 4.5, position: "DEF" },
  { name: "Zubair", rating: 7, position: "FWD" },
  { name: "Hasan", rating: 5, position: "MID" },
  { name: "Tamim", rating: 6.5, position: "DEF" },
  { name: "Nabil", rating: 4, position: "MID" },
];

async function main() {
  await db.insert(players).values(sample);
  console.log(`Seeded ${sample.length} players.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
