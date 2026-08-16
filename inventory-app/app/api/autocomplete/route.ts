import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { ilike, or } from "drizzle-orm";

export async function GET(request: Request) {
  try {
    await requireAuth();

    const url = new URL(request.url);
    const q = url.searchParams.get("q") || "";

    if (q.length < 1) {
      return NextResponse.json({ results: [] });
    }

    const parts = await db
      .select({
        partId: schema.parts.partId,
        partName: schema.parts.partName,
        category: schema.parts.category,
        profileImage: schema.parts.profileImage,
      })
      .from(schema.parts)
      .where(
        or(
          ilike(schema.parts.partName, `%${q}%`),
          ilike(schema.parts.partId, `%${q}%`)
        )
      )
      .limit(10);

    return NextResponse.json({ results: parts });
  } catch {
    return NextResponse.json({ results: [] });
  }
}
