import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { eq, and } from "drizzle-orm";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET() {
  return NextResponse.json(
    { error: "Method not allowed. Use POST to adjust inventory." },
    { status: 405 }
  );
}

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin();

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON in request body" },
        { status: 400 }
      );
    }
    const { partId, locationId, deltaQty, reason, note } = body;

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
    const partResult = await db
      .select({ id: schema.parts.id })
      .from(schema.parts)
      .where(eq(schema.parts.id, partId))
      .limit(1);

    if (partResult.length === 0) {
      return NextResponse.json({ error: "Part not found" }, { status: 404 });
    }

    // Verify location exists
    const locationResult = await db
      .select({ id: schema.locations.id })
      .from(schema.locations)
      .where(eq(schema.locations.id, locationId))
      .limit(1);

    if (locationResult.length === 0) {
      return NextResponse.json({ error: "Location not found" }, { status: 404 });
    }

    // Get or create inventory record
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
    let currentQty: number;
    const isNewRecord = inventoryResult.length === 0;

    if (isNewRecord) {
      // No existing inventory record — validate before creating to avoid ghost qty=0 records
      if (deltaQty < 0) {
        return NextResponse.json(
          {
            error: `Adjustment would result in negative quantity. Current: 0, Adjustment: ${deltaQty}`,
          },
          { status: 400 }
        );
      }

      // Create new inventory record with the correct final quantity
      const newInventory = await db
        .insert(schema.inventory)
        .values({
          partId,
          locationId,
          quantity: deltaQty,
        })
        .returning();

      inventoryId = newInventory[0].id;
      currentQty = 0;
    } else {
      inventoryId = inventoryResult[0].id;
      currentQty = Number(inventoryResult[0].quantity);
    }

    // Calculate new quantity
    const newQty = currentQty + deltaQty;

    // For admin adjustments, we allow negative adjustments but not negative final quantities
    if (newQty < 0) {
      return NextResponse.json(
        {
          error: `Adjustment would result in negative quantity. Current: ${currentQty}, Adjustment: ${deltaQty}`,
        },
        { status: 400 }
      );
    }

    // Update existing inventory records (new records already have the correct qty set on insert)
    if (!isNewRecord) {
      await db
        .update(schema.inventory)
        .set({
          quantity: newQty,
          updatedAt: new Date(),
        })
        .where(eq(schema.inventory.id, inventoryId));
    }

    // Create move record for audit trail (avoid .returning() to prevent
    // schema-drift errors with columns like job_number)
    await db
      .insert(schema.inventoryMovements)
      .values({
        userId: admin.id,
        partId,
        locationId,
        quantityChange: deltaQty,
        reason: reason || "Admin adjustment",
        note: note || null,
      });

    return NextResponse.json({
      success: true,
      newQty,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Admin access required") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Inventory adjustment error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to adjust inventory" },
      { status: 500 }
    );
  }
}
