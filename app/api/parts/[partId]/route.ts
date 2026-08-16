import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { eq, desc } from "drizzle-orm";
import { resolveExtrusionProfileImage } from "@/lib/profile-images";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ partId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { partId } = await params;

    // Get part details by display partId
    const partResult = await db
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
      })
      .from(schema.parts)
      .where(eq(schema.parts.sku, partId))
      .limit(1);

    if (partResult.length === 0) {
      return NextResponse.json({ error: "Part not found" }, { status: 404 });
    }

    const part = partResult[0];

    // Get inventory by location (use internal UUID for FK lookup)
    const inventoryByLocation = await db
      .select({
        inventoryId: schema.inventory.id,
        locationId: schema.locations.id,
        locationCode: schema.locations.code,
        locationType: schema.locations.type,
        zone: schema.locations.zone,
        quantity: schema.inventory.quantity,
      })
      .from(schema.inventory)
      .innerJoin(
        schema.locations,
        eq(schema.inventory.locationId, schema.locations.id)
      )
      .where(eq(schema.inventory.partId, part.id));

    // Get total quantity
    const totalQty = inventoryByLocation.reduce((sum, inv) => sum + inv.quantity, 0);

    // Get recent moves for this part (use internal UUID for FK lookup)
    const recentMoves = await db
      .select({
        id: schema.inventoryMovements.id,
        movedAt: schema.inventoryMovements.movedAt,
        quantityChange: schema.inventoryMovements.quantityChange,
        reason: schema.inventoryMovements.reason,
        note: schema.inventoryMovements.note,
        jobNumber: schema.inventoryMovements.jobNumber,
        userName: schema.users.name,
        locationCode: schema.locations.code,
      })
      .from(schema.inventoryMovements)
      .innerJoin(schema.users, eq(schema.inventoryMovements.userId, schema.users.id))
      .innerJoin(
        schema.locations,
        eq(schema.inventoryMovements.locationId, schema.locations.id)
      )
      .where(eq(schema.inventoryMovements.partId, part.id))
      .orderBy(desc(schema.inventoryMovements.movedAt))
      .limit(10);

    return NextResponse.json({
      part: {
        ...part,
        imageUrl: resolveExtrusionProfileImage({
          category: part.category,
          partName: part.name,
          sku: part.sku,
          color: part.color,
          imageUrl: part.imageUrl,
        }),
        totalQty,
      },
      inventory: inventoryByLocation,
      recentMoves,
    });
  } catch (error) {
    console.error("Part details error:", error);
    return NextResponse.json(
      { error: "Failed to get part details" },
      { status: 500 }
    );
  }
}
