import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { config } from "dotenv";
import bcrypt from "bcryptjs";
import * as schema from "../drizzle/schema";

config({ path: ".env.local" });

async function main() {
  const sql = neon(process.env.DATABASE_URL!);
  const db = drizzle(sql, { schema });

  const pin = process.argv[2] || "1234";
  const name = process.argv[3] || "Admin";

  const pinHash = await bcrypt.hash(pin, 10);

  const [user] = await db
    .insert(schema.users)
    .values({
      name,
      pinHash,
      role: "admin",
      isActive: true,
    })
    .returning();

  console.log(`Admin user created: ${user.name} (PIN: ${pin})`);
}

main().catch(console.error);
