import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { eq, and, desc, gte, lte } from "drizzle-orm";

export async function GET(request: Request) {
  try {
    const user = await requireAdmin();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const dateFrom = searchParams.get("dateFrom");
    const dateTo = searchParams.get("dateTo");

    const conditions = [];
    if (dateFrom) {
      conditions.push(gte(schema.inventoryMoves.ts, new Date(dateFrom)));
    }
    if (dateTo) {
      conditions.push(lte(schema.inventoryMoves.ts, new Date(dateTo)));
    }

    const where = conditions.length > 0 ? and(...conditions) : undefined;

    const moves = await db
      .select({
        id: schema.inventoryMoves.id,
        ts: schema.inventoryMoves.ts,
        deltaQty: schema.inventoryMoves.deltaQty,
        reason: schema.inventoryMoves.reason,
        jobNumber: schema.inventoryMoves.jobNumber,
        note: schema.inventoryMoves.note,
        userName: schema.users.name,
        partId: schema.parts.partId,
        partName: schema.parts.partName,
        locationId: schema.locations.locationId,
        locationName: schema.locations.name,
      })
      .from(schema.inventoryMoves)
      .leftJoin(schema.users, eq(schema.inventoryMoves.userId, schema.users.id))
      .leftJoin(schema.parts, eq(schema.inventoryMoves.partId, schema.parts.id))
      .leftJoin(schema.locations, eq(schema.inventoryMoves.locationId, schema.locations.id))
      .where(where)
      .orderBy(desc(schema.inventoryMoves.ts));

    // Build CSV
    const headers = [
      "Timestamp",
      "User",
      "Part ID",
      "Part Name",
      "Location ID",
      "Location Name",
      "Delta Qty",
      "Reason",
      "Job Number",
      "Note",
    ];

    const escapeCSV = (value: unknown): string => {
      const str = value == null ? "" : String(value);
      if (str.includes(",") || str.includes('"') || str.includes("\n")) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const csvRows = [headers.join(",")];
    for (const move of moves) {
      csvRows.push(
        [
          move.ts ? new Date(move.ts).toISOString() : "",
          move.userName || "",
          move.partId || "",
          move.partName || "",
          move.locationId || "",
          move.locationName || "",
          move.deltaQty ?? "",
          move.reason || "",
          move.jobNumber || "",
          move.note || "",
        ]
          .map(escapeCSV)
          .join(",")
      );
    }

    const csv = csvRows.join("\n");

    const dateStr = new Date().toISOString().split("T")[0];
    const filename = `inventory-moves-${dateStr}.csv`;

    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    console.error("Failed to export moves:", error);
    return NextResponse.json(
      { error: "Failed to export moves" },
      { status: 500 }
    );
  }
}
