import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { eq, and, inArray } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAdmin();
    const { id } = await params;

    // Fetch the notification
    const [notification] = await db
      .select()
      .from(schema.notifications)
      .where(eq(schema.notifications.id, id))
      .limit(1);

    if (!notification) {
      return NextResponse.json(
        { error: "Notification not found" },
        { status: 404 }
      );
    }

    // Mark as read if not already
    const [existingRead] = await db
      .select()
      .from(schema.notificationReads)
      .where(
        and(
          eq(schema.notificationReads.notificationId, id),
          eq(schema.notificationReads.userId, user.id)
        )
      )
      .limit(1);

    if (!existingRead) {
      await db.insert(schema.notificationReads).values({
        notificationId: id,
        userId: user.id,
      });
    }

    // Parse the JSON data
    let data: Record<string, unknown>[] = [];
    try {
      data = JSON.parse(notification.data);
    } catch {
      // Data parsing failed, return empty array
    }

    // For daily summaries with moveIds, enrich with current job numbers from the moves table
    if (notification.type === "daily_summary" && Array.isArray(data) && data.length > 0) {
      const moveIds = data
        .map((d) => d.moveId as string)
        .filter(Boolean);

      if (moveIds.length > 0) {
        const currentMoves = await db
          .select({
            id: schema.inventoryMovements.id,
            jobNumber: schema.inventoryMovements.jobNumber,
          })
          .from(schema.inventoryMovements)
          .where(inArray(schema.inventoryMovements.id, moveIds));

        const jobNumberMap = new Map(
          currentMoves.map((m) => [m.id, m.jobNumber])
        );

        // Update data with current job numbers from the moves table
        data = data.map((d) => {
          const moveId = d.moveId as string;
          if (moveId && jobNumberMap.has(moveId)) {
            return { ...d, jobNumber: jobNumberMap.get(moveId) ?? d.jobNumber };
          }
          return d;
        });
      }
    }

    return NextResponse.json({
      notification: {
        id: notification.id,
        type: notification.type,
        title: notification.title,
        summary: notification.summary,
        date: notification.date,
        emailSentAt: notification.emailSentAt,
        createdAt: notification.createdAt,
        data,
      },
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Admin access required") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Fetch notification error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
