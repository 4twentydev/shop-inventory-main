import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { ilike, or, eq, sql, and, count } from "drizzle-orm";

export async function GET(request: Request) {
  try {
    await requireAuth();

    const url = new URL(request.url);
    const search = url.searchParams.get("search") || "";
    const category = url.searchParams.get("category") || "";
    const page = parseInt(url.searchParams.get("page") || "1");
    const limit = Math.min(parseInt(url.searchParams.get("limit") || "24"), 100);
    const offset = (page - 1) * limit;

    const conditions = [];

    if (search) {
      conditions.push(
        or(
          ilike(schema.parts.partName, `%${search}%`),
          ilike(schema.parts.partId, `%${search}%`)
        )
      );
    }

    if (category) {
      conditions.push(eq(schema.parts.category, category));
    }

    const where = conditions.length > 0
      ? conditions.length === 1
        ? conditions[0]
        : and(...conditions)
      : undefined;

    // Get total count
    const [{ total }] = await db
      .select({ total: count() })
      .from(schema.parts)
      .where(where);

    // Get parts with inventory totals
    const parts = await db
      .select({
        id: schema.parts.id,
        partId: schema.parts.partId,
        partName: schema.parts.partName,
        category: schema.parts.category,
        profileImage: schema.parts.profileImage,
        attributes: schema.parts.attributes,
        createdAt: schema.parts.createdAt,
        totalQty: sql<number>`COALESCE(SUM(${schema.inventory.qty}), 0)`.as("totalQty"),
      })
      .from(schema.parts)
      .leftJoin(schema.inventory, eq(schema.parts.id, schema.inventory.partId))
      .where(where)
      .groupBy(schema.parts.id)
      .orderBy(schema.parts.partName)
      .limit(limit)
      .offset(offset);

    return NextResponse.json({ parts, total });
  } catch (error: any) {
    if (error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Parts error:", error);
    return NextResponse.json({ error: "Failed to fetch parts" }, { status: 500 });
  }
}
