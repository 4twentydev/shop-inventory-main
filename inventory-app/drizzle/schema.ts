import {
  pgTable,
  uuid,
  text,
  boolean,
  timestamp,
  integer,
  real,
  unique,
  pgEnum,
  jsonb,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// Enums
export const userRoleEnum = pgEnum("user_role", ["admin", "user"]);
export const notificationTypeEnum = pgEnum("notification_type", [
  "daily_summary",
]);

// Users table
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  pinHash: text("pin_hash").notNull(),
  role: userRoleEnum("role").notNull().default("user"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Sessions table
export const sessions = pgTable("sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  token: text("token").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Categories table (from Excel "categories" sheet)
export const categories = pgTable("categories", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull().unique(),
  displayName: text("display_name").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Zones / Locations table (from Excel "zones" sheet)
export const locations = pgTable("locations", {
  id: uuid("id").primaryKey().defaultRandom(),
  locationId: text("location_id").notNull().unique(),
  name: text("name").notNull(),
  zone: text("zone"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Parts table - dynamic attributes stored in jsonb
export const parts = pgTable("parts", {
  id: uuid("id").primaryKey().defaultRandom(),
  partId: text("part_id").notNull().unique(),
  partName: text("part_name").notNull(),
  category: text("category"),
  profileImage: text("profile_image"),
  // Dynamic attributes from Excel headers (color, size, thickness, brand, etc.)
  attributes: jsonb("attributes").$type<Record<string, string | number | null>>().default({}),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Inventory table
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
    qty: integer("qty").notNull().default(0),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    unique("inventory_part_location_unique").on(table.partId, table.locationId),
  ]
);

// Inventory moves (audit trail)
export const inventoryMoves = pgTable("inventory_moves", {
  id: uuid("id").primaryKey().defaultRandom(),
  ts: timestamp("ts").notNull().defaultNow(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  partId: uuid("part_id")
    .notNull()
    .references(() => parts.id, { onDelete: "cascade" }),
  locationId: uuid("location_id")
    .notNull()
    .references(() => locations.id, { onDelete: "cascade" }),
  deltaQty: integer("delta_qty").notNull(),
  reason: text("reason"), // TAKE or RETURN
  jobNumber: text("job_number"),
  note: text("note"),
});

// Settings table for app configuration
export const settings = pgTable("settings", {
  id: uuid("id").primaryKey().defaultRandom(),
  key: text("key").notNull().unique(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Admin notifications table
export const adminNotifications = pgTable("admin_notifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  type: notificationTypeEnum("type").notNull(),
  title: text("title").notNull(),
  summary: text("summary").notNull(),
  data: text("data").notNull(), // JSON with move details
  date: timestamp("date").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Admin notification reads
export const adminNotificationReads = pgTable(
  "admin_notification_reads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    notificationId: uuid("notification_id")
      .notNull()
      .references(() => adminNotifications.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    readAt: timestamp("read_at").notNull().defaultNow(),
  },
  (table) => [
    unique("notification_read_unique").on(table.notificationId, table.userId),
  ]
);

// Dynamic column definitions (tracks which Excel headers map to part attributes)
export const columnDefinitions = pgTable("column_definitions", {
  id: uuid("id").primaryKey().defaultRandom(),
  columnKey: text("column_key").notNull().unique(), // normalized header name
  displayName: text("display_name").notNull(), // original header text
  isIdComponent: boolean("is_id_component").notNull().default(false), // marks headers used to generate partId
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
  inventoryMoves: many(inventoryMoves),
  notificationReads: many(adminNotificationReads),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, {
    fields: [sessions.userId],
    references: [users.id],
  }),
}));

export const partsRelations = relations(parts, ({ many }) => ({
  inventory: many(inventory),
  inventoryMoves: many(inventoryMoves),
}));

export const locationsRelations = relations(locations, ({ many }) => ({
  inventory: many(inventory),
  inventoryMoves: many(inventoryMoves),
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

export const inventoryMovesRelations = relations(inventoryMoves, ({ one }) => ({
  user: one(users, {
    fields: [inventoryMoves.userId],
    references: [users.id],
  }),
  part: one(parts, {
    fields: [inventoryMoves.partId],
    references: [parts.id],
  }),
  location: one(locations, {
    fields: [inventoryMoves.locationId],
    references: [locations.id],
  }),
}));

export const adminNotificationsRelations = relations(
  adminNotifications,
  ({ many }) => ({
    reads: many(adminNotificationReads),
  })
);

export const adminNotificationReadsRelations = relations(
  adminNotificationReads,
  ({ one }) => ({
    notification: one(adminNotifications, {
      fields: [adminNotificationReads.notificationId],
      references: [adminNotifications.id],
    }),
    user: one(users, {
      fields: [adminNotificationReads.userId],
      references: [users.id],
    }),
  })
);

// Types
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Session = typeof sessions.$inferSelect;
export type Part = typeof parts.$inferSelect;
export type NewPart = typeof parts.$inferInsert;
export type Location = typeof locations.$inferSelect;
export type NewLocation = typeof locations.$inferInsert;
export type Category = typeof categories.$inferSelect;
export type Inventory = typeof inventory.$inferSelect;
export type InventoryMove = typeof inventoryMoves.$inferSelect;
export type Setting = typeof settings.$inferSelect;
export type AdminNotification = typeof adminNotifications.$inferSelect;
export type ColumnDefinition = typeof columnDefinitions.$inferSelect;
