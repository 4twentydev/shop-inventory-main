import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "../drizzle/schema";

const SAMPLE_LOCATIONS = [
  // Warehouse Zone A - Shelving
  { code: "A1", type: "Shelf", zone: "Warehouse A" },
  { code: "A2", type: "Shelf", zone: "Warehouse A" },
  { code: "A3", type: "Shelf", zone: "Warehouse A" },
  { code: "A4", type: "Shelf", zone: "Warehouse A" },
  // Warehouse Zone B - Racks
  { code: "B1", type: "Rack", zone: "Warehouse B" },
  { code: "B2", type: "Rack", zone: "Warehouse B" },
  { code: "B3", type: "Rack", zone: "Warehouse B" },
  { code: "B4", type: "Rack", zone: "Warehouse B" },
  // Warehouse Zone C - Pallets
  { code: "C1", type: "Pallet", zone: "Warehouse C" },
  { code: "C2", type: "Pallet", zone: "Warehouse C" },
  { code: "C3", type: "Pallet", zone: "Warehouse C" },
  { code: "C4", type: "Pallet", zone: "Warehouse C" },
  // Receiving/Shipping
  { code: "REC-1", type: "Staging", zone: "Receiving" },
  { code: "REC-2", type: "Staging", zone: "Receiving" },
  { code: "SHIP-1", type: "Staging", zone: "Shipping" },
  { code: "SHIP-2", type: "Staging", zone: "Shipping" },
  // Shop Floor
  { code: "SHOP-1", type: "Workstation", zone: "Shop Floor" },
  { code: "SHOP-2", type: "Workstation", zone: "Shop Floor" },
  { code: "SHOP-3", type: "Workstation", zone: "Shop Floor" },
];

async function seedLocations() {
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL environment variable is required");
    process.exit(1);
  }

  const sql = postgres(process.env.DATABASE_URL);
  const db = drizzle(sql, { schema });

  console.log("Seeding locations...");

  try {
    // Check existing locations
    const existing = await db.select().from(schema.locations);
    const existingIds = new Set(existing.map((l) => l.code));

    // Filter out locations that already exist
    const newLocations = SAMPLE_LOCATIONS.filter(
      (loc) => !existingIds.has(loc.code)
    );

    if (newLocations.length === 0) {
      console.log("All sample locations already exist.");
      console.log(`  Total locations: ${existing.length}`);
      return;
    }

    // Insert new locations
    const result = await db
      .insert(schema.locations)
      .values(newLocations)
      .returning();

    console.log(`Successfully seeded ${result.length} locations!`);
    result.forEach((loc) => {
      console.log(`  ${loc.code} (${loc.type} - ${loc.zone})`);
    });

    if (existingIds.size > 0) {
      console.log(`  Skipped ${existingIds.size} existing locations.`);
    }
  } catch (error) {
    console.error("Failed to seed locations:", error);
    process.exit(1);
  }
}

seedLocations();
