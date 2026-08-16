import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { eq, and, ne } from "drizzle-orm";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, { params }: RouteParams) {
  try {
    await requireAdmin();

    const { id } = await params;

    // Get part with inventory breakdown
    const part = await db
      .select()
      .from(schema.parts)
      .where(eq(schema.parts.id, id))
      .limit(1);

    if (part.length === 0) {
      return NextResponse.json({ error: "Part not found" }, { status: 404 });
    }

    // Get inventory breakdown by location
    const inventoryBreakdown = await db
      .select({
        code: schema.locations.code,
        locationType: schema.locations.type,
        zone: schema.locations.zone,
        quantity: schema.inventory.quantity,
      })
      .from(schema.inventory)
      .innerJoin(schema.locations, eq(schema.inventory.locationId, schema.locations.id))
      .where(eq(schema.inventory.partId, id));

    return NextResponse.json({
      part: part[0],
      inventory: inventoryBreakdown,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Admin access required") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Part detail error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to fetch part" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    await requireAdmin();

    const { id } = await params;
    const body = await request.json();

    // Verify part exists
    const existing = await db
      .select()
      .from(schema.parts)
      .where(eq(schema.parts.id, id))
      .limit(1);

    if (existing.length === 0) {
      return NextResponse.json({ error: "Part not found" }, { status: 404 });
    }

    // Build update object with only provided fields
    const updates: Partial<{
      sku: string;
      name: string;
      color: string | null;
      category: string | null;
      jobNumber: string | null;
      width: number | null;
      length: number | null;
      thickness: number | null;
      brand: string | null;
      pallet: string | null;
      unit: string | null;
      imageUrl: string | null;
    }> = {};

    if (body.partId !== undefined) updates.sku = body.partId;
    if (body.partName !== undefined) updates.name = body.partName;
    if (body.color !== undefined) updates.color = body.color || null;
    if (body.category !== undefined) updates.category = body.category || null;
    if (body.jobNumber !== undefined) updates.jobNumber = body.jobNumber || null;
    if (body.sizeW !== undefined) { const v = parseFloat(body.sizeW); updates.width = isNaN(v) ? null : v; }
    if (body.sizeL !== undefined) { const v = parseFloat(body.sizeL); updates.length = isNaN(v) ? null : v; }
    if (body.thickness !== undefined) { const v = parseFloat(body.thickness); updates.thickness = isNaN(v) ? null : v; }
    if (body.brand !== undefined) updates.brand = body.brand || null;
    if (body.pallet !== undefined) updates.pallet = body.pallet || null;
    if (body.unit !== undefined) updates.unit = body.unit || null;
    if (body.profileImage !== undefined) updates.imageUrl = body.profileImage || null;

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "No fields to update" }, { status: 400 });
    }

    // Validate required fields
    if (updates.sku !== undefined && !updates.sku.trim()) {
      return NextResponse.json({ error: "Part ID is required" }, { status: 400 });
    }
    if (updates.name !== undefined && !updates.name.trim()) {
      return NextResponse.json({ error: "Part name is required" }, { status: 400 });
    }

    // Check sku uniqueness if changing it
    if (updates.sku && updates.sku !== existing[0].sku) {
      const duplicate = await db
        .select({ id: schema.parts.id })
        .from(schema.parts)
        .where(
          and(
            eq(schema.parts.sku, updates.sku),
            ne(schema.parts.id, id)
          )
        )
        .limit(1);
      if (duplicate.length > 0) {
        return NextResponse.json(
          { error: `Part ID "${updates.sku}" already exists` },
          { status: 409 }
        );
      }
    }

    await db
      .update(schema.parts)
      .set(updates)
      .where(eq(schema.parts.id, id));

    // Return updated part
    const updated = await db
      .select()
      .from(schema.parts)
      .where(eq(schema.parts.id, id))
      .limit(1);

    return NextResponse.json({ part: updated[0] });
  } catch (error) {
    if (error instanceof Error && error.message === "Admin access required") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Part update error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update part" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request, { params }: RouteParams) {
  try {
    await requireAdmin();

    const { id } = await params;

    // Verify part exists
    const existing = await db
      .select()
      .from(schema.parts)
      .where(eq(schema.parts.id, id))
      .limit(1);

    if (existing.length === 0) {
      return NextResponse.json({ error: "Part not found" }, { status: 404 });
    }

    // Delete part (cascades to inventory and moves due to FK constraints)
    await db.delete(schema.parts).where(eq(schema.parts.id, id));

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof Error && error.message === "Admin access required") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Part delete error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to delete part" },
      { status: 500 }
    );
  }
}
