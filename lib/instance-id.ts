/**
 * Instance ID generation for parts.
 *
 * An Instance ID is a human-readable, auto-generated unique identifier that
 * captures the specific attributes of a part instance (part name, job number,
 * color, dimensions, thickness, brand, etc.).
 *
 * This keeps the base part catalog simple (just part names from NEW_PARTS_LIST.xlsx)
 * while giving every unique inventory instance its own stable, readable ID.
 *
 * Format (fields separated by underscores, only non-empty fields included):
 *   {partName}_{jobNumber}_{width}x{length}_{thickness}mm_{brand}_{color}
 *
 * Examples:
 *   Extrusion:  RDTSH_Black
 *   ACM:        ACM_PLUS_24013_50x100_AlucobondPlus_Red
 *   SPL:        SPL_SHT_24013_50x120_12mm_CaratCoral8033
 *   HPL:        HPL_SHT_25014_73x110_10mm_Enigma0923
 *   Rivet:      RIVET_24013_Red
 *   Misc:       SRS_GUSSET
 */

export interface InstanceIdFields {
  partName: string;
  jobNumber?: string | null;
  width?: number | null;
  length?: number | null;
  thickness?: number | null;
  brand?: string | null;
  color?: string | null;
}

/** Strip all whitespace from a string (for safe inclusion in IDs). */
function strip(val: string): string {
  return val.replace(/\s+/g, "");
}

/** Format a number cleanly — no trailing zeros or decimal point. */
function fmtNum(val: number): string {
  return Number.isInteger(val) ? String(Math.round(val)) : String(val);
}

/**
 * Generate a deterministic Instance ID from a set of part attributes.
 *
 * Rules:
 * - Start with the sanitised part name (required).
 * - Append job number if present.
 * - Append dimensions as {W}x{L} if both width and length are present.
 * - Append thickness as {T}mm if present.
 * - Append brand (spaces stripped) if present.
 * - Append color (spaces stripped) if present.
 * - All segments are joined with underscores.
 *
 * Returns null if partName is empty/missing.
 */
export function generateInstanceId(fields: InstanceIdFields): string | null {
  const { partName, jobNumber, width, length, thickness, brand, color } = fields;

  if (!partName?.trim()) return null;

  const segments: string[] = [strip(partName.trim())];

  if (jobNumber?.trim()) {
    segments.push(strip(jobNumber.trim()));
  }

  if (width != null && length != null) {
    segments.push(`${fmtNum(width)}x${fmtNum(length)}`);
  } else if (width != null) {
    segments.push(fmtNum(width));
  } else if (length != null) {
    segments.push(fmtNum(length));
  }

  if (thickness != null) {
    segments.push(`${fmtNum(thickness)}mm`);
  }

  if (brand?.trim()) {
    segments.push(strip(brand.trim()));
  }

  if (color?.trim()) {
    segments.push(strip(color.trim()));
  }

  return segments.join("_");
}
