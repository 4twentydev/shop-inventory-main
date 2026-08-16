/**
 * seed-starter-inventory.ts
 *
 * Imports the starter inventory from public/inventory-import-ready.xlsx.
 *
 * Sheet structure (all sheets have a title row at row 0, headers at row 1):
 *   LOCATIONS     — LOCATION-ID, TYPE, DIRECTION, ZONE
 *   EXT-INVENTORY — PROFILE-IMAGE, PART-NAME, COLOR, CATEGORY, BIN, QUANTITY
 *   SHT-INVENTORY — PART-NAME, COLOR, CATEGORY, JOB-NUMBER, WIDTH(in), LENGTH(in), THICKNESS(mm), BRAND, BIN, QUANTITY
 *   RIVETS        — PART-NAME, COLOR, JOB-NUMBER, BIN, QUANTITY
 */

import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq, and } from "drizzle-orm";
import * as schema from "../drizzle/schema";
import * as XLSX from "xlsx";
import { config } from "dotenv";

config({ path: ".env.local" });

// ─── Types ────────────────────────────────────────────────────────────────────

interface PartRecord {
  sku: string;
  name: string;
  color: string | null;
  category: string | null;
  jobNumber: string | null;
  width: number | null;
  length: number | null;
  thickness: number | null;
  brand: string | null;
  imageUrl: string | null;
}

interface InventoryEntry {
  part: PartRecord;
  locationCode: string;
  quantity: number;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Map Excel hyphenated categories to underscore schema values (DRY-EXT → DRY_EXT) */
function normalizeCategory(raw: string | null | undefined): string | null {
  if (!raw) return null;
  return raw.replace(/-/g, "_").trim();
}

function str(val: unknown): string | null {
  if (val === undefined || val === null || val === "") return null;
  return String(val).trim() || null;
}

function num(val: unknown): number | null {
  if (val === undefined || val === null || val === "") return null;
  const n = parseFloat(String(val));
  return isNaN(n) ? null : n;
}

function sanitizeForSku(val: string): string {
  return val.replace(/[^a-zA-Z0-9_\-\.]/g, "_").replace(/_+/g, "_").replace(/^_|_$/g, "");
}

/**
 * Parse a sheet where row 0 is a title and row 1 is the header row.
 * Uses XLSX { range: 1 } to treat row index 1 as the header.
 */
function parseSheet(workbook: XLSX.WorkBook, sheetName: string): Record<string, unknown>[] {
  const ws = workbook.Sheets[sheetName];
  if (!ws) return [];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { range: 1, defval: null });
  // Filter out rows with no meaningful data (e.g. footer notes)
  return rows.filter(row =>
    Object.values(row).some(v => v !== null && v !== undefined && v !== "")
  );
}

// ─── SKU generators ───────────────────────────────────────────────────────────

function extSku(partName: string, color: string | null): string {
  const parts = [sanitizeForSku(partName)];
  if (color) parts.push(sanitizeForSku(color));
  return parts.join("-");
}

function shtSku(
  category: string | null,
  jobNumber: string | null,
  width: number | null,
  length: number | null,
  thickness: number | null,
  brand: string | null,
  color: string | null,
): string {
  const prefix = category?.replace("_SHT", "") ?? "SHT";
  const segments: string[] = [prefix];
  if (jobNumber) segments.push(sanitizeForSku(jobNumber));
  if (width !== null && length !== null) segments.push(`${width}x${length}`);
  else if (width !== null) segments.push(String(width));
  else if (length !== null) segments.push(String(length));
  if (thickness !== null) segments.push(`${thickness}mm`);
  if (brand) segments.push(sanitizeForSku(brand));
  if (color) segments.push(sanitizeForSku(color));
  return segments.join("-");
}

function rivetSku(color: string | null, jobNumber: string | null): string {
  const segments: string[] = ["RIV"];
  if (jobNumber) segments.push(sanitizeForSku(jobNumber));
  if (color) segments.push(sanitizeForSku(color));
  return segments.join("-");
}

// ─── Sheet parsers ────────────────────────────────────────────────────────────

function parseLocations(workbook: XLSX.WorkBook): Array<{ code: string; type: string | null; zone: string | null }> {
  const rows = parseSheet(workbook, "LOCATIONS");
  const result: Array<{ code: string; type: string | null; zone: string | null }> = [];
  for (const row of rows) {
    const code = str(row["LOCATION-ID"]);
    if (!code) continue;
    // Skip footer/note rows
    if (code.startsWith("Allowed")) continue;
    result.push({
      code,
      type: str(row["TYPE"]),
      zone: str(row["ZONE"]),
    });
  }
  return result;
}

function parseExtInventory(workbook: XLSX.WorkBook): InventoryEntry[] {
  const rows = parseSheet(workbook, "EXT-INVENTORY");
  const entries: InventoryEntry[] = [];
  for (const row of rows) {
    const partName = str(row["PART-NAME"]);
    if (!partName) continue;
    const color = str(row["COLOR"]);
    const categoryRaw = str(row["CATEGORY"]);
    const bin = str(row["BIN"]);
    if (!bin) continue;
    const quantity = num(row["QUANTITY"]) ?? 0;
    const profileImage = str(row["PROFILE-IMAGE"]);

    entries.push({
      part: {
        sku: extSku(partName, color),
        name: partName,
        color,
        category: normalizeCategory(categoryRaw),
        jobNumber: null,
        width: null,
        length: null,
        thickness: null,
        brand: null,
        imageUrl: profileImage ? `/ext-profiles/${profileImage}` : null,
      },
      locationCode: bin,
      quantity,
    });
  }
  return entries;
}

function parseShtInventory(workbook: XLSX.WorkBook): InventoryEntry[] {
  const rows = parseSheet(workbook, "SHT-INVENTORY");
  const entries: InventoryEntry[] = [];
  for (const row of rows) {
    const partName = str(row["PART-NAME"]);
    if (!partName) continue;
    const bin = str(row["BIN"]);
    if (!bin) continue;

    const color = str(row["COLOR"]);
    const categoryRaw = str(row["CATEGORY"]);
    const jobNumber = str(row["JOB-NUMBER"]);
    const width = num(row["WIDTH(in)"]);
    const length = num(row["LENGTH(in)"]);
    const thickness = num(row["THICKNESS(mm)"]);
    const brand = str(row["BRAND"]);
    const quantity = num(row["QUANTITY"]) ?? 0;
    const category = normalizeCategory(categoryRaw);

    entries.push({
      part: {
        sku: shtSku(category, jobNumber, width, length, thickness, brand, color),
        name: partName,
        color,
        category,
        jobNumber,
        width,
        length,
        thickness,
        brand,
        imageUrl: null,
      },
      locationCode: bin,
      quantity,
    });
  }
  return entries;
}

function parseRivets(workbook: XLSX.WorkBook): InventoryEntry[] {
  const rows = parseSheet(workbook, "RIVETS");
  const entries: InventoryEntry[] = [];
  for (const row of rows) {
    const partName = str(row["PART-NAME"]);
    if (!partName) continue;
    const bin = str(row["BIN"]);
    if (!bin) continue;

    const color = str(row["COLOR"]);
    const jobNumber = str(row["JOB-NUMBER"]);
    const quantity = num(row["QUANTITY"]) ?? 0;

    entries.push({
      part: {
        sku: rivetSku(color, jobNumber),
        name: partName,
        color,
        category: "RIVET",
        jobNumber,
        width: null,
        length: null,
        thickness: null,
        brand: null,
        imageUrl: null,
      },
      locationCode: bin,
      quantity,
    });
  }
  return entries;
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL environment variable is required");
    process.exit(1);
  }

  const filePath = process.argv[2] ?? "public/inventory-import-ready.xlsx";
  console.log(`Reading: ${filePath}\n`);

  const workbook = XLSX.readFile(filePath);
  console.log(`Sheets found: ${workbook.SheetNames.join(", ")}\n`);

  const sql = postgres(process.env.DATABASE_URL);
  const db = drizzle(sql, { schema });

  const report = {
    locations: { upserted: 0, errors: 0 },
    parts: { created: 0, existing: 0, errors: 0 },
    inventory: { created: 0, updated: 0, errors: 0 },
    errorMessages: [] as string[],
  };

  // ── 1. Upsert Locations from LOCATIONS sheet ─────────────────────────────
  console.log("Processing LOCATIONS...");
  const locations = parseLocations(workbook);
  console.log(`  Found ${locations.length} locations in workbook`);

  for (const loc of locations) {
    try {
      await db
        .insert(schema.locations)
        .values({ code: loc.code, type: loc.type, zone: loc.zone })
        .onConflictDoUpdate({
          target: schema.locations.code,
          set: { type: loc.type, zone: loc.zone },
        });
      report.locations.upserted++;
    } catch (err) {
      report.locations.errors++;
      report.errorMessages.push(`Location ${loc.code}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  console.log(`  ${report.locations.upserted} upserted (created or updated), ${report.locations.errors} errors\n`);

  // ── 2. Collect all inventory entries ────────────────────────────────────
  const allEntries: InventoryEntry[] = [
    ...parseExtInventory(workbook),
    ...parseShtInventory(workbook),
    ...parseRivets(workbook),
  ];

  // Deduplicate by (sku, locationCode): accumulate quantity
  const deduped = new Map<string, InventoryEntry>();
  for (const entry of allEntries) {
    const key = `${entry.part.sku}||${entry.locationCode}`;
    const existing = deduped.get(key);
    if (existing) {
      existing.quantity += entry.quantity;
    } else {
      deduped.set(key, { ...entry });
    }
  }

  const dedupedEntries = [...deduped.values()];
  console.log(`Processing ${dedupedEntries.length} inventory entries (${allEntries.length} raw rows)...`);

  // ── 3. Upsert parts and inventory ────────────────────────────────────────
  const partUuidCache = new Map<string, string>();
  const locationUuidCache = new Map<string, string>();

  for (const entry of dedupedEntries) {
    try {
      // --- Part: insert if new, skip update to preserve any existing data ---
      let partId = partUuidCache.get(entry.part.sku);
      if (!partId) {
        const existing = await db
          .select({ id: schema.parts.id })
          .from(schema.parts)
          .where(eq(schema.parts.sku, entry.part.sku))
          .limit(1);

        if (existing.length > 0) {
          partId = existing[0].id;
          report.parts.existing++;
        } else {
          const inserted = await db
            .insert(schema.parts)
            .values({
              sku: entry.part.sku,
              name: entry.part.name,
              color: entry.part.color,
              category: entry.part.category,
              jobNumber: entry.part.jobNumber,
              width: entry.part.width,
              length: entry.part.length,
              thickness: entry.part.thickness,
              brand: entry.part.brand,
              imageUrl: entry.part.imageUrl,
            })
            .returning({ id: schema.parts.id });
          partId = inserted[0].id;
          report.parts.created++;
        }
        partUuidCache.set(entry.part.sku, partId);
      }

      // --- Location: find existing or auto-create (BIN not in LOCATIONS sheet) ---
      let locationId = locationUuidCache.get(entry.locationCode);
      if (!locationId) {
        const existing = await db
          .select({ id: schema.locations.id })
          .from(schema.locations)
          .where(eq(schema.locations.code, entry.locationCode))
          .limit(1);

        if (existing.length > 0) {
          locationId = existing[0].id;
        } else {
          const inserted = await db
            .insert(schema.locations)
            .values({ code: entry.locationCode, type: null, zone: null })
            .returning({ id: schema.locations.id });
          locationId = inserted[0].id;
          report.locations.upserted++;
          console.warn(`  Warning: BIN "${entry.locationCode}" not found in LOCATIONS sheet — created without type/zone`);
        }
        locationUuidCache.set(entry.locationCode, locationId);
      }

      // --- Inventory: upsert quantity ---
      const qty = Math.max(0, Math.round(entry.quantity));
      const existingInv = await db
        .select({ id: schema.inventory.id })
        .from(schema.inventory)
        .where(
          and(
            eq(schema.inventory.partId, partId),
            eq(schema.inventory.locationId, locationId)
          )
        )
        .limit(1);

      if (existingInv.length > 0) {
        await db
          .update(schema.inventory)
          .set({ quantity: qty, updatedAt: new Date() })
          .where(eq(schema.inventory.id, existingInv[0].id));
        report.inventory.updated++;
      } else {
        await db.insert(schema.inventory).values({ partId, locationId, quantity: qty });
        report.inventory.created++;
      }
    } catch (err) {
      report.inventory.errors++;
      const msg = `${entry.part.sku} @ ${entry.locationCode}: ${err instanceof Error ? err.message : String(err)}`;
      report.errorMessages.push(msg);
      if (report.errorMessages.length <= 10) console.error(`  Error: ${msg}`);
    }
  }

  // ── 4. Summary ──────────────────────────────────────────────────────────
  console.log("\n=== Import Summary ===");
  console.log(`Locations : ${report.locations.upserted} upserted`);
  console.log(`Parts     : ${report.parts.created} created, ${report.parts.existing} already existed`);
  console.log(`Inventory : ${report.inventory.created} created, ${report.inventory.updated} updated`);
  if (report.errorMessages.length > 0) {
    console.log(`\nErrors (${report.errorMessages.length}):`);
    report.errorMessages.slice(0, 20).forEach(e => console.log(`  - ${e}`));
  }

  await sql.end();
}

main().catch(err => {
  console.error("Fatal error:", err);
  process.exit(1);
});
