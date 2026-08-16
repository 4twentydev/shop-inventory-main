import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { eq, and, sql } from "drizzle-orm";

export async function POST(request: Request) {
  try {
    const user = await requireAdmin();

    const { partId, sourceLocationId, destLocationId, qty } = await request.json();

    if (!partId || !sourceLocationId || !destLocationId || !qty || qty <= 0) {
      return NextResponse.json(
        { error: "partId, sourceLocationId, destLocationId, and positive qty are required" },
        { status: 400 }
      );
    }

    if (sourceLocationId === destLocationId) {
      return NextResponse.json(
        { error: "Source and destination must be different" },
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

    // Verify both locations exist
    const [sourceLoc] = await db
      .select()
      .from(schema.locations)
      .where(eq(schema.locations.id, sourceLocationId))
      .limit(1);

    if (!sourceLoc) {
      return NextResponse.json({ error: "Source location not found" }, { status: 404 });
    }

    const [destLoc] = await db
      .select()
      .from(schema.locations)
      .where(eq(schema.locations.id, destLocationId))
      .limit(1);

    if (!destLoc) {
      return NextResponse.json({ error: "Destination location not found" }, { status: 404 });
    }

    // Check source has sufficient quantity
    const [sourceInv] = await db
      .select()
      .from(schema.inventory)
      .where(
        and(
          eq(schema.inventory.partId, partId),
          eq(schema.inventory.locationId, sourceLocationId)
        )
      )
      .limit(1);

    if (!sourceInv || sourceInv.qty < qty) {
      return NextResponse.json(
        { error: "Insufficient quantity at source location" },
        { status: 400 }
      );
    }

    // Update source inventory (subtract)
    await db
      .update(schema.inventory)
      .set({
        qty: sourceInv.qty - qty,
        updatedAt: new Date(),
      })
      .where(eq(schema.inventory.id, sourceInv.id));

    // Upsert destination inventory (add)
    await db
      .insert(schema.inventory)
      .values({
        partId,
        locationId: destLocationId,
        qty,
      })
      .onConflictDoUpdate({
        target: [schema.inventory.partId, schema.inventory.locationId],
        set: {
          qty: sql`${schema.inventory.qty} + ${qty}`,
          updatedAt: new Date(),
        },
      });

    // Create two move records
    const [moveFrom] = await db
      .insert(schema.inventoryMoves)
      .values({
        userId: user.id,
        partId,
        locationId: sourceLocationId,
        deltaQty: -qty,
        reason: "TRANSFER",
        note: `Transfer to ${destLoc.name || destLoc.locationId}`,
      })
      .returning();

    const [moveTo] = await db
      .insert(schema.inventoryMoves)
      .values({
        userId: user.id,
        partId,
        locationId: destLocationId,
        deltaQty: qty,
        reason: "TRANSFER",
        note: `Transfer from ${sourceLoc.name || sourceLoc.locationId}`,
      })
      .returning();

    return NextResponse.json({ success: true, moves: [moveFrom, moveTo] });
  } catch (error: any) {
    if (error.message === "Unauthorized" || error.message === "Admin access required") {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    console.error("Transfer error:", error);
    return NextResponse.json({ error: "Transfer failed" }, { status: 500 });
  }
}
