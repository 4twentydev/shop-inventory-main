import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { eq, ilike } from "drizzle-orm";
import { writeFile, mkdir } from "fs/promises";
import { join } from "path";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const user = await requireAdmin();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await request.formData();
    const files = formData.getAll("files") as File[];

    if (files.length === 0) {
      return NextResponse.json(
        { error: "No files uploaded" },
        { status: 400 }
      );
    }

    const profilesDir = join(process.cwd(), "public", "profiles");
    await mkdir(profilesDir, { recursive: true });

    let matched = 0;
    const unmatched: string[] = [];
    const total = files.length;

    for (const file of files) {
      try {
        // Extract filename without extension
        const originalName = file.name;
        const nameWithoutExt = originalName.replace(/\.[^.]+$/, "");

        // Save file to public/profiles/
        const buffer = Buffer.from(await file.arrayBuffer());
        const filePath = join(profilesDir, originalName);
        await writeFile(filePath, buffer);

        // Match to parts by partName (case-insensitive)
        const matchingParts = await db
          .select()
          .from(schema.parts)
          .where(ilike(schema.parts.partName, nameWithoutExt));

        if (matchingParts.length > 0) {
          const profileImagePath = `/profiles/${originalName}`;
          for (const part of matchingParts) {
            await db
              .update(schema.parts)
              .set({ profileImage: profileImagePath })
              .where(eq(schema.parts.id, part.id));
          }
          matched += matchingParts.length;
        } else {
          unmatched.push(originalName);
        }
      } catch (err) {
        unmatched.push(`${file.name} (error: ${String(err)})`);
      }
    }

    return NextResponse.json({ matched, unmatched, total });
  } catch (error) {
    console.error("Failed to process profile images:", error);
    return NextResponse.json(
      { error: "Failed to process profile images" },
      { status: 500 }
    );
  }
}
