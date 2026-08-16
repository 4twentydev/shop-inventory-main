import { NextResponse } from "next/server";
import { requireAuth, requireAdmin } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";

export async function GET() {
  try {
    const user = await requireAuth();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const locations = await db
      .select()
      .from(schema.locations)
      .orderBy(schema.locations.name);

    return NextResponse.json(locations);
  } catch (error) {
    console.error("Failed to fetch locations:", error);
    return NextResponse.json(
      { error: "Failed to fetch locations" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireAdmin();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { locationId, name, zone } = body;

    if (!locationId || !name) {
      return NextResponse.json(
        { error: "locationId and name are required" },
        { status: 400 }
      );
    }

    const existing = await db
      .select()
      .from(schema.locations)
      .where(eq(schema.locations.locationId, locationId))
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json(
        { error: "A location with this locationId already exists" },
        { status: 409 }
      );
    }

    const [newLocation] = await db
      .insert(schema.locations)
      .values({
        locationId,
        name,
        zone: zone || null,
      })
      .returning();

    return NextResponse.json(newLocation, { status: 201 });
  } catch (error) {
    console.error("Failed to create location:", error);
    return NextResponse.json(
      { error: "Failed to create location" },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const user = await requireAdmin();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { id, ...fields } = body;

    if (!id) {
      return NextResponse.json(
        { error: "id is required" },
        { status: 400 }
      );
    }

    const updateData: Record<string, unknown> = {};
    if (fields.locationId !== undefined) updateData.locationId = fields.locationId;
    if (fields.name !== undefined) updateData.name = fields.name;
    if (fields.zone !== undefined) updateData.zone = fields.zone;

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { error: "No fields to update" },
        { status: 400 }
      );
    }

    const [updated] = await db
      .update(schema.locations)
      .set(updateData)
      .where(eq(schema.locations.id, id))
      .returning();

    if (!updated) {
      return NextResponse.json(
        { error: "Location not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Failed to update location:", error);
    return NextResponse.json(
      { error: "Failed to update location" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await requireAdmin();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { error: "id query parameter is required" },
        { status: 400 }
      );
    }

    // Check if location has inventory
    const inventoryCount = await db
      .select()
      .from(schema.inventory)
      .where(eq(schema.inventory.locationId, id))
      .limit(1);

    if (inventoryCount.length > 0) {
      return NextResponse.json(
        { error: "Cannot delete location with existing inventory. Remove inventory first." },
        { status: 409 }
      );
    }

    // Delete related moves
    await db
      .delete(schema.inventoryMoves)
      .where(eq(schema.inventoryMoves.locationId, id));

    const [deleted] = await db
      .delete(schema.locations)
      .where(eq(schema.locations.id, id))
      .returning();

    if (!deleted) {
      return NextResponse.json(
        { error: "Location not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, deleted });
  } catch (error) {
    console.error("Failed to delete location:", error);
    return NextResponse.json(
      { error: "Failed to delete location" },
      { status: 500 }
    );
  }
}
