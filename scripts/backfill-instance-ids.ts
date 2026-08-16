/**
 * Backfill instanceId for existing parts that don't have one yet.
 *
 * Usage:
 *   bun run scripts/backfill-instance-ids.ts
 *
 * What it does:
 * - Fetches all parts without an instanceId
 * - Generates an instanceId from each part's existing attributes
 * - Updates the row in place
 * - Reports results: updated, skipped (already has one), errors
 *
 * Safe to run multiple times — only parts with a null instanceId are touched.
 */

import { db, schema } from "../lib/db";
import { isNull } from "drizzle-orm";
import { generateInstanceId } from "../lib/instance-id";

async function main() {
  console.log("Backfilling instance IDs for existing parts…\n");

  // Fetch all parts without an instanceId
  const parts = await db
    .select()
    .from(schema.parts)
    .where(isNull(schema.parts.instanceId));

  console.log(`Found ${parts.length} parts without an instanceId.\n`);

  let updated = 0;
  let skipped = 0;
  const errors: string[] = [];

  for (const part of parts) {
    try {
      const instanceId = generateInstanceId({
        partName: part.name,
        jobNumber: part.jobNumber,
        width: part.width,
        length: part.length,
        thickness: part.thickness,
        brand: part.brand,
        color: part.color,
      });

      if (!instanceId) {
        console.warn(`  [SKIP] ${part.sku} — could not generate instanceId (no partName?)`);
        skipped++;
        continue;
      }

      // Handle potential uniqueness conflicts by appending the internal UUID suffix
      let finalInstanceId = instanceId;
      const { eq } = await import("drizzle-orm");
      const conflict = await db
        .select({ id: schema.parts.id })
        .from(schema.parts)
        .where(eq(schema.parts.instanceId, instanceId))
        .limit(1);

      if (conflict.length > 0 && conflict[0].id !== part.id) {
        // Append a short suffix from the UUID to make it unique
        finalInstanceId = `${instanceId}_${part.id.slice(0, 6)}`;
        console.warn(`  [DEDUP] ${part.sku} → ${finalInstanceId} (collision resolved)`);
      }

      await db
        .update(schema.parts)
        .set({ instanceId: finalInstanceId })
        .where(eq(schema.parts.id, part.id));

      console.log(`  [OK] ${part.sku} → ${finalInstanceId}`);
      updated++;
    } catch (err) {
      const msg = `${part.sku}: ${err instanceof Error ? err.message : String(err)}`;
      console.error(`  [ERR] ${msg}`);
      errors.push(msg);
    }
  }

  console.log("\n── Summary ──────────────────────────────");
  console.log(`  Updated : ${updated}`);
  console.log(`  Skipped : ${skipped}`);
  console.log(`  Errors  : ${errors.length}`);
  if (errors.length > 0) {
    console.log("\nErrors:");
    errors.forEach((e) => console.log(`  • ${e}`));
  }
  console.log("─────────────────────────────────────────\n");
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
