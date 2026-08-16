import { NextRequest, NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { eq, and } from "drizzle-orm";
import { resolveExtrusionProfileImage } from "@/lib/profile-images";

// GET /api/admin/quarterly-count/[id] - Get count details with records grouped by location
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await params;

    // Get count details
    const [count] = await db
      .select({
        id: schema.stockCounts.id,
        name: schema.stockCounts.name,
        description: schema.stockCounts.description,
        status: schema.stockCounts.status,
        createdBy: schema.stockCounts.createdBy,
        createdAt: schema.stockCounts.createdAt,
        completedAt: schema.stockCounts.completedAt,
        creatorName: schema.users.name,
      })
      .from(schema.stockCounts)
      .innerJoin(schema.users, eq(schema.stockCounts.createdBy, schema.users.id))
      .where(eq(schema.stockCounts.id, id));

    if (!count) {
      return NextResponse.json({ error: "Count not found" }, { status: 404 });
    }

    // Get all count records with part and location details
    const records = await db
      .select({
        id: schema.stockCountRecords.id,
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
        code: schema.locations.code,
        locationType: schema.locations.type,
        locationZone: schema.locations.zone,
        expectedQuantity: schema.stockCountRecords.expectedQuantity,
        countedQuantity: schema.stockCountRecords.countedQuantity,
        variance: schema.stockCountRecords.variance,
        status: schema.stockCountRecords.status,
        countedBy: schema.stockCountRecords.countedBy,
        countedAt: schema.stockCountRecords.countedAt,
        notes: schema.stockCountRecords.notes,
        counterName: schema.users.name,
      })
      .from(schema.stockCountRecords)
      .innerJoin(schema.parts, eq(schema.stockCountRecords.partId, schema.parts.id))
      .innerJoin(
        schema.locations,
        eq(schema.stockCountRecords.locationId, schema.locations.id)
      )
      .leftJoin(schema.users, eq(schema.stockCountRecords.countedBy, schema.users.id))
      .where(eq(schema.stockCountRecords.countId, id));

    const recordsWithProfiles = records.map((record) => ({
      ...record,
      imageUrl: resolveExtrusionProfileImage({
        category: record.category,
        partName: record.name,
        sku: record.sku,
        color: record.color,
        imageUrl: record.imageUrl,
      }),
    }));

    // Group records by location
    const locationGroups: Record<
      string,
      {
        code: string;
        locationType: string | null;
        locationZone: string | null;
        records: typeof records;
      }
    > = {};

    for (const record of recordsWithProfiles) {
      if (!locationGroups[record.code]) {
        locationGroups[record.code] = {
          code: record.code,
          locationType: record.locationType,
          locationZone: record.locationZone,
          records: [],
        };
      }
      locationGroups[record.code].records.push(record);
    }

    return NextResponse.json({
      count,
      locations: Object.values(locationGroups),
      summary: {
        totalRecords: recordsWithProfiles.length,
        pending: recordsWithProfiles.filter((r) => r.status === "pending").length,
        counted: recordsWithProfiles.filter((r) => r.status === "counted").length,
        verified: recordsWithProfiles.filter((r) => r.status === "verified").length,
      },
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Admin access required") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Get count details error:", error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to get count details",
      },
      { status: 500 }
    );
  }
}

// DELETE /api/admin/quarterly-count/[id] - Delete a count (only if in_progress)
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await params;

    // Check if count exists and is in progress
    const [count] = await db
      .select()
      .from(schema.stockCounts)
      .where(eq(schema.stockCounts.id, id));

    if (!count) {
      return NextResponse.json({ error: "Count not found" }, { status: 404 });
    }

    if (count.status !== "in_progress") {
      return NextResponse.json(
        { error: "Cannot delete completed or cancelled count" },
        { status: 400 }
      );
    }

    // Delete the count (records will be cascade deleted)
    await db.delete(schema.stockCounts).where(eq(schema.stockCounts.id, id));

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof Error && error.message === "Admin access required") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Delete count error:", error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to delete count",
      },
      { status: 500 }
    );
  }
}
