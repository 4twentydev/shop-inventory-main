import postgres from "postgres";
import { config } from "dotenv";
import { readdirSync } from "fs";
import { join, extname, basename } from "path";

// Load .env.local
config({ path: ".env.local" });

// All categories that may have profile images (extrusions + panel/misc categories)
const ALL_IMAGE_CATEGORIES = [
  // Extrusion categories
  "PER_EXT",
  "DRY_EXT",
  "WET_EXT",
  "SRS_EXT",
  "CLIP_EXT",
  "OTHER_EXT",
  "HPL_EXT",
  "FC_EXT",
  "SPL_EXT",
  // Panel / misc categories
  "ACM",
  "SPL",
  "HPL",
  "RIVET",
  "MISC",
  // Legacy names for backwards compat during migration
  "PER Extrusions",
  "DRY Extrusions",
  "WET Extrusions",
  "SRS Extrusions",
  "OTHER Extrusions",
  "WET",
  "SRS",
];

const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg"]);

// Detect actual column names by checking what the DB has
async function getPartColumns(sql: postgres.Sql) {
  const rows = await sql`
    SELECT column_name FROM information_schema.columns
    WHERE table_name = 'parts' AND table_schema = 'public'
  `;
  return new Set(rows.map((r) => r.column_name as string));
}

async function assignExtrusionImages() {
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL environment variable is required");
    console.error("Make sure .env.local is present with DATABASE_URL set.");
    process.exit(1);
  }

  const sql = postgres(process.env.DATABASE_URL);

  // Detect which column names the DB actually uses
  const columns = await getPartColumns(sql);
  const skuCol = columns.has("sku") ? "sku" : "part_id";
  const nameCol = columns.has("name") ? "name" : "part_name";
  const imageCol = columns.has("image_url") ? "image_url" : "profile_image";

  // Build a map from { normalizedName → filename }
  const publicDir = join(process.cwd(), "public");
  const imageMap = new Map<string, string>();

  const files = readdirSync(publicDir);
  for (const file of files) {
    const ext = extname(file).toLowerCase();
    if (!IMAGE_EXTENSIONS.has(ext)) continue;

    const base = basename(file, ext).toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!base) continue;

    // Keep shortest filename per normalized name
    if (!imageMap.has(base) || file.length < imageMap.get(base)!.length) {
      imageMap.set(base, file);
    }
  }

  console.log("Assign Profile Images to Extrusion Parts");
  console.log("=========================================\n");
  console.log(`Found ${imageMap.size} image files in /public/`);
  console.log(`Using DB columns: sku=${skuCol}, name=${nameCol}, image=${imageCol}`);

  // Fetch all parts that may have profile images using raw SQL with detected column names
  const placeholders = ALL_IMAGE_CATEGORIES.map((_, i) => `$${i + 1}`).join(", ");
  const extrusionParts = await sql.unsafe(
    `SELECT id, ${skuCol} AS sku, ${nameCol} AS name, color, category, ${imageCol} AS image_url
     FROM parts WHERE category IN (${placeholders})`,
    ALL_IMAGE_CATEGORIES
  );

  console.log(`\nFound ${extrusionParts.length} parts in database.\n`);

  let assigned = 0;
  let alreadySet = 0;
  let notFound = 0;
  const missing: string[] = [];

  for (const part of extrusionParts) {
    const partNameNormalized = (part.name as string).trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    let matchedPath: string | null = null;

    // Exact match on part name
    if (imageMap.has(partNameNormalized)) {
      matchedPath = imageMap.get(partNameNormalized)!;
    } else {
      // Prefix match
      for (const [key, filename] of imageMap.entries()) {
        if (key.startsWith(partNameNormalized) || partNameNormalized.startsWith(key)) {
          if (!matchedPath || filename.length < matchedPath.length) {
            matchedPath = filename;
          }
        }
      }
    }

    if (!matchedPath) {
      notFound++;
      missing.push(`  MISSING: "${part.sku}" (name: "${part.name}", color: "${part.color}", category: "${part.category}")`);
      continue;
    }

    if (part.image_url === matchedPath) {
      alreadySet++;
      continue;
    }

    try {
      await sql.unsafe(
        `UPDATE parts SET ${imageCol} = $1 WHERE id = $2`,
        [matchedPath, part.id]
      );
      console.log(`  OK: "${part.sku}" → ${imageCol} = "${matchedPath}"`);
      assigned++;
    } catch (err) {
      console.error(`  ERROR updating "${part.sku}": ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  console.log("\n=== Summary ===");
  console.log(`Assigned:     ${assigned}`);
  console.log(`Already set:  ${alreadySet}`);
  console.log(`No image:     ${notFound}`);

  if (missing.length > 0) {
    console.log(`\nParts with no matching image (${missing.length}):`);
    missing.forEach((m) => console.log(m));
  }

  await sql.end();
}

assignExtrusionImages();
