import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { eq, and, desc, gte, lte, sql, count } from "drizzle-orm";

export async function GET(request: Request) {
  try {
    const user = await requireAdmin();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "50", 10);
    const partId = searchParams.get("partId");
    const userId = searchParams.get("userId");
    const locationId = searchParams.get("locationId");
    const dateFrom = searchParams.get("dateFrom");
    const dateTo = searchParams.get("dateTo");
    const offset = (page - 1) * limit;

    const conditions = [];

    if (partId) {
      conditions.push(eq(schema.inventoryMoves.partId, partId));
    }
    if (userId) {
      conditions.push(eq(schema.inventoryMoves.userId, userId));
    }
    if (locationId) {
      conditions.push(eq(schema.inventoryMoves.locationId, locationId));
    }
    if (dateFrom) {
      conditions.push(gte(schema.inventoryMoves.ts, new Date(dateFrom)));
    }
    if (dateTo) {
      conditions.push(lte(schema.inventoryMoves.ts, new Date(dateTo)));
    }

    const where = conditions.length > 0 ? and(...conditions) : undefined;

    const [moves, totalResult] = await Promise.all([
      db
        .select({
          id: schema.inventoryMoves.id,
          ts: schema.inventoryMoves.ts,
          deltaQty: schema.inventoryMoves.deltaQty,
          reason: schema.inventoryMoves.reason,
          jobNumber: schema.inventoryMoves.jobNumber,
          note: schema.inventoryMoves.note,
          userId: schema.inventoryMoves.userId,
          userName: schema.users.name,
          partUuid: schema.inventoryMoves.partId,
          partId: schema.parts.partId,
          partName: schema.parts.partName,
          locationUuid: schema.inventoryMoves.locationId,
          locationName: schema.locations.name,
          locationId: schema.locations.locationId,
        })
        .from(schema.inventoryMoves)
        .leftJoin(schema.users, eq(schema.inventoryMoves.userId, schema.users.id))
        .leftJoin(schema.parts, eq(schema.inventoryMoves.partId, schema.parts.id))
        .leftJoin(schema.locations, eq(schema.inventoryMoves.locationId, schema.locations.id))
        .where(where)
        .orderBy(desc(schema.inventoryMoves.ts))
        .limit(limit)
        .offset(offset),
      db
        .select({ total: count() })
        .from(schema.inventoryMoves)
        .where(where),
    ]);

    const total = totalResult[0]?.total ?? 0;

    return NextResponse.json({
      moves,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error("Failed to fetch moves:", error);
    return NextResponse.json(
      { error: "Failed to fetch moves" },
      { status: 500 }
    );
  }
}
