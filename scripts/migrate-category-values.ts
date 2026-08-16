/**
 * Database migration: Rename category values to new standardized format.
 *
 * Changes:
 *   SRS      → SRS_EXT
 *   WET      → WET_EXT
 *   SPL_EXT  → FC_EXT
 *   ACM      → ACM_SHT
 *   SPL      → FC_SHT
 *   HPL      → HPL_SHT
 *
 * Run with: bun run scripts/migrate-category-values.ts
 */
import { config } from "dotenv";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq, sql } from "drizzle-orm";
import * as schema from "../drizzle/schema";

config({ path: ".env.local" });

const RENAMES: [string, string][] = [
  ["SRS", "SRS_EXT"],
  ["WET", "WET_EXT"],
  ["SPL_EXT", "FC_EXT"],
  ["ACM", "ACM_SHT"],
  ["SPL", "FC_SHT"],
  ["HPL", "HPL_SHT"],
];

async function migrateCategories() {
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL environment variable is required");
    process.exit(1);
  }

  const sqlConn = postgres(process.env.DATABASE_URL);
  const db = drizzle(sqlConn, { schema });

  console.log("Category Value Migration");
  console.log("========================\n");

  for (const [oldVal, newVal] of RENAMES) {
    const result = await db
      .update(schema.parts)
      .set({ category: newVal })
      .where(eq(schema.parts.category, oldVal));

    // Count affected rows by querying
    const count = await db
      .select({ count: sql<number>`count(*)` })
      .from(schema.parts)
      .where(eq(schema.parts.category, newVal));

    console.log(`  ${oldVal} → ${newVal}: updated (now ${count[0]?.count ?? 0} total with new value)`);
  }

  console.log("\nMigration complete.");
  await sqlConn.end();
}

migrateCategories().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
