import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import * as XLSX from "xlsx";
import { eq, sql } from "drizzle-orm";

// Force Node.js runtime so xlsx can use its full feature set without
// "Unable to add filesystem: <illegal path>" errors on edge/serverless.
export const runtime = "nodejs";

/** Extrusion category codes (matches the "Extrusions" group in parts-catalog). */
const EXTRUSION_CATEGORIES = new Set([
  "DRY_EXT", "PER_EXT", "SRS_EXT", "WET_EXT", "CLIP_EXT", "OTHER_EXT", "HPL_EXT", "FC_EXT",
]);

/**
 * Map a part category to the inventory sheet name used by the import route.
 * Sheet names MUST match the INVENTORY_SHEETS array in /api/admin/import.
 */
function categoryToSheetName(category: string | null): string {
  if (!category) return "Misc_Inventory";
  if (EXTRUSION_CATEGORIES.has(category)) return "Extrusion_Inventory";
  switch (category) {
    case "ACM_SHT":
      return "ACM_Inventory";
    case "FC_SHT":
      return "SPL_inventory"; // lowercase 'i' matches import
    case "HPL_SHT":
      return "HPL_Inventory";
    case "RIVET":
      return "Rivet_Inventory";
    default:
      return "Misc_Inventory";
  }
}

export async function GET() {
  try {
    await requireAdmin();

    // Fetch all parts
    const parts = await db.select().from(schema.parts);

    // Fetch all locations
    const locations = await db.select().from(schema.locations);

    // Fetch total quantity per part (summed across all locations)
    const partTotals = await db
      .select({
        partId: schema.inventory.partId,
        totalQty: sql<number>`coalesce(sum(${schema.inventory.quantity}), 0)`.as("totalQty"),
      })
      .from(schema.inventory)
      .groupBy(schema.inventory.partId);

    const totalQtyByPartId = new Map(
      partTotals.map((row) => [row.partId, Number(row.totalQty)])
    );

    // Fetch all inventory with joins
    const inventoryData = await db
      .select({
        sku: schema.parts.sku,
        name: schema.parts.name,
        color: schema.parts.color,
        category: schema.parts.category,
        jobNumber: schema.parts.jobNumber,
        width: schema.parts.width,
        length: schema.parts.length,
        thickness: schema.parts.thickness,
        brand: schema.parts.brand,
        pallet: schema.parts.pallet,
        unit: schema.parts.unit,
        code: schema.locations.code,
        locationType: schema.locations.type,
        locationZone: schema.locations.zone,
        quantity: schema.inventory.quantity,
      })
      .from(schema.inventory)
      .innerJoin(schema.parts, eq(schema.inventory.partId, schema.parts.id))
      .innerJoin(schema.locations, eq(schema.inventory.locationId, schema.locations.id));

    // Create workbook
    const workbook = XLSX.utils.book_new();

    // Add Parts sheet (includes Total_Quantity for visibility)
    const partsSheetData = parts.map((part) => ({
      Part_ID: part.sku,
      Part_Name: part.name,
      Color: part.color || "",
      Category: part.category || "",
      Job_Number: part.jobNumber || "",
      Size_W: part.width ?? "",
      Size_L: part.length ?? "",
      Thickness_mm: part.thickness ?? "",
      Brand: part.brand || "",
      Pallet: part.pallet || "",
      Unit: part.unit || "",
      Total_Quantity: totalQtyByPartId.get(part.id) ?? 0,
    }));
    const partsSheet = partsSheetData.length > 0
      ? XLSX.utils.json_to_sheet(partsSheetData)
      : XLSX.utils.aoa_to_sheet([["Part_ID", "Part_Name", "Color", "Category", "Job_Number", "Size_W", "Size_L", "Thickness_mm", "Brand", "Pallet", "Unit", "Total_Quantity"]]);
    XLSX.utils.book_append_sheet(workbook, partsSheet, "Parts");

    // Add Locations sheet
    const locationsSheetData = locations.map((location) => ({
      Location_ID: location.code,
      Type: location.type || "",
      Zone: location.zone || "",
    }));
    const locationsSheet = locationsSheetData.length > 0
      ? XLSX.utils.json_to_sheet(locationsSheetData)
      : XLSX.utils.aoa_to_sheet([["Location_ID", "Type", "Zone"]]);
    XLSX.utils.book_append_sheet(workbook, locationsSheet, "Locations");

    // Group inventory by category into sheets that match the import format
    const sheetOrder = [
      "Extrusion_Inventory",
      "ACM_Inventory",
      "SPL_inventory",
      "HPL_Inventory",
      "Rivet_Inventory",
      "Misc_Inventory",
    ];
    const inventoryBySheet: Record<string, typeof inventoryData> = {};
    for (const name of sheetOrder) {
      inventoryBySheet[name] = [];
    }

    for (const item of inventoryData) {
      const sheetName = categoryToSheetName(item.category);
      inventoryBySheet[sheetName].push(item);
    }

    // Add category-specific inventory sheets (skip empty ones)
    for (const sheetName of sheetOrder) {
      const items = inventoryBySheet[sheetName];
      if (items.length === 0) continue;

      const sheetData = items.map((item) => ({
        Part_ID: item.sku,
        Part_Name: item.name,
        Color: item.color || "",
        Category: item.category || "",
        Job_Number: item.jobNumber || "",
        Size_W: item.width ?? "",
        Size_L: item.length ?? "",
        Thickness_mm: item.thickness ?? "",
        Brand: item.brand || "",
        Pallet: item.pallet || "",
        Unit: item.unit || "",
        Location_ID: item.code,
        Location_Type: item.locationType || "",
        Location_Zone: item.locationZone || "",
        Quantity: item.quantity,
      }));
      const sheet = XLSX.utils.json_to_sheet(sheetData);
      XLSX.utils.book_append_sheet(workbook, sheet, sheetName);
    }

    // Generate buffer as Uint8Array for broad Next.js runtime compatibility
    const xlsxOutput = XLSX.write(workbook, { type: "array", bookType: "xlsx" });
    const buffer = new Uint8Array(xlsxOutput);

    // Return as downloadable file
    return new NextResponse(buffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="inventory-export-${new Date().toISOString().split("T")[0]}.xlsx"`,
      },
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Admin access required") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Export error:", error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Export failed",
      },
      { status: 500 }
    );
  }
}
