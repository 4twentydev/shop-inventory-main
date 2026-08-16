import { NextResponse } from "next/server";
import { requireAuth, requireAdmin } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { eq, and, or, ilike, sql, desc, count } from "drizzle-orm";

export async function GET(request: Request) {
  try {
    const user = await requireAdmin();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") || "";
    const category = searchParams.get("category") || "";
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "50", 10);
    const offset = (page - 1) * limit;

    const conditions = [];

    if (search) {
      conditions.push(
        or(
          ilike(schema.parts.partId, `%${search}%`),
          ilike(schema.parts.partName, `%${search}%`)
        )
      );
    }

    if (category) {
      conditions.push(eq(schema.parts.category, category));
    }

    const where = conditions.length > 0 ? and(...conditions) : undefined;

    const [parts, totalResult] = await Promise.all([
      db
        .select()
        .from(schema.parts)
        .where(where)
        .orderBy(schema.parts.partName)
        .limit(limit)
        .offset(offset),
      db
        .select({ total: count() })
        .from(schema.parts)
        .where(where),
    ]);

    const total = totalResult[0]?.total ?? 0;

    return NextResponse.json({
      parts,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error("Failed to fetch parts:", error);
    return NextResponse.json(
      { error: "Failed to fetch parts" },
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
    const { partId, partName, category, profileImage, attributes } = body;

    if (!partId || !partName || !category) {
      return NextResponse.json(
        { error: "partId, partName, and category are required" },
        { status: 400 }
      );
    }

    const existing = await db
      .select()
      .from(schema.parts)
      .where(eq(schema.parts.partId, partId))
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json(
        { error: "A part with this partId already exists" },
        { status: 409 }
      );
    }

    const [newPart] = await db
      .insert(schema.parts)
      .values({
        partId,
        partName,
        category,
        profileImage: profileImage || null,
        attributes: attributes || null,
      })
      .returning();

    return NextResponse.json(newPart, { status: 201 });
  } catch (error) {
    console.error("Failed to create part:", error);
    return NextResponse.json(
      { error: "Failed to create part" },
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
    if (fields.partId !== undefined) updateData.partId = fields.partId;
    if (fields.partName !== undefined) updateData.partName = fields.partName;
    if (fields.category !== undefined) updateData.category = fields.category;
    if (fields.profileImage !== undefined) updateData.profileImage = fields.profileImage;
    if (fields.attributes !== undefined) updateData.attributes = fields.attributes;

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { error: "No fields to update" },
        { status: 400 }
      );
    }

    const [updated] = await db
      .update(schema.parts)
      .set(updateData)
      .where(eq(schema.parts.id, id))
      .returning();

    if (!updated) {
      return NextResponse.json(
        { error: "Part not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Failed to update part:", error);
    return NextResponse.json(
      { error: "Failed to update part" },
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

    // Delete related inventory and moves first
    await db
      .delete(schema.inventoryMoves)
      .where(eq(schema.inventoryMoves.partId, id));

    await db
      .delete(schema.inventory)
      .where(eq(schema.inventory.partId, id));

    const [deleted] = await db
      .delete(schema.parts)
      .where(eq(schema.parts.id, id))
      .returning();

    if (!deleted) {
      return NextResponse.json(
        { error: "Part not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, deleted });
  } catch (error) {
    console.error("Failed to delete part:", error);
    return NextResponse.json(
      { error: "Failed to delete part" },
      { status: 500 }
    );
  }
}
