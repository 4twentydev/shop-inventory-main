"use server";

import { requireAdmin } from "@/lib/auth";
import { processImportWorkbook, type ImportReport } from "@/lib/import-workbook";

export type ImportActionResult =
  | { success: true; report: ImportReport }
  | { success: false; error: string };

/**
 * Server Action for importing Excel workbooks.
 * Uses the serverActions.bodySizeLimit (10MB) from next.config,
 * which is higher than the default route handler body limit.
 */
export async function importWorkbookAction(formData: FormData): Promise<ImportActionResult> {
  try {
    await requireAdmin();

    const file = formData.get("file") as File | null;
    const clearBeforeImport = formData.get("clearBeforeImport") === "true";

    if (!file) {
      return { success: false, error: "No file provided" };
    }

    const buffer = await file.arrayBuffer();
    return await processImportWorkbook(buffer, clearBeforeImport);
  } catch (error) {
    if (error instanceof Error && error.message === "Admin access required") {
      return { success: false, error: "Admin access required" };
    }
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Import action error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Import failed",
    };
  }
}
