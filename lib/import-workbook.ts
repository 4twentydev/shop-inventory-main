import { db, schema } from "@/lib/db";
import { eq, and } from "drizzle-orm";
import * as XLSX from "xlsx";
import { CATEGORY_VALUES } from "@/lib/parts-catalog";
import { generateInstanceId } from "@/lib/instance-id";

export interface ImportReport {
  parts: { created: number; updated: number; errors: string[] };
  locations: { created: number; updated: number; errors: string[] };
  inventory: { created: number; updated: number; errors: string[] };
  cleared?: boolean;
}

const INVENTORY_SHEETS = [
  "Extrusion_Inventory",
  "ACM_Inventory",
  "SPL_inventory",
  "HPL_Inventory",
  "Rivet_Inventory",
  "Misc_Inventory",
  "SHT-INVENTORY", // new combined sheet-goods format
];

const PARTS_SHEETS = ["Parts", "inventory-import-ready"];

/** All known sheet names the import recognizes. */
const ALL_KNOWN_SHEETS = new Set([...PARTS_SHEETS, "Locations", ...INVENTORY_SHEETS]);

/**
 * Map new-format xlsx sheet names to internal handler names.
 * The new format uses uppercase hyphenated names; we remap them to known handlers.
 */
const SHEET_NAME_ALIASES: Record<string, string> = {
  "EXT-INVENTORY": "Extrusion_Inventory",
  "SHT-INVENTORY": "SHT-INVENTORY",
  "RIVETS": "Rivet_Inventory",
  "MISC": "Misc_Inventory",
  "PARTS-EXT": "Parts",
  "LOCATIONS": "Locations",
};

/**
 * Column name aliases — maps normalized incoming column keys to the canonical keys
 * that the rest of the import code expects.
 * "BIN" is the location identifier in the new format.
 */
const COLUMN_ALIASES: Record<string, string> = {
  "part-name": "Part_Name",
  "part_name": "Part_Name",
  "part-id": "Part_ID",
  "part_id": "Part_ID",
  "location-id": "Location_ID",
  "location_id": "Location_ID",
  "bin": "Location_ID",
  "job-number": "Job_Number",
  "job_number": "Job_Number",
  "profile-image": "Profile_Image",
  "profile_image": "Profile_Image",
  "quantity": "Quantity",
  "qty": "Quantity",
  "color": "Color",
  "category": "Category",
  "brand": "Brand",
  "pallet": "Pallet",
  "unit": "Unit",
  "type": "Type",
  "zone": "Zone",
  "direction": "Zone",
  "name": "Name",
  "size": "Size",
  "notes": "Notes",
  // Dimension columns — strip units like (in) and (mm)
  "width(in)": "Size_W",
  "width": "Size_W",
  "size_w": "Size_W",
  "size-w": "Size_W",
  "length(in)": "Size_L",
  "length": "Size_L",
  "size_l": "Size_L",
  "size-l": "Size_L",
  "thickness(mm)": "Thickness_mm",
  "thickness": "Thickness_mm",
  "thickness_mm": "Thickness_mm",
  "thickness-mm": "Thickness_mm",
};

/**
 * Normalize all keys in a row to canonical names understood by the rest of
 * the import code. Handles uppercase, hyphenated, and unit-suffixed variants.
 */
function normalizeRowKeys(row: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(row)) {
    const lower = key.toLowerCase().trim();
    // Also try stripping parenthetical units: "WIDTH(in)" → "width"
    const stripped = lower.replace(/\s*\([^)]*\)/g, "").trim();
    const canonical = COLUMN_ALIASES[lower] ?? COLUMN_ALIASES[stripped] ?? key;
    result[canonical] = val;
  }
  return result;
}

/**
 * Read all data rows from a sheet, automatically skipping a title row if
 * present (detected when the first row has ≤ 2 non-empty cells).
 * All row keys are normalized via normalizeRowKeys().
 */
function readSheetRows(sheet: XLSX.WorkSheet): Record<string, unknown>[] {
  // Peek at the raw first row to decide if it's a title
  const raw = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1 });
  if (raw.length === 0) return [];
  const firstRow = raw[0] as unknown[];
  const nonEmpty = firstRow.filter((v) => v !== undefined && v !== null && v !== "");
  const dataRange = nonEmpty.length <= 2 ? 1 : 0;

  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { range: dataRange });
  return rows.map(normalizeRowKeys);
}

/**
 * Detect the type of a sheet by inspecting its column headers.
 * Returns "parts", "locations", "inventory", or null if unrecognizable.
 */
function detectSheetType(
  sheet: XLSX.WorkSheet,
): "parts" | "locations" | "inventory" | null {
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { range: 0 });
  if (rows.length === 0) return null;
  const cols = new Set(Object.keys(rows[0]).map((k) => k.toLowerCase()));
  // Inventory: must have Part_ID + Location_ID + Quantity
  if (
    (cols.has("part_id") || cols.has("part_name")) &&
    cols.has("location_id") &&
    (cols.has("quantity") || cols.has("qty"))
  ) {
    return "inventory";
  }
  // Locations: has Location_ID but not Part_ID
  if (cols.has("location_id") && !cols.has("part_id")) {
    return "locations";
  }
  // Parts: has Part_ID + Part_Name
  if (cols.has("part_id") && (cols.has("part_name") || cols.has("name"))) {
    return "parts";
  }
  return null;
}

/** Map legacy category names (from old spreadsheets) to the new standardized codes. */
const LEGACY_CATEGORY_MAP: Record<string, string> = {
  "PER Extrusions": "PER_EXT",
  "DRY Extrusions": "DRY_EXT",
  "WET Extrusions": "WET_EXT",
  "SRS Extrusions": "SRS_EXT",
  "OTHER Extrusions": "OTHER_EXT",
  "Extrusion": "OTHER_EXT", // generic fallback
  "Rivet": "RIVET",
  "Misc": "MISC",
  // Old category values → new values
  "SRS": "SRS_EXT",
  "WET": "WET_EXT",
  "SPL_EXT": "FC_EXT",
  "ACM": "ACM_SHT",
  "SPL": "FC_SHT",
  "HPL": "HPL_SHT",
};

/** Normalize a category value: pass through if already valid, otherwise map from legacy name. */
function normalizeCategory(raw: string | null): string | null {
  if (!raw) return null;
  if (CATEGORY_VALUES.includes(raw)) return raw;
  // New format uses hyphens (ACM-SHT, PER-EXT) — convert to underscores
  const underscored = raw.replace(/-/g, "_");
  if (CATEGORY_VALUES.includes(underscored)) return underscored;
  return LEGACY_CATEGORY_MAP[raw] ?? LEGACY_CATEGORY_MAP[underscored] ?? null;
}

/** Infer extrusion sub-category from a part name prefix. */
function inferExtrusionCategory(partName: string): string {
  const upper = partName.toUpperCase();
  if (upper.startsWith("PER")) return "PER_EXT";
  if (upper.startsWith("RD")) return "DRY_EXT";
  if (upper.startsWith("RRW")) return "WET_EXT";
  if (upper.startsWith("SRS")) return "SRS_EXT";
  if (upper.startsWith("SPLCLP") || upper.startsWith("SPFISC") || upper === "TRECC") return "CLIP_EXT";
  if (upper.startsWith("SPL")) return "FC_EXT";
  if (upper.startsWith("TR")) return "HPL_EXT";
  return "OTHER_EXT";
}

// Helper to get value from row with flexible column naming
function getRowValue(row: Record<string, unknown>, ...keys: string[]): string | null {
  for (const key of keys) {
    if (row[key] !== undefined && row[key] !== null && row[key] !== "") {
      return String(row[key]).trim();
    }
  }
  return null;
}

function getNumericValue(row: Record<string, unknown>, ...keys: string[]): number | null {
  const val = getRowValue(row, ...keys);
  if (val === null) return null;
  const num = parseFloat(val);
  return isNaN(num) ? null : num;
}

// Strip spaces from a string for use in Part IDs
function stripSpaces(val: string): string {
  return val.replace(/\s+/g, "");
}

// Format a numeric string cleanly (no trailing zeros)
function formatNum(val: string): string {
  const num = parseFloat(val);
  if (isNaN(num)) return val;
  return Number.isInteger(num) ? String(Math.round(num)) : String(num);
}

// Generate Part_ID for sheets without one
function generatePartId(sheetName: string, row: Record<string, unknown>): string | null {
  const job = getRowValue(row, "Job_Number", "job_number", "Job");
  const color = getRowValue(row, "Color", "color");
  const sizeW = getRowValue(row, "Size_W", "size_w", "Width");
  const sizeL = getRowValue(row, "Size_L", "size_l", "Length");
  const thickness = getRowValue(row, "Thickness_mm", "thickness_mm", "Thickness");
  const brand = getRowValue(row, "Brand", "brand");
  const name = getRowValue(row, "Name", "name");
  const category = getRowValue(row, "Category", "category");
  const size = getRowValue(row, "Size", "size");
  const partName = getRowValue(row, "Part_Name", "part_name");

  switch (sheetName) {
    case "Extrusion_Inventory": {
      // {Profile}-{Color} e.g. RDL-Black
      const profile = partName ? stripSpaces(partName) : null;
      const c = color ? stripSpaces(color) : null;
      const parts = [profile, c].filter(Boolean);
      return parts.length >= 1 ? parts.join("-") : null;
    }
    case "ACM_Inventory": {
      // ACM_{partName}_{jobNumber}_{sizeW}_{sizeL}_{brand}_{color}
      const segments = [
        "ACM",
        partName ? stripSpaces(partName) : null,
        job,
        sizeW ? formatNum(sizeW) : null,
        sizeL ? formatNum(sizeL) : null,
        brand ? stripSpaces(brand) : null,
        color ? stripSpaces(color) : null,
      ].filter(Boolean);
      return segments.length >= 2 ? segments.join("_") : null;
    }
    case "SPL_inventory": {
      // SPL-{Job}-{SizeWxSizeL}-{Thickness}mm-{Color} e.g. SPL-24013-50x120-12mm-CaratCoral8033
      const parts = [
        "SPL",
        job,
        sizeW && sizeL ? `${formatNum(sizeW)}x${formatNum(sizeL)}` : null,
        thickness ? `${formatNum(thickness)}mm` : null,
        color ? stripSpaces(color) : null,
      ].filter(Boolean);
      return parts.length >= 2 ? parts.join("-") : null;
    }
    case "HPL_Inventory": {
      // HPL-{Job}-{SizeWxSizeL}-{Thickness}mm-{Color} e.g. HPL-25014-73x110-10mm-Enigma0923
      const parts = [
        "HPL",
        job,
        sizeW && sizeL ? `${formatNum(sizeW)}x${formatNum(sizeL)}` : null,
        thickness ? `${formatNum(thickness)}mm` : null,
        color ? stripSpaces(color) : null,
      ].filter(Boolean);
      return parts.length >= 2 ? parts.join("-") : null;
    }
    case "Rivet_Inventory": {
      // RIV-{Job}-{Color} or RIV-{Color} if no job
      const parts = ["RIV", job, color ? stripSpaces(color) : null].filter(Boolean);
      return parts.length >= 2 ? parts.join("-") : null;
    }
    case "Misc_Inventory": {
      // MISC-{Category}-{Name}-{Size}
      const parts = ["MISC", category, name, size].filter(Boolean);
      return parts.length >= 2 ? parts.join("-") : null;
    }
    case "SHT-INVENTORY": {
      // Use category prefix (ACM/HPL/SPL) + job + dimensions + color
      const rawCat = getRowValue(row, "Category", "category");
      const prefix = rawCat ? rawCat.split(/[-_]/)[0].toUpperCase() : "SHT";
      const parts = [
        prefix,
        job,
        sizeW && sizeL ? `${formatNum(sizeW)}x${formatNum(sizeL)}` : null,
        thickness ? `${formatNum(thickness)}mm` : null,
        color ? stripSpaces(color) : null,
      ].filter(Boolean);
      return parts.length >= 2 ? parts.join("-") : null;
    }
    default:
      return null;
  }
}

// Extract part data from row based on sheet type
function extractPartData(sheetName: string, row: Record<string, unknown>) {
  const baseData = {
    color: getRowValue(row, "Color", "color"),
    jobNumber: getRowValue(row, "Job_Number", "job_number", "Job"),
    sizeW: getNumericValue(row, "Size_W", "size_w", "Width"),
    sizeL: getNumericValue(row, "Size_L", "size_l", "Length"),
    thickness: getNumericValue(row, "Thickness_mm", "thickness_mm", "Thickness"),
    brand: getRowValue(row, "Brand", "brand"),
    pallet: getRowValue(row, "Pallet", "pallet"),
    unit: getRowValue(row, "Unit", "unit"),
  };

  // Set category based on sheet name
  let category: string | null = null;
  let partName: string | null = null;

  switch (sheetName) {
    case "Extrusion_Inventory": {
      partName = getRowValue(row, "Part_Name", "part_name");
      const rawCat = getRowValue(row, "Category", "category");
      category = normalizeCategory(rawCat);
      // If no valid category from the row, infer from part name prefix
      if (!category && partName) {
        category = inferExtrusionCategory(partName);
      }
      category = category || "OTHER_EXT";
      break;
    }
    case "ACM_Inventory":
      category = "ACM_SHT";
      partName = baseData.brand ? `${baseData.brand} ${baseData.color || ""}`.trim() : baseData.color;
      break;
    case "SPL_inventory":
      category = "FC_SHT";
      partName = baseData.color || "SPL Panel";
      break;
    case "HPL_Inventory":
      category = "HPL_SHT";
      partName = baseData.color || "HPL Panel";
      break;
    case "Rivet_Inventory":
      category = "RIVET";
      partName = baseData.color ? `${baseData.color} Rivet` : "Rivet";
      break;
    case "Misc_Inventory": {
      category = normalizeCategory(getRowValue(row, "Category", "category")) || "MISC";
      partName = getRowValue(row, "Name", "name") || getRowValue(row, "Part_Name", "part_name");
      // For Misc, Size field maps to a general size description
      const miscSize = getRowValue(row, "Size", "size");
      if (miscSize && !baseData.sizeW) {
        // Store misc size as text in brand field if no dimensions
        baseData.brand = miscSize;
      }
      break;
    }
    case "SHT-INVENTORY": {
      // Combined sheet-goods sheet; category column distinguishes ACM/HPL/SPL
      const rawCat = getRowValue(row, "Category", "category");
      category = normalizeCategory(rawCat) || "ACM_SHT";
      partName = getRowValue(row, "Part_Name", "part_name") || baseData.color || "Sheet Goods";
      break;
    }
  }

  return { ...baseData, category, partName };
}

/**
 * Process an Excel workbook buffer and import its data.
 * Shared by both the route handler and Server Action.
 */
export async function processImportWorkbook(
  buffer: ArrayBuffer,
  clearBeforeImport: boolean,
): Promise<{ success: true; report: ImportReport } | { success: false; error: string }> {
  const workbook = XLSX.read(buffer, { type: "array" });

  // Step 1: Apply sheet name aliases for the new xlsx format.
  // e.g. "EXT-INVENTORY" → "Extrusion_Inventory", "LOCATIONS" → "Locations"
  for (const [alias, target] of Object.entries(SHEET_NAME_ALIASES)) {
    if (workbook.SheetNames.includes(alias) && !workbook.SheetNames.includes(target)) {
      workbook.Sheets[target] = workbook.Sheets[alias];
      workbook.SheetNames.push(target);
    }
  }

  // Step 2: Remap unrecognized sheets by detecting their type from column headers.
  // This allows files with default sheet names like "Sheet1" to import correctly.
  const hasKnownSheets = workbook.SheetNames.some((n: string) => ALL_KNOWN_SHEETS.has(n));
  if (!hasKnownSheets) {
    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      const type = detectSheetType(sheet);
      if (type === "parts") {
        workbook.Sheets["Parts"] = sheet;
        workbook.SheetNames.push("Parts");
      } else if (type === "locations") {
        workbook.Sheets["Locations"] = sheet;
        workbook.SheetNames.push("Locations");
      } else if (type === "inventory") {
        workbook.Sheets["Misc_Inventory"] = sheet;
        workbook.SheetNames.push("Misc_Inventory");
      }
    }
  }

  // Safety check: if clearing, verify the workbook has at least some data rows
  if (clearBeforeImport) {
    let totalDataRows = 0;
    for (const sheetName of workbook.SheetNames) {
      const rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);
      totalDataRows += rows.length;
    }
    if (totalDataRows === 0) {
      return {
        success: false,
        error:
          "The workbook has no data rows to import. Clear & import was cancelled to prevent data loss. " +
          `Found sheets: [${workbook.SheetNames.join(", ")}]. ` +
          "Add data rows to your spreadsheet before importing with clear enabled.",
      };
    }
  }

  const report: ImportReport = {
    parts: { created: 0, updated: 0, errors: [] },
    locations: { created: 0, updated: 0, errors: [] },
    inventory: { created: 0, updated: 0, errors: [] },
  };

  // Clear all existing data if requested (order matters due to FK constraints)
  if (clearBeforeImport) {
    await db.delete(schema.inventoryMovements);
    await db.delete(schema.inventory);
    await db.delete(schema.parts);
    await db.delete(schema.locations);
    report.cleared = true;
  }

  // Process parts summary sheet(s) from either old or new workbook format
  const partsSheetName = PARTS_SHEETS.find((name) => workbook.SheetNames.includes(name));
  if (partsSheetName) {
    const partsSheet = workbook.Sheets[partsSheetName];
    const partsData = readSheetRows(partsSheet);

    for (const row of partsData) {
      try {
        const partName = String(row["Part_Name"] || row["part_name"] || row["Name"] || row["name"] || "").trim();
        // Fall back to Part_Name as the SKU for catalogs that omit a separate Part_ID
        const partId = String(row["Part_ID"] || row["part_id"] || partName || "").trim();
        const color = getRowValue(row, "Color", "color");
        const category = getRowValue(row, "Category", "category");
        const jobNumber = getRowValue(row, "Job_Number", "job_number");
        const sizeW = getNumericValue(row, "Size_W", "size_w");
        const sizeL = getNumericValue(row, "Size_L", "size_l");
        const thickness = getNumericValue(row, "Thickness_mm", "thickness_mm");
        const brand = getRowValue(row, "Brand", "brand");
        const pallet = getRowValue(row, "Pallet", "pallet");
        const unit = getRowValue(row, "Unit", "unit");
        const profileImage = getRowValue(row, "Profile_Image", "profile_image");

        if (!partId || !partName) {
          report.parts.errors.push(`Missing Part_ID or Part_Name in row`);
          continue;
        }

        const normalizedCategory = category ? normalizeCategory(category) || category : null;

        // Check if part exists
        const existing = await db
          .select()
          .from(schema.parts)
          .where(eq(schema.parts.sku, partId))
          .limit(1);

        if (existing.length > 0) {
          await db
            .update(schema.parts)
            .set({
              name: partName,
              color: color || null,
              category: normalizedCategory,
              jobNumber: jobNumber || null,
              width: sizeW,
              length: sizeL,
              thickness,
              brand: brand || null,
              pallet: pallet || null,
              unit: unit || null,
              imageUrl: profileImage || null,
            })
            .where(eq(schema.parts.sku, partId));
          report.parts.updated++;
        } else {
          await db.insert(schema.parts).values({
            sku: partId,
            name: partName,
            color: color || null,
            category: normalizedCategory,
            jobNumber: jobNumber || null,
            width: sizeW,
            length: sizeL,
            thickness,
            brand: brand || null,
            pallet: pallet || null,
            unit: unit || null,
            imageUrl: profileImage || null,
          });
          report.parts.created++;
        }
      } catch (err) {
        report.parts.errors.push(
          `Error processing part: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }
  }

  // Process Locations sheet
  if (workbook.SheetNames.includes("Locations")) {
    const locationsSheet = workbook.Sheets["Locations"];
    const locationsData = readSheetRows(locationsSheet);

    for (const row of locationsData) {
      try {
        const locationId = String(row["Location_ID"] || row["location_id"] || "").trim();
        const type = row["Type"] || row["type"];
        const zone = row["Zone"] || row["zone"] || row["Direction"] || row["direction"];

        if (!locationId) {
          report.locations.errors.push(`Missing Location_ID in row`);
          continue;
        }

        const existing = await db
          .select()
          .from(schema.locations)
          .where(eq(schema.locations.code, locationId))
          .limit(1);

        if (existing.length > 0) {
          await db
            .update(schema.locations)
            .set({
              type: type ? String(type) : null,
              zone: zone ? String(zone) : null,
            })
            .where(eq(schema.locations.code, locationId));
          report.locations.updated++;
        } else {
          await db.insert(schema.locations).values({
            code: locationId,
            type: type ? String(type) : null,
            zone: zone ? String(zone) : null,
          });
          report.locations.created++;
        }
      } catch (err) {
        report.locations.errors.push(
          `Error processing location: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }
  }

  // Process Inventory sheets
  for (const sheetName of INVENTORY_SHEETS) {
    if (!workbook.SheetNames.includes(sheetName)) continue;

    const inventorySheet = workbook.Sheets[sheetName];
    const inventoryData = readSheetRows(inventorySheet);

    for (const row of inventoryData) {
      try {
        // Get Part_ID - either from row or auto-generate
        let partIdStr = getRowValue(row, "Part_ID", "part_id");
        if (!partIdStr) {
          partIdStr = generatePartId(sheetName, row);
        }

        const locationIdStr = getRowValue(row, "Location_ID", "location_id");
        const quantity = getNumericValue(row, "Quantity", "quantity", "Qty") || 0;

        if (!partIdStr || !locationIdStr) {
          continue; // Skip rows without both IDs
        }

        // Extract all part data from row
        const partData = extractPartData(sheetName, row);
        const partName = partData.partName || partIdStr;

        // Look up part UUID
        let partResult = await db
          .select()
          .from(schema.parts)
          .where(eq(schema.parts.sku, partIdStr))
          .limit(1);

        // If part doesn't exist, create it with all extracted data
        if (partResult.length === 0) {
          const instanceId = generateInstanceId({
            partName,
            jobNumber: partData.jobNumber,
            width: partData.sizeW,
            length: partData.sizeL,
            thickness: partData.thickness,
            brand: partData.brand,
            color: partData.color,
          });
          await db.insert(schema.parts).values({
            sku: partIdStr,
            name: partName,
            color: partData.color,
            category: partData.category,
            jobNumber: partData.jobNumber,
            width: partData.sizeW,
            length: partData.sizeL,
            thickness: partData.thickness,
            brand: partData.brand,
            pallet: partData.pallet,
            unit: partData.unit,
            instanceId,
          });
          report.parts.created++;

          partResult = await db
            .select()
            .from(schema.parts)
            .where(eq(schema.parts.sku, partIdStr))
            .limit(1);
        } else {
          // Update existing part with new data if fields are empty
          const existing = partResult[0];
          const updates: Partial<typeof partData & { name: string; width: number | null; length: number | null }> = {};

          if (!existing.jobNumber && partData.jobNumber) updates.jobNumber = partData.jobNumber;
          if (!existing.width && partData.sizeW) updates.width = partData.sizeW;
          if (!existing.length && partData.sizeL) updates.length = partData.sizeL;
          if (!existing.thickness && partData.thickness) updates.thickness = partData.thickness;
          if (!existing.brand && partData.brand) updates.brand = partData.brand;
          if (!existing.pallet && partData.pallet) updates.pallet = partData.pallet;
          if (!existing.unit && partData.unit) updates.unit = partData.unit;
          if (!existing.category && partData.category) updates.category = partData.category;
          if (!existing.color && partData.color) updates.color = partData.color;

          if (Object.keys(updates).length > 0) {
            await db
              .update(schema.parts)
              .set(updates)
              .where(eq(schema.parts.sku, partIdStr));
            report.parts.updated++;
          }
        }

        // Look up location UUID
        let locationResult = await db
          .select()
          .from(schema.locations)
          .where(eq(schema.locations.code, locationIdStr))
          .limit(1);

        // If location doesn't exist, create it
        if (locationResult.length === 0) {
          await db.insert(schema.locations).values({
            code: locationIdStr,
            type: null,
            zone: null,
          });
          report.locations.created++;

          locationResult = await db
            .select()
            .from(schema.locations)
            .where(eq(schema.locations.code, locationIdStr))
            .limit(1);
        }

        if (partResult.length === 0 || locationResult.length === 0) {
          report.inventory.errors.push(
            `Could not find/create part "${partIdStr}" or location "${locationIdStr}"`
          );
          continue;
        }

        const partUuid = partResult[0].id;
        const locationUuid = locationResult[0].id;

        // Upsert inventory
        const existingInventory = await db
          .select()
          .from(schema.inventory)
          .where(
            and(
              eq(schema.inventory.partId, partUuid),
              eq(schema.inventory.locationId, locationUuid)
            )
          )
          .limit(1);

        if (existingInventory.length > 0) {
          await db
            .update(schema.inventory)
            .set({
              quantity: Math.max(0, Math.round(quantity)),
              updatedAt: new Date(),
            })
            .where(eq(schema.inventory.id, existingInventory[0].id));
          report.inventory.updated++;
        } else {
          await db.insert(schema.inventory).values({
            partId: partUuid,
            locationId: locationUuid,
            quantity: Math.max(0, Math.round(quantity)),
          });
          report.inventory.created++;
        }
      } catch (err) {
        report.inventory.errors.push(
          `Error in ${sheetName}: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }
  }

  return { success: true, report };
}
