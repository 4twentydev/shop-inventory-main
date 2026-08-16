import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { eq } from "drizzle-orm";

// PATCH: Update a move's job number
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await params;
    const body = await request.json();
    const { jobNumber } = body;

    if (jobNumber !== null && typeof jobNumber !== "string") {
      return NextResponse.json(
        { error: "jobNumber must be a string or null" },
        { status: 400 }
      );
    }

    // Verify move exists
    const [move] = await db
      .select({ id: schema.inventoryMovements.id })
      .from(schema.inventoryMovements)
      .where(eq(schema.inventoryMovements.id, id))
      .limit(1);

    if (!move) {
      return NextResponse.json({ error: "Move not found" }, { status: 404 });
    }

    // Update the job number
    const [updated] = await db
      .update(schema.inventoryMovements)
      .set({ jobNumber: jobNumber?.trim() || null })
      .where(eq(schema.inventoryMovements.id, id))
      .returning({ id: schema.inventoryMovements.id, jobNumber: schema.inventoryMovements.jobNumber });

    return NextResponse.json({ success: true, move: updated });
  } catch (error) {
    if (error instanceof Error && error.message === "Admin access required") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Update move job number error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
