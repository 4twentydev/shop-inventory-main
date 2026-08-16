import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { processImportWorkbook } from "@/lib/import-workbook";
import { readFile } from "fs/promises";
import path from "path";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    await requireAdmin();

    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const useStarterWorkbook = formData.get("useStarterWorkbook") === "true";
    const clearBeforeImport = formData.get("clearBeforeImport") === "true";

    if (!file && !useStarterWorkbook) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }

    let buffer: ArrayBuffer;
    if (useStarterWorkbook) {
      const starterWorkbookPath = path.join(process.cwd(), "public", "inventory-import-ready.xlsx");
      const fileBuffer = await readFile(starterWorkbookPath);
      buffer = fileBuffer.buffer.slice(fileBuffer.byteOffset, fileBuffer.byteOffset + fileBuffer.byteLength);
    } else {
      buffer = await file!.arrayBuffer();
    }

    const result = await processImportWorkbook(buffer, clearBeforeImport);

    if (!result.success) {
      return NextResponse.json(result, { status: 400 });
    }

    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof Error && error.message === "Admin access required") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Import error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Import failed",
      },
      { status: 500 }
    );
  }
}
