import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { ilike, isNotNull, and } from "drizzle-orm";

const ALLOWED_FIELDS = ["color", "category", "brand", "unit", "pallet", "jobNumber", "name"] as const;
type AllowedField = typeof ALLOWED_FIELDS[number];

function getColumn(field: AllowedField) {
  switch (field) {
    case "color": return schema.parts.color;
    case "category": return schema.parts.category;
    case "brand": return schema.parts.brand;
    case "unit": return schema.parts.unit;
    case "pallet": return schema.parts.pallet;
    case "jobNumber": return schema.parts.jobNumber;
    case "name": return schema.parts.name;
  }
}

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const field = searchParams.get("field") as AllowedField | null;
    const query = searchParams.get("query") || "";
    const category = searchParams.get("category") || "";
    const limit = Math.min(parseInt(searchParams.get("limit") || "20"), 200);

    if (!field || !ALLOWED_FIELDS.includes(field)) {
      return NextResponse.json(
        { error: `Invalid field. Allowed: ${ALLOWED_FIELDS.join(", ")}` },
        { status: 400 }
      );
    }

    const column = getColumn(field);

    const conditions = [isNotNull(column)];
    if (query) {
      conditions.push(ilike(column, `%${query}%`));
    }
    if (category) {
      conditions.push(ilike(schema.parts.category, `%${category}%`));
    }

    const results = await db
      .selectDistinct({ value: column })
      .from(schema.parts)
      .where(and(...conditions))
      .orderBy(column)
      .limit(limit);

    const values = results
      .map((r) => r.value)
      .filter((v): v is string => typeof v === "string" && v.trim() !== "");

    return NextResponse.json({ values });
  } catch (error) {
    console.error("Autocomplete error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
