import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { eq, and, sql } from "drizzle-orm";

export async function POST(request: Request) {
  try {
    const user = await requireAuth();
    const { partId, locationId, deltaQty, reason, jobNumber, note } = await request.json();

    if (!partId || !locationId || deltaQty === undefined || deltaQty === 0) {
      return NextResponse.json(
        { error: "partId, locationId, and non-zero deltaQty are required" },
        { status: 400 }
      );
    }

    if (reason && !["TAKE", "RETURN"].includes(reason)) {
      return NextResponse.json(
        { error: "reason must be TAKE or RETURN" },
        { status: 400 }
      );
    }

    // Verify part exists
    const [part] = await db
      .select()
      .from(schema.parts)
      .where(eq(schema.parts.id, partId))
      .limit(1);

    if (!part) {
      return NextResponse.json({ error: "Part not found" }, { status: 404 });
    }

    // Verify location exists
    const [location] = await db
      .select()
      .from(schema.locations)
      .where(eq(schema.locations.id, locationId))
      .limit(1);

    if (!location) {
      return NextResponse.json({ error: "Location not found" }, { status: 404 });
    }

    // For TAKE, check current inventory
    if (deltaQty < 0) {
      const [existing] = await db
        .select()
        .from(schema.inventory)
        .where(
          and(
            eq(schema.inventory.partId, partId),
            eq(schema.inventory.locationId, locationId)
          )
        )
        .limit(1);

      if (!existing || existing.qty + deltaQty < 0) {
        return NextResponse.json(
          { error: "Insufficient quantity" },
          { status: 400 }
        );
      }
    }

    // Upsert inventory record
    await db
      .insert(schema.inventory)
      .values({
        partId,
        locationId,
        qty: deltaQty,
      })
      .onConflictDoUpdate({
        target: [schema.inventory.partId, schema.inventory.locationId],
        set: {
          qty: sql`${schema.inventory.qty} + ${deltaQty}`,
          updatedAt: new Date(),
        },
      });

    // Record the move
    const [move] = await db
      .insert(schema.inventoryMoves)
      .values({
        userId: user.id,
        partId,
        locationId,
        deltaQty,
        reason: reason || (deltaQty > 0 ? "RETURN" : "TAKE"),
        jobNumber: jobNumber || null,
        note: note || null,
      })
      .returning();

    return NextResponse.json({ success: true, move });
  } catch (error: any) {
    if (error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Move error:", error);
    return NextResponse.json({ error: "Move failed" }, { status: 500 });
  }
}
