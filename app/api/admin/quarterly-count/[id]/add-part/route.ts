import { NextRequest, NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { eq, and, ilike, or } from "drizzle-orm";
import { resolveExtrusionProfileImage } from "@/lib/profile-images";

// UUID v4 format check
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Escape SQL LIKE/ILIKE special characters so they are matched literally. */
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

// POST /api/admin/quarterly-count/[id]/add-part - Add a part to the count for a specific location
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await params;

    const body = await req.json();
    const { partId, locationId } = body;

    if (!partId || !locationId) {
      return NextResponse.json(
        { error: "partId and locationId are required" },
        { status: 400 }
      );
    }

    // Validate UUID format to avoid PostgreSQL "invalid input syntax" errors
    if (!UUID_RE.test(partId)) {
      return NextResponse.json(
        { error: "Invalid partId format" },
        { status: 400 }
      );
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
        { error: "Cannot add parts to a completed or cancelled count" },
        { status: 400 }
      );
    }

    // Verify the part exists (partId here is the UUID)
    const [part] = await db
      .select()
      .from(schema.parts)
      .where(eq(schema.parts.id, partId));

    if (!part) {
      return NextResponse.json({ error: "Part not found" }, { status: 404 });
    }

    // Verify the location exists — locationId may be a text ID (e.g. "LOC001")
    const [location] = await db
      .select()
      .from(schema.locations)
      .where(eq(schema.locations.code, locationId));

    if (!location) {
      return NextResponse.json({ error: "Location not found" }, { status: 404 });
    }

    const locationUuid = location.id;

    // Check if this part+location already exists in the count
    const [existing] = await db
      .select()
      .from(schema.stockCountRecords)
      .where(
        and(
          eq(schema.stockCountRecords.countId, id),
          eq(schema.stockCountRecords.partId, partId),
          eq(schema.stockCountRecords.locationId, locationUuid)
        )
      );

    if (existing) {
      return NextResponse.json(
        { error: "This part is already in the count for this location" },
        { status: 409 }
      );
    }

    // Create the count record with expectedQuantity of 0 (part wasn't tracked here)
    const [record] = await db
      .insert(schema.stockCountRecords)
      .values({
        countId: id,
        partId,
        locationId: locationUuid,
        expectedQuantity: 0,
        status: "pending",
      })
      .returning();

    return NextResponse.json({ success: true, record });
  } catch (error) {
    if (error instanceof Error && error.message === "Admin access required") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    // Handle unique constraint violation (race condition between check and insert)
    const errMsg = error instanceof Error ? error.message : String(error);
    if (errMsg.includes("unique") || errMsg.includes("duplicate key")) {
      return NextResponse.json(
        { error: "This part is already in the count for this location" },
        { status: 409 }
      );
    }
    console.error("Add part to count error:", error);
    return NextResponse.json(
      { error: "Failed to add part to count" },
      { status: 500 }
    );
  }
}

// GET /api/admin/quarterly-count/[id]/add-part?q=searchterm - Search parts to add
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await params;

    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q") || "";

    if (q.length < 2) {
      return NextResponse.json({ parts: [] });
    }

    // Escape LIKE wildcards so user input is matched literally
    const pattern = `%${escapeLike(q)}%`;

    // Search parts by sku or name
    const results = await db
      .select({
        id: schema.parts.id,
        partId: schema.parts.sku,
        partName: schema.parts.name,
        color: schema.parts.color,
        category: schema.parts.category,
        jobNumber: schema.parts.jobNumber,
        brand: schema.parts.brand,
        imageUrl: schema.parts.imageUrl,
      })
      .from(schema.parts)
      .where(
        or(
          ilike(schema.parts.sku, pattern),
          ilike(schema.parts.name, pattern),
          ilike(schema.parts.jobNumber, pattern),
          ilike(schema.parts.brand, pattern),
          ilike(schema.parts.color, pattern)
        )
      )
      .limit(20);

    const parts = results.map((part) => ({
      ...part,
      profileImage: resolveExtrusionProfileImage({
        category: part.category,
        partName: part.partName,
        sku: part.partId,
        color: part.color,
        imageUrl: part.imageUrl,
      }),
    }));

    return NextResponse.json({ parts });
  } catch (error) {
    if (error instanceof Error && error.message === "Admin access required") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Search parts error:", error);
    return NextResponse.json(
      { error: "Failed to search parts" },
      { status: 500 }
    );
  }
}
