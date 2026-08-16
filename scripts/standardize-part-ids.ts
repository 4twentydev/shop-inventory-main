import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import * as schema from "../drizzle/schema";
import { config } from "dotenv";

// Load .env.local
config({ path: ".env.local" });

function stripSpaces(val: string): string {
  return val.replace(/\s+/g, "");
}

function formatNum(val: number): string {
  return Number.isInteger(val) ? String(Math.round(val)) : String(val);
}

// Extrusion category names (new + legacy)
const EXTRUSION_CATEGORIES = [
  "PER_EXT",
  "DRY_EXT",
  "WET_EXT",
  "SRS_EXT",
  "CLIP_EXT",
  "OTHER_EXT",
  "HPL_EXT",
  "FC_EXT",
  // Legacy names
  "PER Extrusions",
  "DRY Extrusions",
  "WET Extrusions",
  "SRS Extrusions",
  "OTHER Extrusions",
  "WET",
  "SRS",
  "SPL_EXT",
];

/**
 * Generate the standardized Part_ID for a part based on its category and fields.
 *
 * Formats match the receiving section auto-generation logic:
 *   ACM:        ACM_{partName}_{jobNumber}_{sizeW}_{sizeL}_{brand}_{color}
 *   SPL:        SPL_{partName}_{jobNumber}_{sizeW}_{sizeL}_{thickness}_{color}
 *   HPL:        HPL_{partName}_{jobNumber}_{sizeW}_{sizeL}_{thickness}_{color}
 *   Extrusions: {partName}_{color}  (e.g. PERR_Mill)
 */
function buildStandardId(part: typeof schema.parts.$inferSelect): string | null {
  const { category, jobNumber, width, length, thickness, brand, color, name: partName } = part;

  if (!category) return null;

  if (EXTRUSION_CATEGORIES.includes(category)) {
    // partName_color e.g. PERR_Mill
    const profile = partName ? stripSpaces(partName) : null;
    const c = color ? stripSpaces(color) : null;
    const segments = [profile, c].filter(Boolean);
    return segments.length >= 1 ? segments.join("_") : null;
  }

  switch (category) {
    case "ACM_SHT": {
      const segments = [
        "ACM",
        partName ? stripSpaces(partName) : null,
        jobNumber || null,
        width != null ? formatNum(width) : null,
        length != null ? formatNum(length) : null,
        brand ? stripSpaces(brand) : null,
        color ? stripSpaces(color) : null,
      ].filter(Boolean);
      return segments.length >= 2 ? segments.join("_") : null;
    }

    case "FC_SHT": {
      const segments = [
        "SPL",
        partName ? stripSpaces(partName) : null,
        jobNumber || null,
        width != null ? formatNum(width) : null,
        length != null ? formatNum(length) : null,
        thickness != null ? formatNum(thickness) : null,
        color ? stripSpaces(color) : null,
      ].filter(Boolean);
      return segments.length >= 2 ? segments.join("_") : null;
    }

    case "HPL_SHT": {
      const segments = [
        "HPL",
        partName ? stripSpaces(partName) : null,
        jobNumber || null,
        width != null ? formatNum(width) : null,
        length != null ? formatNum(length) : null,
        thickness != null ? formatNum(thickness) : null,
        color ? stripSpaces(color) : null,
      ].filter(Boolean);
      return segments.length >= 2 ? segments.join("_") : null;
    }

    default:
      // Rivet, Misc, legacy "Extrusion" (singular), etc. — leave unchanged
      return null;
  }
}

async function standardizePartIds() {
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL environment variable is required");
    console.error("Make sure .env.local is present with DATABASE_URL set.");
    process.exit(1);
  }

  const sql = postgres(process.env.DATABASE_URL);
  const db = drizzle(sql, { schema });

  const targetCategories = [
    "ACM_SHT", "FC_SHT", "HPL_SHT",
    "PER_EXT", "DRY_EXT", "WET_EXT", "SRS_EXT", "CLIP_EXT", "OTHER_EXT", "HPL_EXT", "FC_EXT",
    // Legacy values
    "ACM", "SPL", "HPL", "WET", "SRS", "SPL_EXT",
    // Legacy names
    "PER Extrusions", "DRY Extrusions", "WET Extrusions", "SRS Extrusions", "OTHER Extrusions",
  ];

  console.log("Standardize Part IDs");
  console.log("====================\n");
  console.log("Target categories:", targetCategories.join(", "));
  console.log("Formats:");
  console.log("  ACM:           ACM_{partName}_{jobNumber}_{width}_{length}_{brand}_{color}");
  console.log("  SPL:           SPL_{partName}_{jobNumber}_{width}_{length}_{thickness}_{color}");
  console.log("  HPL:           HPL_{partName}_{jobNumber}_{width}_{length}_{thickness}_{color}");
  console.log("  * Extrusions:  {partName}_{color}  (e.g. PERR_Mill)");
  console.log();

  // Fetch all parts
  const allParts = await db.select().from(schema.parts);
  console.log(`Found ${allParts.length} total parts in database.\n`);

  let updated = 0;
  let skipped = 0;
  let unchanged = 0;
  const errors: string[] = [];
  const changes: { old: string; new: string; category: string }[] = [];

  // Track new IDs to detect duplicates within this run
  const usedIds = new Set<string>();

  // Pre-populate with all existing part IDs that won't be changed
  for (const part of allParts) {
    if (!targetCategories.includes(part.category || "")) {
      usedIds.add(part.sku);
    }
  }

  for (const part of allParts) {
    if (!targetCategories.includes(part.category || "")) {
      continue;
    }

    const newId = buildStandardId(part);

    if (!newId) {
      skipped++;
      console.log(`  SKIP: "${part.sku}" (${part.category}) — insufficient data to generate ID`);
      continue;
    }

    if (newId === part.sku) {
      unchanged++;
      usedIds.add(newId);
      continue;
    }

    // Check for duplicates
    if (usedIds.has(newId)) {
      skipped++;
      errors.push(`DUPLICATE: "${part.sku}" → "${newId}" conflicts with existing ID`);
      console.log(`  DUPLICATE: "${part.sku}" → "${newId}" — skipping`);
      continue;
    }

    try {
      await db
        .update(schema.parts)
        .set({ sku: newId })
        .where(eq(schema.parts.id, part.id));

      usedIds.add(newId);
      changes.push({ old: part.sku, new: newId, category: part.category! });
      updated++;
      console.log(`  OK: "${part.sku}" → "${newId}"`);
    } catch (err) {
      const msg = `ERROR updating "${part.sku}" → "${newId}": ${err instanceof Error ? err.message : String(err)}`;
      errors.push(msg);
      console.log(`  ${msg}`);
    }
  }

  console.log("\n=== Summary ===");
  console.log(`Updated:   ${updated}`);
  console.log(`Unchanged: ${unchanged}`);
  console.log(`Skipped:   ${skipped}`);
  if (errors.length > 0) {
    console.log(`\nErrors (${errors.length}):`);
    errors.forEach((e) => console.log(`  - ${e}`));
  }
  if (changes.length > 0) {
    console.log(`\nAll changes:`);
    for (const c of changes) {
      console.log(`  [${c.category}] "${c.old}" → "${c.new}"`);
    }
  }
}

standardizePartIds();
