import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq, sql, inArray } from "drizzle-orm";
import * as schema from "../drizzle/schema";
import * as XLSX from "xlsx";
import { config } from "dotenv";

// Load .env.local
config({ path: ".env.local" });

/**
 * NEW_PARTS_LIST.xlsx seed script
 *
 * This script:
 * 1. Reads all sheets from the new parts workbook
 * 2. Builds a new canonical parts list (partName → category, color, thickness, brand)
 * 3. Removes parts that are NOT referenced by any inventory record
 * 4. Updates existing inventory-linked parts with new category / color / name / thickness
 * 5. Inserts new parts from the workbook that don't exist yet
 *
 * Inventory counts are NEVER altered.
 */

interface NewPartEntry {
  partName: string;
  category: string;
  color: string | null;
  thickness: number | null;
  brand: string | null;
  colorOptions: string[] | null; // from "Color Options" column
  thicknessOptions: string[] | null; // from "Thickness Options" column
}

function parseOptions(val: string | null): string[] | null {
  if (!val) return null;
  const items = val.split(",").map((s) => s.trim()).filter(Boolean);
  return items.length > 0 ? items : null;
}

function parseThicknessMm(val: string | null): number | null {
  if (!val) return null;
  const cleaned = val.replace(/mm$/i, "").trim();
  const num = parseFloat(cleaned);
  return isNaN(num) ? null : num;
}

function readWorkbook(filePath: string): NewPartEntry[] {
  const workbook = XLSX.readFile(filePath);
  const entries: NewPartEntry[] = [];

  console.log(`Sheets: ${workbook.SheetNames.join(", ")}\n`);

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

      // Color: could be "Color", "Color Options"
      const colorDirect = row["Color"] || row["color"];
      const colorOptionsRaw = row["Color Options"] || row["color_options"];
      const colorOptions = colorOptionsRaw
        ? parseOptions(String(colorOptionsRaw))
        : null;

      // Thickness: could be "Thickness", "Thickness Options"
      const thicknessDirect = row["Thickness"] || row["thickness"];
      const thicknessOptionsRaw =
        row["Thickness Options"] || row["thickness_options"];
      const thicknessOptions = thicknessOptionsRaw
        ? parseOptions(String(thicknessOptionsRaw))
        : null;

      // Brand
      const brand = row["Brand"] || row["brand"];

      entries.push({
        partName,
        category,
        color: colorDirect ? String(colorDirect).trim() : null,
        thickness: thicknessDirect
          ? parseThicknessMm(String(thicknessDirect))
          : null,
        brand: brand ? String(brand).trim() : null,
        colorOptions,
        thicknessOptions,
      });
    }
  }

  return entries;
}

// Build a lookup for matching existing inventory parts to new categories
// Key: uppercase partName (the profile/part name), Value: new category + color options
function buildPartNameLookup(entries: NewPartEntry[]): Map<string, NewPartEntry> {
  const map = new Map<string, NewPartEntry>();
  for (const entry of entries) {
    const key = entry.partName.toUpperCase();
    if (!map.has(key)) {
      map.set(key, entry);
    }
  }
  return map;
}

// Map old categories to possible new categories for better matching
const OLD_TO_NEW_CATEGORY_MAP: Record<string, string[]> = {
  "PER Extrusions": ["PER_EXT"],
  "DRY Extrusions": ["DRY_EXT"],
  "WET Extrusions": ["WET_EXT"],
  "SRS Extrusions": ["SRS_EXT", "CLIP_EXT"],
  "OTHER Extrusions": ["OTHER_EXT"],
  Extrusion: [
    "DRY_EXT",
    "PER_EXT",
    "WET_EXT",
    "SRS_EXT",
    "CLIP_EXT",
    "OTHER_EXT",
    "HPL_EXT",
    "FC_EXT",
  ],
  ACM: ["ACM_SHT"],
  SPL: ["FC_SHT", "FC_EXT"],
  HPL: ["HPL_SHT", "HPL_EXT"],
  Rivet: ["RIVET"],
  Misc: ["MISC"],
};

async function seedNewParts(filePath: string) {
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL environment variable is required");
    process.exit(1);
  }

  const sqlConn = postgres(process.env.DATABASE_URL);
  const db = drizzle(sqlConn, { schema });

  console.log(`Reading workbook: ${filePath}`);
  const newEntries = readWorkbook(filePath);
  console.log(`Parsed ${newEntries.length} part entries from workbook.\n`);

  const partNameLookup = buildPartNameLookup(newEntries);

  // Fetch all existing parts
  const allParts = await db.select().from(schema.parts);
  console.log(`Found ${allParts.length} existing parts in database.\n`);

  // Fetch all inventory records to know which parts are in use
  const allInventory = await db.select().from(schema.inventory);
  const partsWithInventory = new Set(allInventory.map((inv) => inv.partId)); // UUIDs

  // ----- PHASE 1: Update existing parts with new categories -----
  console.log("=== Phase 1: Update existing inventory parts ===");
  let updated = 0;
  let skipped = 0;

  for (const part of allParts) {
    if (!partsWithInventory.has(part.id)) continue;

    // Try to match by partName (the profile name like "PERR", "RDL", etc.)
    const partNameKey = part.name.toUpperCase();
    let match = partNameLookup.get(partNameKey);

    // If no direct match, try matching with the part ID prefix
    // For extrusion parts, the partId might be like "PERR_Mill" -> partName is "PERR"
    if (!match) {
      const idParts = part.sku.split(/[_-]/);
      if (idParts.length > 0) {
        match = partNameLookup.get(idParts[0].toUpperCase());
      }
    }

    if (match) {
      const updates: Record<string, unknown> = {};

      // Update category to new value
      if (part.category !== match.category) {
        updates.category = match.category;
      }

      // Update color if part has existing color that can be matched, or if new entry specifies one
      if (match.color && !part.color) {
        updates.color = match.color;
      }

      // Update thickness if specified in new entry and part doesn't have one
      if (match.thickness != null && part.thickness == null) {
        updates.thickness = match.thickness;
      }

      // Update brand if specified
      if (match.brand && !part.brand) {
        updates.brand = match.brand;
      }

      if (Object.keys(updates).length > 0) {
        await db
          .update(schema.parts)
          .set(updates)
          .where(eq(schema.parts.id, part.id));
        updated++;
        console.log(
          `  UPDATED: "${part.sku}" (${part.category} → ${updates.category || part.category})`,
          Object.entries(updates)
            .map(([k, v]) => `${k}=${v}`)
            .join(", ")
        );
      } else {
        skipped++;
      }
    } else {
      skipped++;
    }
  }

  console.log(`\n  Updated: ${updated}, Skipped (no changes needed): ${skipped}\n`);

  // ----- PHASE 2: Remove parts not in inventory and not in new list -----
  console.log("=== Phase 2: Remove unused parts not in new list ===");
  let removed = 0;
  const newPartNamesUpper = new Set(
    newEntries.map((e) => e.partName.toUpperCase())
  );

  for (const part of allParts) {
    // Skip if part has inventory
    if (partsWithInventory.has(part.id)) continue;

    // Skip if part name matches something in the new list
    if (newPartNamesUpper.has(part.name.toUpperCase())) continue;

    // Check if partId prefix matches
    const idParts = part.sku.split(/[_-]/);
    if (idParts.length > 0 && newPartNamesUpper.has(idParts[0].toUpperCase()))
      continue;

    // Remove this orphan part
    await db.delete(schema.parts).where(eq(schema.parts.id, part.id));
    removed++;
    console.log(`  REMOVED: "${part.sku}" (${part.name}, ${part.category})`);
  }

  console.log(`\n  Removed: ${removed} orphan parts\n`);

  // ----- PHASE 3: Insert new parts from workbook -----
  console.log("=== Phase 3: Insert new parts from workbook ===");
  let inserted = 0;
  let alreadyExists = 0;

  // Refresh parts list
  const currentParts = await db.select().from(schema.parts);
  const existingPartNames = new Set(
    currentParts.map((p) => p.name.toUpperCase())
  );
  const existingPartIds = new Set(
    currentParts.map((p) => p.sku.toUpperCase())
  );

  for (const entry of newEntries) {
    // Check if this part name already exists
    if (existingPartNames.has(entry.partName.toUpperCase())) {
      alreadyExists++;
      continue;
    }

    // For parts with Color Options (like extrusions), we DON'T create per-color variants
    // They are templates; actual parts are created via receiving with specific colors
    // We insert the base part name as a catalog entry
    const partId = entry.partName; // Use partName as partId for templates

    if (existingPartIds.has(partId.toUpperCase())) {
      alreadyExists++;
      continue;
    }

    await db.insert(schema.parts).values({
      sku: partId,
      name: entry.partName,
      category: entry.category,
      color: entry.color,
      thickness: entry.thickness,
      brand: entry.brand,
    });

    existingPartNames.add(entry.partName.toUpperCase());
    existingPartIds.add(partId.toUpperCase());
    inserted++;
    console.log(
      `  INSERTED: "${partId}" (${entry.category}${entry.color ? `, ${entry.color}` : ""}${entry.brand ? `, brand: ${entry.brand}` : ""})`
    );
  }

  console.log(`\n  Inserted: ${inserted}, Already existed: ${alreadyExists}\n`);

  // ----- Summary -----
  console.log("=== Summary ===");
  console.log(`Parts updated (category/color/etc): ${updated}`);
  console.log(`Orphan parts removed: ${removed}`);
  console.log(`New parts inserted: ${inserted}`);
  console.log(`Already existing: ${alreadyExists}`);
  console.log(`\nInventory counts were NOT modified.`);
}

const filePath = process.argv[2] || "data/NEW_PARTS_LIST.xlsx";
seedNewParts(filePath);
