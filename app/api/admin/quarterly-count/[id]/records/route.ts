import { NextRequest, NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { eq, and } from "drizzle-orm";

// POST /api/admin/quarterly-count/[id]/records - Update count records
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAdmin();
    const { id } = await params;

    const body = await req.json();
    const { records } = body;

    if (!records || !Array.isArray(records)) {
      return NextResponse.json({ error: "Records array is required" }, { status: 400 });
    }

    // Verify count exists and is in progress
    const [count] = await db
      .select()
      .from(schema.stockCounts)
      .where(eq(schema.stockCounts.id, id));

    if (!count) {
      return NextResponse.json({ error: "Count not found" }, { status: 404 });
    }

    if (count.status !== "in_progress") {
      return NextResponse.json(
        { error: "Cannot update records for completed or cancelled count" },
        { status: 400 }
      );
    }

    // Update each record
    const updated = [];
    for (const record of records) {
      const { recordId, countedQty, notes } = record;
      const countedQuantity = countedQty;

      if (!recordId || countedQuantity === undefined || countedQuantity === null) {
        continue;
      }

      // Get the record to calculate variance
      const [existing] = await db
        .select()
        .from(schema.stockCountRecords)
        .where(
          and(
            eq(schema.stockCountRecords.id, recordId),
            eq(schema.stockCountRecords.countId, id)
          )
        );

      if (!existing) {
        continue;
      }

      const variance = countedQuantity - existing.expectedQuantity;

      const [updatedRecord] = await db
        .update(schema.stockCountRecords)
        .set({
          countedQuantity,
          variance,
          status: "counted",
          countedBy: user.id,
          countedAt: new Date(),
          notes: notes || null,
        })
        .where(eq(schema.stockCountRecords.id, recordId))
        .returning();

      updated.push(updatedRecord);
    }

    return NextResponse.json({
      success: true,
      updated: updated.length,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Admin access required") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Update count records error:", error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to update count records",
      },
      { status: 500 }
    );
  }
}
