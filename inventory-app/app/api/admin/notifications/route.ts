import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { eq, and, desc, sql, count } from "drizzle-orm";

export async function GET(request: Request) {
  try {
    const user = await requireAdmin();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const countOnly = searchParams.get("countOnly") === "true";

    if (countOnly) {
      // Count unread notifications for this user
      const allNotifications = await db
        .select({ id: schema.adminNotifications.id })
        .from(schema.adminNotifications);

      const readNotifications = await db
        .select({ notificationId: schema.adminNotificationReads.notificationId })
        .from(schema.adminNotificationReads)
        .where(eq(schema.adminNotificationReads.userId, user.id));

      const readIds = new Set(readNotifications.map((r) => r.notificationId));
      const unread = allNotifications.filter((n) => !readIds.has(n.id)).length;

      return NextResponse.json({ unread });
    }

    // Get all notifications with read status for current user
    const notifications = await db
      .select({
        id: schema.adminNotifications.id,
        type: schema.adminNotifications.type,
        title: schema.adminNotifications.title,
        summary: schema.adminNotifications.summary,
        data: schema.adminNotifications.data,
        date: schema.adminNotifications.date,
        createdAt: schema.adminNotifications.createdAt,
        readAt: schema.adminNotificationReads.readAt,
      })
      .from(schema.adminNotifications)
      .leftJoin(
        schema.adminNotificationReads,
        and(
          eq(schema.adminNotificationReads.notificationId, schema.adminNotifications.id),
          eq(schema.adminNotificationReads.userId, user.id)
        )
      )
      .orderBy(desc(schema.adminNotifications.createdAt));

    return NextResponse.json(notifications);
  } catch (error) {
    console.error("Failed to fetch notifications:", error);
    return NextResponse.json(
      { error: "Failed to fetch notifications" },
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
    const { notificationId } = body;

    if (!notificationId) {
      return NextResponse.json(
        { error: "notificationId is required" },
        { status: 400 }
      );
    }

    // Check notification exists
    const notification = await db
      .select()
      .from(schema.adminNotifications)
      .where(eq(schema.adminNotifications.id, notificationId))
      .limit(1);

    if (notification.length === 0) {
      return NextResponse.json(
        { error: "Notification not found" },
        { status: 404 }
      );
    }

    // Check if already read
    const existing = await db
      .select()
      .from(schema.adminNotificationReads)
      .where(
        and(
          eq(schema.adminNotificationReads.notificationId, notificationId),
          eq(schema.adminNotificationReads.userId, user.id)
        )
      )
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json({ success: true, alreadyRead: true });
    }

    await db.insert(schema.adminNotificationReads).values({
      notificationId,
      userId: user.id,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to mark notification as read:", error);
    return NextResponse.json(
      { error: "Failed to mark notification as read" },
      { status: 500 }
    );
  }
}
