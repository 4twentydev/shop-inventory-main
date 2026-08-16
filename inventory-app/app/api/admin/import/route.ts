import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import * as XLSX from "xlsx";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const user = await requireAdmin();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json(
        { error: "No file uploaded" },
        { status: 400 }
      );
    }

    if (!file.name.endsWith(".xlsx") && !file.name.endsWith(".xls")) {
      return NextResponse.json(
        { error: "File must be an .xlsx or .xls file" },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const workbook = XLSX.read(buffer, { type: "buffer" });

    const summary = {
      categories: 0,
      locations: 0,
      parts: 0,
      inventory: 0,
      errors: [] as string[],
    };

    // Gather all column definitions from all sheets
    const allHeaders = new Map<string, string>();

    // Fetch existing column definitions to know which are ID components
    const existingColDefs = await db
      .select()
      .from(schema.columnDefinitions);
    const idComponentKeys = new Set(
      existingColDefs.filter((c) => c.isIdComponent).map((c) => c.columnKey)
    );

    // Fetch existing categories for matching inventory sheets
    const existingCategories = await db
      .select()
      .from(schema.categories);
    const categoryNames = new Set(
      existingCategories.map((c) => c.name.toLowerCase())
    );

    // 1. Process "categories" sheet
    const categoriesSheetName = workbook.SheetNames.find(
      (name) => name.toLowerCase() === "categories"
    );
    if (categoriesSheetName) {
      const sheet = workbook.Sheets[categoriesSheetName];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

      for (const row of rows) {
        try {
          const name = String(row["Name"] || row["name"] || "").trim();
          const displayName = String(row["Display Name"] || row["displayName"] || row["display_name"] || name).trim();
          const sortOrder = parseInt(String(row["Sort Order"] || row["sortOrder"] || row["sort_order"] || "0"), 10);

          if (!name) continue;

          await db
            .insert(schema.categories)
            .values({ name, displayName, sortOrder })
            .onConflictDoUpdate({
              target: schema.categories.name,
              set: { displayName, sortOrder },
            });

          categoryNames.add(name.toLowerCase());
          summary.categories++;
        } catch (err) {
          summary.errors.push(`Category row error: ${String(err)}`);
        }
      }
    }

    // 2. Process "zones" sheet → locations
    const zonesSheetName = workbook.SheetNames.find(
      (name) => name.toLowerCase() === "zones"
    );
    if (zonesSheetName) {
      const sheet = workbook.Sheets[zonesSheetName];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

      for (const row of rows) {
        try {
          const locationId = String(row["Location ID"] || row["locationId"] || row["location_id"] || "").trim();
          const name = String(row["Name"] || row["name"] || locationId).trim();
          const zone = String(row["Zone"] || row["zone"] || "").trim() || null;

          if (!locationId) continue;

          await db
            .insert(schema.locations)
            .values({ locationId, name, zone })
            .onConflictDoUpdate({
              target: schema.locations.locationId,
              set: { name, zone },
            });

          summary.locations++;
        } catch (err) {
          summary.errors.push(`Location row error: ${String(err)}`);
        }
      }
    }

    // 3. Process "parts list" sheet
    const partsSheetName = workbook.SheetNames.find(
      (name) => name.toLowerCase() === "parts list"
    );
    if (partsSheetName) {
      const sheet = workbook.Sheets[partsSheetName];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

      // Collect headers
      if (rows.length > 0) {
        for (const key of Object.keys(rows[0])) {
          allHeaders.set(key.toLowerCase().replace(/\s+/g, "_"), key);
        }
      }

      for (const row of rows) {
        try {
          const partName = String(row["Part Name"] || row["partName"] || row["part_name"] || "").trim();
          const category = String(row["Category"] || row["category"] || "").trim();
          const profileImage = String(row["Profile Image"] || row["profileImage"] || row["profile_image"] || "").trim() || null;

          if (!partName) continue;

          // Build partId from ID component columns or from Part Name + distinguishing columns
          const idParts: string[] = [];
          if (idComponentKeys.size > 0) {
            for (const key of idComponentKeys) {
              // Find the matching column in the row (case-insensitive)
              const matchedKey = Object.keys(row).find(
                (k) => k.toLowerCase().replace(/\s+/g, "_") === key
              );
              if (matchedKey && row[matchedKey]) {
                idParts.push(String(row[matchedKey]).trim());
              }
            }
          }

          // Fallback: use Part Name + Color + Size if no ID components defined
          if (idParts.length === 0) {
            idParts.push(partName);
            const color = row["Color"] || row["color"];
            if (color) idParts.push(String(color).trim());
            const size = row["Size"] || row["size"];
            if (size) idParts.push(String(size).trim());
          }

          const partId = idParts.join("_").replace(/\s+/g, "_").toUpperCase();

          // Collect all other columns as attributes
          const reservedKeys = new Set([
            "part name", "partname", "part_name",
            "category",
            "profile image", "profileimage", "profile_image",
          ]);
          const attributes: Record<string, string | number | null> = {};
          for (const [key, value] of Object.entries(row)) {
            if (!reservedKeys.has(key.toLowerCase().replace(/\s+/g, "_")) && value !== undefined && value !== "") {
              attributes[key] = typeof value === "string" || typeof value === "number" ? value : value === null ? null : String(value);
            }
          }

          await db
            .insert(schema.parts)
            .values({
              partId,
              partName,
              category,
              profileImage,
              attributes: Object.keys(attributes).length > 0 ? attributes : null,
            })
            .onConflictDoUpdate({
              target: schema.parts.partId,
              set: {
                partName,
                category,
                profileImage,
                attributes: Object.keys(attributes).length > 0 ? attributes : null,
              },
            });

          summary.parts++;
        } catch (err) {
          summary.errors.push(`Part row error: ${String(err)}`);
        }
      }
    }

    // 4. Process inventory sheets (sheets whose names match a category)
    for (const sheetName of workbook.SheetNames) {
      const normalized = sheetName.toLowerCase().trim();
      if (
        normalized === "categories" ||
        normalized === "zones" ||
        normalized === "parts list"
      ) {
        continue;
      }

      if (!categoryNames.has(normalized)) {
        continue;
      }

      const sheet = workbook.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

      // Collect headers
      if (rows.length > 0) {
        for (const key of Object.keys(rows[0])) {
          allHeaders.set(key.toLowerCase().replace(/\s+/g, "_"), key);
        }
      }

      for (const row of rows) {
        try {
          const partIdentifier = String(
            row["Part ID"] || row["partId"] || row["part_id"] ||
            row["Part Name"] || row["partName"] || row["part_name"] || ""
          ).trim();
          const locationIdentifier = String(
            row["Location"] || row["location"] ||
            row["Location ID"] || row["locationId"] || row["location_id"] || ""
          ).trim();
          const qty = parseInt(String(row["Quantity"] || row["quantity"] || row["Qty"] || row["qty"] || "0"), 10);

          if (!partIdentifier || !locationIdentifier) continue;

          // Look up the part by partId or partName
          const partRows = await db
            .select()
            .from(schema.parts)
            .where(eq(schema.parts.partId, partIdentifier))
            .limit(1);

          let part = partRows[0];
          if (!part) {
            const byName = await db
              .select()
              .from(schema.parts)
              .where(eq(schema.parts.partName, partIdentifier))
              .limit(1);
            part = byName[0];
          }

          if (!part) {
            summary.errors.push(`Inventory: Part not found "${partIdentifier}" in sheet "${sheetName}"`);
            continue;
          }

          // Look up location
          const locRows = await db
            .select()
            .from(schema.locations)
            .where(eq(schema.locations.locationId, locationIdentifier))
            .limit(1);

          let loc = locRows[0];
          if (!loc) {
            const byName = await db
              .select()
              .from(schema.locations)
              .where(eq(schema.locations.name, locationIdentifier))
              .limit(1);
            loc = byName[0];
          }

          if (!loc) {
            summary.errors.push(`Inventory: Location not found "${locationIdentifier}" in sheet "${sheetName}"`);
            continue;
          }

          // Upsert inventory
          const existing = await db
            .select()
            .from(schema.inventory)
            .where(
              eq(schema.inventory.partId, part.id)
            )
            .limit(100);

          const existingForLoc = existing.find((e) => e.locationId === loc.id);

          if (existingForLoc) {
            await db
              .update(schema.inventory)
              .set({ qty, updatedAt: new Date() })
              .where(eq(schema.inventory.id, existingForLoc.id));
          } else {
            await db.insert(schema.inventory).values({
              partId: part.id,
              locationId: loc.id,
              qty,
            });
          }

          summary.inventory++;
        } catch (err) {
          summary.errors.push(`Inventory row error in sheet "${sheetName}": ${String(err)}`);
        }
      }
    }

    // 5. Store/update column definitions for all headers found
    let sortOrder = existingColDefs.length;
    for (const [columnKey, displayName] of allHeaders) {
      try {
        const existing = existingColDefs.find((c) => c.columnKey === columnKey);
        if (!existing) {
          await db.insert(schema.columnDefinitions).values({
            columnKey,
            displayName,
            isIdComponent: false,
            sortOrder: sortOrder++,
          });
        }
      } catch {
        // Ignore duplicate key errors
      }
    }

    return NextResponse.json(summary);
  } catch (error) {
    console.error("Import failed:", error);
    return NextResponse.json(
      { error: "Import failed: " + String(error) },
      { status: 500 }
    );
  }
}
