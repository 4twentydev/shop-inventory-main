import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { eq, ilike, or, sql, count, exists } from "drizzle-orm";
import { resolveExtrusionProfileImage } from "@/lib/profile-images";

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const query = searchParams.get("query") || "";
    const category = searchParams.get("category");
    const location = searchParams.get("location");
    const limit = Math.min(parseInt(searchParams.get("limit") || "250"), 250);
    const page = Math.max(parseInt(searchParams.get("page") || "1"), 1);
    const offset = (page - 1) * limit;

    // Build where conditions
    const whereConditions = [];
    if (query) {
      const searchPattern = `%${query}%`;
      whereConditions.push(
        or(
          ilike(schema.parts.sku, searchPattern),
          ilike(schema.parts.name, searchPattern),
          ilike(schema.parts.color, searchPattern),
          ilike(schema.parts.category, searchPattern),
          ilike(schema.parts.jobNumber, searchPattern),
          ilike(schema.parts.brand, searchPattern),
          ilike(schema.parts.pallet, searchPattern),
          ilike(schema.parts.unit, searchPattern),
          // Cast numeric fields to text for searching (e.g., searching "62" finds 62x196 panels)
          sql`CAST(${schema.parts.width} AS TEXT) ILIKE ${searchPattern}`,
          sql`CAST(${schema.parts.length} AS TEXT) ILIKE ${searchPattern}`,
          sql`CAST(${schema.parts.thickness} AS TEXT) ILIKE ${searchPattern}`
        )
      );
    }
    if (category) {
      whereConditions.push(eq(schema.parts.category, category));
    }

    // Only show parts that have stock > 0 or have move history
    const hasMovesSubquery = exists(
      db
        .select({ one: sql`1` })
        .from(schema.inventoryMovements)
        .where(eq(schema.inventoryMovements.partId, schema.parts.id))
    );
    const activePartFilter = or(
      sql`COALESCE(SUM(${schema.inventory.quantity}), 0) > 0`,
      hasMovesSubquery
    );

    // Get total count for pagination (only parts with stock or history)
    let countQuery = db
      .select({ total: count() })
      .from(schema.parts)
      .leftJoin(schema.inventory, eq(schema.parts.id, schema.inventory.partId));
    for (const condition of whereConditions) {
      if (condition) {
        countQuery = countQuery.where(condition) as typeof countQuery;
      }
    }
    const countResult = await (countQuery as typeof countQuery)
      .groupBy(schema.parts.id)
      .having(activePartFilter);
    const totalCount = countResult.length;
    const totalPages = Math.ceil(totalCount / limit);

    // Build the query with aggregated inventory quantities
    let partsQuery = db
      .select({
        id: schema.parts.id,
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
        imageUrl: schema.parts.imageUrl,
        totalQty: sql<number>`COALESCE(SUM(${schema.inventory.quantity}), 0)`.as(
          "total_qty"
        ),
      })
      .from(schema.parts)
      .leftJoin(schema.inventory, eq(schema.parts.id, schema.inventory.partId))
      .groupBy(schema.parts.id)
      .having(activePartFilter)
      .limit(limit)
      .offset(offset);

    // Apply where conditions
    for (const condition of whereConditions) {
      if (condition) {
        partsQuery = partsQuery.where(condition) as typeof partsQuery;
      }
    }

    const parts = (await partsQuery).map((part) => ({
      ...part,
      imageUrl: resolveExtrusionProfileImage({
        category: part.category,
        partName: part.name,
        sku: part.sku,
        color: part.color,
        imageUrl: part.imageUrl,
      }),
    }));

    return NextResponse.json({
      parts,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages,
      },
    });
  } catch (error) {
    console.error("Parts search error:", error);
    return NextResponse.json(
      { error: "Failed to search parts" },
      { status: 500 }
    );
  }
}
