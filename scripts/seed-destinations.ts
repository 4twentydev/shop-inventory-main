import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import * as schema from "../drizzle/schema";
import { config } from "dotenv";
import path from "path";

// Load .env.local
config({ path: path.resolve(process.cwd(), ".env.local") });

async function seedDestinations() {
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL environment variable is required");
    process.exit(1);
  }

  const sql = postgres(process.env.DATABASE_URL);
  const db = drizzle(sql, { schema });

  const destinations = [
    { code: "SHIPPING", type: "Destination", zone: "Shipping" },
    { code: "CNC-1", type: "Destination", zone: "CNC" },
    { code: "CNC-2", type: "Destination", zone: "CNC" },
    { code: "CNC-3", type: "Destination", zone: "CNC" },
    { code: "ELU-1", type: "Destination", zone: "ELU" },
    { code: "ELU-2", type: "Destination", zone: "ELU" },
    { code: "HOLDING", type: "Destination", zone: "Holding" },
  ];

  console.log("Seeding destination locations...");

  try {
    for (const dest of destinations) {
      // Check if location already exists
      const existing = await db
        .select()
        .from(schema.locations)
        .where(eq(schema.locations.code, dest.code))
        .limit(1);

      if (existing.length > 0) {
        console.log(`  Location ${dest.code} already exists, skipping.`);
        continue;
      }

      // Create location
      await db.insert(schema.locations).values(dest);
      console.log(`  ✓ Created location: ${dest.code} (${dest.zone})`);
    }

    console.log("\nDestination locations seeded successfully!");
  } catch (error) {
    console.error("Failed to seed destinations:", error);
    process.exit(1);
  }
}

seedDestinations();
