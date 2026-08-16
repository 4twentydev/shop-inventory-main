/**
 * Barcode utility for generating composite pipe-separated barcode strings
 * compatible with Global Shop ERP (Code 128 format).
 *
 * All barcode data is prefixed with %$ as required by Global Shop.
 * Empty trailing segments are stripped to keep barcodes short.
 */

/** Global Shop required prefix */
const GS_PREFIX = "%$";

export interface ExtrusionBarcodeData {
  poNumber: string;
  partNumber: string;
  color: string;
  temper: string;
  manufacturer: string;
  bundleNumber: string;
  length: string;
}

export interface SheetGoodsBarcodeData {
  poNumber: string;
  palletNumber: string;
  color: string;
  length: string;
  width: string;
  sheets: string;
}

/** Strip empty trailing segments so the barcode stays compact. */
function compact(segments: string[]): string {
  const trimmed = segments.map((v) => (v || "").trim());
  // Remove empty trailing values
  while (trimmed.length > 0 && trimmed[trimmed.length - 1] === "") {
    trimmed.pop();
  }
  return GS_PREFIX + trimmed.join("|");
}

/**
 * Generate a barcode string for an extrusion item.
 * Format: %$PO#|Part#|Color|Temper|Mfg|Bundle#|Len
 */
export function generateExtrusionBarcode(data: ExtrusionBarcodeData): string {
  return compact([
    data.poNumber,
    data.partNumber,
    data.color,
    data.temper,
    data.manufacturer,
    data.bundleNumber,
    data.length,
  ]);
}

/**
 * Generate a barcode string for a sheet goods item.
 * Format: %$PO#|Pallet#|Color|LxW|Sheets
 */
export function generateSheetGoodsBarcode(data: SheetGoodsBarcodeData): string {
  const l = (data.length || "").trim();
  const w = (data.width || "").trim();
  const dims = l && w ? `${l}x${w}` : l || w || "";
  return compact([
    data.poNumber,
    data.palletNumber,
    data.color,
    dims,
    data.sheets,
  ]);
}

/**
 * Parse a barcode string back into raw segments (strips %$ prefix).
 */
export function parseBarcodeString(barcode: string): string[] {
  const raw = barcode.startsWith(GS_PREFIX) ? barcode.slice(GS_PREFIX.length) : barcode;
  return raw.split("|");
}
