import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { eq, and, sql } from "drizzle-orm";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  let step = "init";
  try {
    step = "auth";
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    step = "parse_body";
    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON in request body" },
        { status: 400 }
      );
    }
    const { partId, locationId, deltaQty, reason, note, jobNumber } = body;

    // Validate required fields
    if (!partId || !locationId || deltaQty === undefined) {
      return NextResponse.json(
        { error: "Missing required fields: partId, locationId, deltaQty" },
        { status: 400 }
      );
    }

    if (!Number.isInteger(deltaQty) || deltaQty === 0) {
      return NextResponse.json(
        { error: "deltaQty must be a non-zero integer" },
        { status: 400 }
      );
    }

    if (!UUID_RE.test(partId) || !UUID_RE.test(locationId)) {
      return NextResponse.json(
        { error: "Invalid partId or locationId format" },
        { status: 400 }
      );
    }

    // Verify part exists
    step = "verify_part";
    const partResult = await db
      .select({ id: schema.parts.id })
      .from(schema.parts)
      .where(eq(schema.parts.id, partId))
      .limit(1);

    if (partResult.length === 0) {
      return NextResponse.json({ error: "Part not found" }, { status: 404 });
    }

    // Verify location exists
    step = "verify_location";
    const locationResult = await db
      .select({ id: schema.locations.id })
      .from(schema.locations)
      .where(eq(schema.locations.id, locationId))
      .limit(1);

    if (locationResult.length === 0) {
      return NextResponse.json({ error: "Location not found" }, { status: 404 });
    }

    // Get or create inventory record
    step = "get_inventory";
    const inventoryResult = await db
      .select({ id: schema.inventory.id, quantity: schema.inventory.quantity })
      .from(schema.inventory)
      .where(
        and(
          eq(schema.inventory.partId, partId),
          eq(schema.inventory.locationId, locationId)
        )
      )
      .limit(1);

    let inventoryId: string;
    let newQty: number;
    const isNewRecord = inventoryResult.length === 0;

    if (isNewRecord) {
      // Create new inventory record (for returns to new locations)
      if (deltaQty < 0) {
        return NextResponse.json(
          { error: "Cannot take from location with no inventory" },
          { status: 400 }
        );
      }

      // Upsert to handle race conditions where a concurrent request creates the record first
      step = "create_inventory";
      const newInventory = await db
        .insert(schema.inventory)
        .values({
          partId,
          locationId,
          quantity: deltaQty,
        })
        .onConflictDoUpdate({
          target: [schema.inventory.partId, schema.inventory.locationId],
          set: {
            quantity: sql`${schema.inventory.quantity} + ${deltaQty}`,
            updatedAt: new Date(),
          },
        })
        .returning();

      if (!newInventory[0]) {
        return NextResponse.json(
          { error: "Failed to create inventory record" },
          { status: 500 }
        );
      }

      inventoryId = newInventory[0].id;
      newQty = Number(newInventory[0].quantity);
    } else {
      inventoryId = inventoryResult[0].id;
      const currentQty = Number(inventoryResult[0].quantity);

      // Check if taking would result in negative quantity
      newQty = currentQty + deltaQty;
      if (newQty < 0) {
        return NextResponse.json(
          {
            error: `Insufficient quantity. Current: ${currentQty}, Requested: ${Math.abs(
              deltaQty
            )}`,
          },
          { status: 400 }
        );
      }

      // Update existing inventory record
      step = "update_inventory";
      await db
        .update(schema.inventory)
        .set({
          quantity: newQty,
          updatedAt: new Date(),
        })
        .where(eq(schema.inventory.id, inventoryId));
    }

    // Create move record
    await db
      .insert(schema.inventoryMovements)
      .values({
        userId: user.id,
        partId,
        locationId,
        quantityChange: deltaQty,
        reason: reason || null,
        note: note || null,
        jobNumber: jobNumber || null,
      });

    return NextResponse.json({
      success: true,
      newQty,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const errMsg = error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : JSON.stringify(error);
    console.error(`Move error at step "${step}":`, error);
    return NextResponse.json(
      { error: `Move failed [${step}]: ${errMsg}` },
      { status: 500 }
    );
  }
}
