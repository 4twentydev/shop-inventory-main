import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { ilike, or, eq, and, sql, count, inArray } from "drizzle-orm";
import { CATALOG_PART_NAMES_ARRAY } from "@/lib/parts-catalog";
import { resolveExtrusionProfileImage } from "@/lib/profile-images";

export async function POST(request: Request) {
  try {
    await requireAdmin();

    const body = await request.json();
    const {
      partId,
      partName,
      color,
      category,
      jobNumber,
      sizeW,
      sizeL,
      thickness,
      brand,
      pallet,
      unit,
      profileImage,
    } = body;

    // Validate required fields
    if (!partId || !partId.trim()) {
      return NextResponse.json({ error: "Part ID is required" }, { status: 400 });
    }

    if (!partName || !partName.trim()) {
      return NextResponse.json({ error: "Part name is required" }, { status: 400 });
    }

    // Check if part ID already exists
    const existing = await db
      .select()
      .from(schema.parts)
      .where(eq(schema.parts.sku, partId.trim()))
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json(
        { error: "Part ID already exists" },
        { status: 400 }
      );
    }

    // Create new part
    const newPart = await db
      .insert(schema.parts)
      .values({
        sku: partId.trim(),
        name: partName.trim(),
        color: color?.trim() || null,
        category: category?.trim() || null,
        jobNumber: jobNumber?.trim() || null,
        width: sizeW ? (isNaN(parseFloat(sizeW)) ? null : parseFloat(sizeW)) : null,
        length: sizeL ? (isNaN(parseFloat(sizeL)) ? null : parseFloat(sizeL)) : null,
        thickness: thickness ? (isNaN(parseFloat(thickness)) ? null : parseFloat(thickness)) : null,
        brand: brand?.trim() || null,
        pallet: pallet?.trim() || null,
        unit: unit?.trim() || null,
        imageUrl: profileImage?.trim() || null,
      })
      .returning();

    return NextResponse.json({ part: newPart[0] }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "Admin access required") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Part creation error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create part" },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  try {
    await requireAdmin();

    const url = new URL(request.url);
    const query = url.searchParams.get("query") || "";
    const category = url.searchParams.get("category") || "";
    const page = parseInt(url.searchParams.get("page") || "1");
    const limit = Math.min(parseInt(url.searchParams.get("limit") || "250"), 250);
    const offset = (page - 1) * limit;

    // Build where conditions — always filter to catalog parts only
    const conditions = [];
    conditions.push(inArray(schema.parts.name, CATALOG_PART_NAMES_ARRAY));

    if (query) {
      const searchPattern = `%${query}%`;
      conditions.push(
        or(
          ilike(schema.parts.sku, searchPattern),
          ilike(schema.parts.name, searchPattern),
          ilike(schema.parts.color, searchPattern),
          ilike(schema.parts.brand, searchPattern),
          ilike(schema.parts.jobNumber, searchPattern)
        )
      );
    }

    if (category) {
      conditions.push(eq(schema.parts.category, category));
    }

    // Get total count
    const countResult = await db
      .select({ count: count() })
      .from(schema.parts)
      .where(conditions.length > 0 ? and(...conditions) : undefined);

    const totalCount = countResult[0]?.count || 0;

    // Get parts with total quantity aggregation
    const partsWithQty = await db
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
        createdAt: schema.parts.createdAt,
        totalQty: sql<number>`COALESCE(SUM(${schema.inventory.quantity}), 0)`.as("total_qty"),
      })
      .from(schema.parts)
      .leftJoin(schema.inventory, eq(schema.parts.id, schema.inventory.partId))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .groupBy(schema.parts.id)
      .orderBy(schema.parts.sku)
      .limit(limit)
      .offset(offset);

    // Get distinct categories for filter dropdown (catalog parts only)
    const categories = await db
      .selectDistinct({ category: schema.parts.category })
      .from(schema.parts)
      .where(
        and(
          sql`${schema.parts.category} IS NOT NULL`,
          inArray(schema.parts.name, CATALOG_PART_NAMES_ARRAY)
        )
      );

    const parts = partsWithQty.map((part) => ({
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
        totalPages: Math.ceil(totalCount / limit),
      },
      categories: categories.map(c => c.category).filter(Boolean),
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Admin access required") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Parts list error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to fetch parts" },
      { status: 500 }
    );
  }
}
