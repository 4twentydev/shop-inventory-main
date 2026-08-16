import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import * as schema from "../drizzle/schema";
import * as XLSX from "xlsx";
import { config } from "dotenv";

// Load .env.local
config({ path: ".env.local" });

/**
 * Update categories for all parts to match the new category setup.
 *
 * Uses NEW_PARTS_LIST.xlsx as the canonical source of truth for partName → category.
 * Falls back to prefix-based pattern matching for parts not in the workbook.
 *
 * New categories:
 *   Extrusions: DRY_EXT, PER_EXT, SRS_EXT, WET_EXT, CLIP_EXT, OTHER_EXT, HPL_EXT, FC_EXT
 *   Sheets:     ACM_SHT, FC_SHT, HPL_SHT
 *   Other:      RIVET, MISC
 */

const VALID_CATEGORIES = [
  "DRY_EXT", "PER_EXT", "SRS_EXT", "WET_EXT", "CLIP_EXT", "OTHER_EXT", "HPL_EXT", "FC_EXT",
  "ACM_SHT", "FC_SHT", "HPL_SHT", "RIVET", "MISC",
];

interface WorkbookEntry {
  partName: string;
  category: string;
  color: string | null;
}

function readWorkbookMappings(filePath: string): WorkbookEntry[] {
  const workbook = XLSX.readFile(filePath);
  const entries: WorkbookEntry[] = [];

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

    for (const row of rows) {
      const partName = String(
        row["Part Name"] || row["Part_Name"] || row["part_name"] || ""
      ).trim();
      const category = String(
        row["Category"] || row["category"] || ""
      ).trim();

      if (!partName || !category) continue;

      const colorRaw = row["Color"] || row["color"];
      const color = colorRaw ? String(colorRaw).trim() : null;

      entries.push({ partName, category, color });
    }
  }

  return entries;
}

/**
 * Build partName → category lookup from the workbook.
 * First occurrence wins (matching seed-new-parts.ts behavior).
 */
function buildPartNameToCategoryMap(entries: WorkbookEntry[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const entry of entries) {
    const key = entry.partName.toUpperCase();
    if (!map.has(key)) {
      map.set(key, entry.category);
    }
  }
  return map;
}

/**
 * Prefix-based fallback for parts not found in the workbook.
 * Uses part name prefixes to infer the correct category.
 */
function inferCategoryFromPartName(partName: string): string | null {
  const upper = partName.toUpperCase();

  // Panel types (check before extrusion prefixes that might overlap)
  if (upper.startsWith("ACM_") || upper === "ACM") return "ACM_SHT";
  if (upper.startsWith("HPL_SHT") || upper === "HPL_SHT") return "HPL_SHT";
  if (upper.startsWith("SPL_SHT") || upper.startsWith("SPL_GRAVIAL") || upper.startsWith("SPL_PATINA")) return "FC_SHT";

  // Rivet / Misc
  if (upper.startsWith("RIVET") || upper === "RIVET") return "RIVET";
  if (upper.includes("GUSSET")) return "MISC";

  // Extrusion clips (check before general SPL/SRS prefixes)
  // CLIP parts: SPLCLP*, SPFISC*, TRECC, and SRS clip-specific names
  if (upper.startsWith("SPLCLP") || upper.startsWith("SPFISC")) return "CLIP_EXT";
  if (upper === "TRECC") return "CLIP_EXT";

  // SPL extrusions (SPLHAT, SPLZEE, SPLMAT, SPLJ, SPLWHAT)
  if (upper.startsWith("SPL") && !upper.startsWith("SPL_")) return "FC_EXT";

  // HPL extrusions (TR-prefix: TRJHVY, TRJLT, TRHAT, TRRAIL, TRMAT)
  if (upper.startsWith("TR") && !upper.startsWith("TRECC")) return "HPL_EXT";

  // PER extrusions
  if (upper.startsWith("PER")) return "PER_EXT";

  // DRY extrusions (RD prefix)
  if (upper.startsWith("RD")) return "DRY_EXT";

  // WET extrusions (RRW prefix)
  if (upper.startsWith("RRW")) return "WET_EXT";

  // SRS extrusions (SRS prefix - not already matched as clips above)
  if (upper.startsWith("SRS")) return "SRS_EXT";

  // OTHER extrusions (single-letter or generic names)
  const otherExtNames = ["S", "HA", "SH", "Z", "TM", "SWB", "SWT", "FTM-ACM", "PARTITION", "ZEE", "EXTRCLP", "PP1", "TUBE"];
  if (otherExtNames.includes(upper)) return "OTHER_EXT";

  return null;
}

async function updateCategories() {
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL environment variable is required");
    process.exit(1);
  }

  const sqlConn = postgres(process.env.DATABASE_URL);
  const db = drizzle(sqlConn, { schema });

  // Read workbook mappings
  const filePath = "data/NEW_PARTS_LIST.xlsx";
  console.log(`Reading workbook: ${filePath}`);
  const entries = readWorkbookMappings(filePath);
  console.log(`Parsed ${entries.length} entries from workbook.\n`);

  const partNameToCategory = buildPartNameToCategoryMap(entries);
  console.log(`Built lookup with ${partNameToCategory.size} unique part name → category mappings.\n`);

  // Fetch all parts from DB
  const allParts = await db.select().from(schema.parts);
  console.log(`Found ${allParts.length} parts in database.\n`);

  let updated = 0;
  let alreadyCorrect = 0;
  let noMatch = 0;
  const changes: { sku: string; name: string; oldCategory: string | null; newCategory: string }[] = [];
  const unmatched: { sku: string; name: string; category: string | null }[] = [];


  for (const part of allParts) {
    const partNameUpper = part.name.toUpperCase();

    // Step 1: Try direct match from workbook
    let newCategory = partNameToCategory.get(partNameUpper) || null;

    // Step 2: If no direct match, try prefix from partId (e.g., for "PERR_Mill" → look up "PERR")
    if (!newCategory) {
      const idParts = part.sku.split(/[_-]/);
      if (idParts.length > 0) {
        newCategory = partNameToCategory.get(idParts[0].toUpperCase()) || null;
      }
    }

    // Step 3: Prefix-based fallback
    if (!newCategory) {
      newCategory = inferCategoryFromPartName(part.name);
    }

    // Step 4: For panel parts, also check partId prefix
    if (!newCategory) {
      const pidUpper = part.sku.toUpperCase();
      if (pidUpper.startsWith("ACM_")) newCategory = "ACM_SHT";
      else if (pidUpper.startsWith("SPL_")) newCategory = "FC_SHT";
      else if (pidUpper.startsWith("HPL_")) newCategory = "HPL_SHT";
    }

    if (!newCategory) {
      noMatch++;
      unmatched.push({ sku: part.sku, name: part.name, category: part.category });
      continue;
    }

    // Check if category already correct
    if (part.category === newCategory) {
      alreadyCorrect++;
      continue;
    }

    // Update the category
    await db
      .update(schema.parts)
      .set({ category: newCategory })
      .where(eq(schema.parts.id, part.id));

    changes.push({
      sku: part.sku,
      name: part.name,
      oldCategory: part.category,
      newCategory,
    });
    updated++;
  }

  // Print results
  console.log("=== Changes ===");
  if (changes.length === 0) {
    console.log("  No changes needed — all categories already correct.");
  } else {
    for (const c of changes) {
      console.log(`  ${c.sku} (${c.name}): "${c.oldCategory}" → "${c.newCategory}"`);
    }
  }

  if (unmatched.length > 0) {
    console.log(`\n=== Unmatched Parts (${unmatched.length}) ===`);
    for (const u of unmatched) {
      console.log(`  ${u.sku} (${u.name}): current="${u.category}"`);
    }
  }

  console.log("\n=== Summary ===");
  console.log(`Updated:         ${updated}`);
  console.log(`Already correct: ${alreadyCorrect}`);
  console.log(`No match found:  ${noMatch}`);
  console.log(`Total parts:     ${allParts.length}`);

  // Verify: show category distribution after update
  const afterParts = await db.select().from(schema.parts);
  const categoryCount = new Map<string, number>();
  for (const p of afterParts) {
    const cat = p.category || "(null)";
    categoryCount.set(cat, (categoryCount.get(cat) || 0) + 1);
  }
  console.log("\n=== Category Distribution (after update) ===");
  for (const [cat, count] of [...categoryCount.entries()].sort()) {
    const isValid = VALID_CATEGORIES.includes(cat);
    console.log(`  ${cat}: ${count}${isValid ? "" : " ⚠️  NOT a valid new category"}`);
  }
}

updateCategories();
