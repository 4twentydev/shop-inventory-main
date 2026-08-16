import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq, gte, desc } from "drizzle-orm";

export async function GET(request: Request) {
  try {
    // Verify CRON_SECRET
    const authHeader = request.headers.get("authorization");
    if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

    // Query all moves from the last 24 hours
    const recentMoves = await db
      .select({
        id: schema.inventoryMoves.id,
        ts: schema.inventoryMoves.ts,
        deltaQty: schema.inventoryMoves.deltaQty,
        reason: schema.inventoryMoves.reason,
        jobNumber: schema.inventoryMoves.jobNumber,
        note: schema.inventoryMoves.note,
        userId: schema.inventoryMoves.userId,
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
      .where(gte(schema.inventoryMoves.ts, twentyFourHoursAgo))
      .orderBy(desc(schema.inventoryMoves.ts));

    // Group by user
    const byUser: Record<string, { userName: string; moves: typeof recentMoves }> = {};
    for (const move of recentMoves) {
      const key = move.userId || "unknown";
      if (!byUser[key]) {
        byUser[key] = { userName: move.userName || "Unknown User", moves: [] };
      }
      byUser[key].moves.push(move);
    }

    // Build summary
    const userSummaries = Object.entries(byUser).map(([userId, data]) => {
      const takes = data.moves.filter((m) => (m.deltaQty ?? 0) < 0).length;
      const returns = data.moves.filter((m) => (m.deltaQty ?? 0) > 0).length;
      return {
        userId,
        userName: data.userName,
        totalMoves: data.moves.length,
        takes,
        returns,
      };
    });

    const timezone = process.env.NOTIFICATION_TIMEZONE || "America/New_York";
    const dateStr = new Date().toLocaleDateString("en-US", {
      timeZone: timezone,
      year: "numeric",
      month: "long",
      day: "numeric",
    });

    const title = `Daily Summary - ${dateStr}`;
    const summaryText =
      recentMoves.length === 0
        ? "No inventory movements in the last 24 hours."
        : `${recentMoves.length} inventory movement${recentMoves.length === 1 ? "" : "s"} by ${Object.keys(byUser).length} user${Object.keys(byUser).length === 1 ? "" : "s"}.`;

    const data = JSON.stringify({
      totalMoves: recentMoves.length,
      userSummaries,
      moves: recentMoves.map((m) => ({
        ts: m.ts,
        userName: m.userName,
        partId: m.partId,
        partName: m.partName,
        locationName: m.locationName,
        deltaQty: m.deltaQty,
        reason: m.reason,
      })),
    });

    // Create the notification
    await db.insert(schema.adminNotifications).values({
      type: "daily_summary",
      title,
      summary: summaryText,
      data,
      date: new Date(),
    });

    return NextResponse.json({
      success: true,
      title,
      summary: summaryText,
      moveCount: recentMoves.length,
    });
  } catch (error) {
    console.error("Daily summary cron failed:", error);
    return NextResponse.json(
      { error: "Daily summary cron failed: " + String(error) },
      { status: 500 }
    );
  }
}
