import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { writeFile, unlink } from "fs/promises";
import path from "path";
import { PROFILE_IMAGE_INDEX } from "@/lib/profile-image-index";

const PUBLIC_DIR = path.join(process.cwd(), "public");

export async function GET() {
  try {
    await requireAdmin();

    const profiles: string[] = [];

    // Use the pre-built static index (works in serverless/deployed environments)
    for (const filename of Object.values(PROFILE_IMAGE_INDEX)) {
      if (!profiles.includes(filename)) {
        profiles.push(filename);
      }
    }

    profiles.sort();

    return NextResponse.json({ profiles });
  } catch (error) {
    if (error instanceof Error && error.message === "Admin access required") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Profiles list error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to list profiles" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin();

    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    // Validate file type
    if (!file.type.startsWith("image/")) {
      return NextResponse.json({ error: "File must be an image" }, { status: 400 });
    }

    // Sanitize filename - only allow alphanumeric, dash, underscore, dot
    const originalName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const destPath = path.join(PUBLIC_DIR, originalName);

    const buffer = Buffer.from(await file.arrayBuffer());
    await writeFile(destPath, buffer);

    return NextResponse.json({ filename: originalName }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "Admin access required") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Profile upload error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to upload profile" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    await requireAdmin();

    const { searchParams } = new URL(request.url);
    const filename = searchParams.get("filename");

    if (!filename) {
      return NextResponse.json({ error: "Filename is required" }, { status: 400 });
    }

    // Sanitize: allow flat filenames only, prevent traversal
    if (filename.includes("..") || filename.includes("/") || !/^[a-zA-Z0-9._() -]+$/.test(filename)) {
      return NextResponse.json({ error: "Invalid filename" }, { status: 400 });
    }

    const filePath = path.join(PUBLIC_DIR, filename);
    await unlink(filePath);

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof Error && error.message === "Admin access required") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof Error && "code" in error && (error as NodeJS.ErrnoException).code === "ENOENT") {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }
    console.error("Profile delete error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to delete profile" },
      { status: 500 }
    );
  }
}
