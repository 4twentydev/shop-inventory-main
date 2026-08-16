import {
  pgTable,
  uuid,
  text,
  boolean,
  timestamp,
  integer,
  real,
  unique,
  index,
  pgEnum,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// ─── Enums ───────────────────────────────────────────────────────────────────

export const userRoleEnum = pgEnum("user_role", ["admin", "user"]);
export const notificationTypeEnum = pgEnum("notification_type", [
  "daily_summary",
  "problem_report",
]);
export const stockCountStatusEnum = pgEnum("stock_count_status", [
  "in_progress",
  "completed",
  "cancelled",
]);
export const stockCountRecordStatusEnum = pgEnum("stock_count_record_status", [
  "pending",
  "counted",
  "verified",
]);

// ─── Users ───────────────────────────────────────────────────────────────────

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  pinHash: text("pin_hash").notNull(),
  role: userRoleEnum("role").notNull().default("user"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ─── Sessions ────────────────────────────────────────────────────────────────

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    token: text("token").notNull().unique(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [index("sessions_user_id_idx").on(table.userId)]
);

// ─── Parts ───────────────────────────────────────────────────────────────────

export const parts = pgTable(
  "parts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sku: text("sku").notNull().unique(),
    name: text("name").notNull(),
    color: text("color"),
    category: text("category"),
    jobNumber: text("job_number"),
    width: real("width"),
    length: real("length"),
    thickness: real("thickness"),
    brand: text("brand"),
    pallet: text("pallet"),
    unit: text("unit"),
    imageUrl: text("image_url"),
    poNumber: text("po_number"),
    temper: text("temper"),
    bundleNumber: text("bundle_number"),
    instanceId: text("instance_id").unique(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    index("parts_category_idx").on(table.category),
    index("parts_name_idx").on(table.name),
    index("parts_job_number_idx").on(table.jobNumber),
  ]
);

// ─── Locations ───────────────────────────────────────────────────────────────

export const locations = pgTable("locations", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(),
  type: text("type"),
  zone: text("zone"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ─── Inventory ───────────────────────────────────────────────────────────────

export const inventory = pgTable(
  "inventory",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    partId: uuid("part_id")
      .notNull()
      .references(() => parts.id, { onDelete: "cascade" }),
    locationId: uuid("location_id")
      .notNull()
      .references(() => locations.id, { onDelete: "cascade" }),
    quantity: integer("quantity").notNull().default(0),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    unique("inventory_part_location_unique").on(table.partId, table.locationId),
    index("inventory_part_id_idx").on(table.partId),
    index("inventory_location_id_idx").on(table.locationId),
  ]
);

// ─── Inventory Movements (audit trail) ───────────────────────────────────────

export const inventoryMovements = pgTable(
  "inventory_movements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    movedAt: timestamp("moved_at").notNull().defaultNow(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    partId: uuid("part_id")
      .notNull()
      .references(() => parts.id, { onDelete: "cascade" }),
    locationId: uuid("location_id")
      .notNull()
      .references(() => locations.id, { onDelete: "cascade" }),
    quantityChange: integer("quantity_change").notNull(),
    reason: text("reason"),
    note: text("note"),
    jobNumber: text("job_number"),
  },
  (table) => [
    index("movements_part_id_idx").on(table.partId),
    index("movements_user_id_idx").on(table.userId),
    index("movements_moved_at_idx").on(table.movedAt),
  ]
);

// ─── Settings ────────────────────────────────────────────────────────────────

export const settings = pgTable("settings", {
  id: uuid("id").primaryKey().defaultRandom(),
  key: text("key").notNull().unique(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// ─── Notifications ───────────────────────────────────────────────────────────

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    type: notificationTypeEnum("type").notNull(),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    data: text("data").notNull(),
    date: timestamp("date").notNull(),
    emailSentAt: timestamp("email_sent_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [index("notifications_date_idx").on(table.date)]
);

export const notificationReads = pgTable(
  "notification_reads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    notificationId: uuid("notification_id")
      .notNull()
      .references(() => notifications.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    readAt: timestamp("read_at").notNull().defaultNow(),
  },
  (table) => [
    unique("notification_read_unique").on(table.notificationId, table.userId),
  ]
);

// ─── Stock Counts (formerly quarterly counts) ────────────────────────────────

export const stockCounts = pgTable("stock_counts", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  description: text("description"),
  status: stockCountStatusEnum("status").notNull().default("in_progress"),
  createdBy: uuid("created_by")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  completedAt: timestamp("completed_at"),
});

export const stockCountRecords = pgTable(
  "stock_count_records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    countId: uuid("count_id")
      .notNull()
      .references(() => stockCounts.id, { onDelete: "cascade" }),
    partId: uuid("part_id")
      .notNull()
      .references(() => parts.id, { onDelete: "cascade" }),
    locationId: uuid("location_id")
      .notNull()
      .references(() => locations.id, { onDelete: "cascade" }),
    expectedQuantity: integer("expected_quantity").notNull().default(0),
    countedQuantity: integer("counted_quantity"),
    variance: integer("variance"),
    status: stockCountRecordStatusEnum("status").notNull().default("pending"),
    countedBy: uuid("counted_by").references(() => users.id),
    countedAt: timestamp("counted_at"),
    notes: text("notes"),
  },
  (table) => [
    unique("stock_count_record_unique").on(
      table.countId,
      table.partId,
      table.locationId
    ),
    index("stock_count_records_count_id_idx").on(table.countId),
  ]
);

// ─── Relations ───────────────────────────────────────────────────────────────

export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
  movements: many(inventoryMovements),
  notificationReads: many(notificationReads),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, {
    fields: [sessions.userId],
    references: [users.id],
  }),
}));

export const partsRelations = relations(parts, ({ many }) => ({
  inventory: many(inventory),
  movements: many(inventoryMovements),
}));

export const locationsRelations = relations(locations, ({ many }) => ({
  inventory: many(inventory),
  movements: many(inventoryMovements),
}));

export const inventoryRelations = relations(inventory, ({ one }) => ({
  part: one(parts, {
    fields: [inventory.partId],
    references: [parts.id],
  }),
  location: one(locations, {
    fields: [inventory.locationId],
    references: [locations.id],
  }),
}));

export const inventoryMovementsRelations = relations(
  inventoryMovements,
  ({ one }) => ({
    user: one(users, {
      fields: [inventoryMovements.userId],
      references: [users.id],
    }),
    part: one(parts, {
      fields: [inventoryMovements.partId],
      references: [parts.id],
    }),
    location: one(locations, {
      fields: [inventoryMovements.locationId],
      references: [locations.id],
    }),
  })
);

export const notificationsRelations = relations(notifications, ({ many }) => ({
  reads: many(notificationReads),
}));

export const notificationReadsRelations = relations(
  notificationReads,
  ({ one }) => ({
    notification: one(notifications, {
      fields: [notificationReads.notificationId],
      references: [notifications.id],
    }),
    user: one(users, {
      fields: [notificationReads.userId],
      references: [users.id],
    }),
  })
);

export const stockCountsRelations = relations(stockCounts, ({ one, many }) => ({
  creator: one(users, {
    fields: [stockCounts.createdBy],
    references: [users.id],
  }),
  records: many(stockCountRecords),
}));

export const stockCountRecordsRelations = relations(
  stockCountRecords,
  ({ one }) => ({
    count: one(stockCounts, {
      fields: [stockCountRecords.countId],
      references: [stockCounts.id],
    }),
    part: one(parts, {
      fields: [stockCountRecords.partId],
      references: [parts.id],
    }),
    location: one(locations, {
      fields: [stockCountRecords.locationId],
      references: [locations.id],
    }),
    counter: one(users, {
      fields: [stockCountRecords.countedBy],
      references: [users.id],
    }),
  })
);

// ─── Types ───────────────────────────────────────────────────────────────────

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Session = typeof sessions.$inferSelect;
export type Part = typeof parts.$inferSelect;
export type NewPart = typeof parts.$inferInsert;
export type Location = typeof locations.$inferSelect;
export type NewLocation = typeof locations.$inferInsert;
export type Inventory = typeof inventory.$inferSelect;
export type InventoryMovement = typeof inventoryMovements.$inferSelect;
export type Setting = typeof settings.$inferSelect;
export type Notification = typeof notifications.$inferSelect;
export type NotificationRead = typeof notificationReads.$inferSelect;
export type StockCount = typeof stockCounts.$inferSelect;
export type NewStockCount = typeof stockCounts.$inferInsert;
export type StockCountRecord = typeof stockCountRecords.$inferSelect;
export type NewStockCountRecord = typeof stockCountRecords.$inferInsert;
