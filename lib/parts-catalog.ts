/**
 * Parts catalog definitions derived from NEW_PARTS_LIST.xlsx.
 *
 * This is the single source of truth for:
 *  - Category list and grouping
 *  - Color options per category
 *  - Thickness options per category
 *  - Brand options per category
 *  - Length options per category
 *  - Part name hints per category
 */

// ─── Category Definitions ───────────────────────────────────────────────────

export interface CategoryDef {
  value: string;
  label: string;
  group: string;
  /** Color choices shown as a dropdown. null = free-text autocomplete. */
  colorOptions: string[] | null;
  /** Thickness choices shown as a dropdown (mm). null = free-text number input. */
  thicknessOptions: string[] | null;
  /** Brand choices shown as a dropdown. null = free-text autocomplete. */
  brandOptions: string[] | null;
  /** Length choices shown as a dropdown (feet). null = free-text input. */
  lengthOptions: string[] | null;
  /** Whether the Part ID is auto-generated */
  autoGenerateId: boolean;
  /** Hint text for the Part Name field */
  partNameHint: string;
  /** Whether this category shows job number, dimensions, etc. */
  showJobNumber: boolean;
  showDimensions: boolean;
  showThickness: boolean;
  showBrand: boolean;
  showColor: boolean;
  showLength: boolean;
}

export const CATEGORIES: CategoryDef[] = [
  // Extrusion categories
  {
    value: "DRY_EXT",
    label: "DRY Extrusions",
    group: "Extrusions",
    colorOptions: ["Black", "Silver", "Mill", "Custom"],
    thicknessOptions: null,
    brandOptions: null,
    lengthOptions: ["16'", "21'"],
    autoGenerateId: true,
    partNameHint: "e.g. RDL, RDTSH, RDZ",
    showJobNumber: false,
    showDimensions: false,
    showThickness: false,
    showBrand: false,
    showColor: true,
    showLength: true,
  },
  {
    value: "PER_EXT",
    label: "PER Extrusions",
    group: "Extrusions",
    colorOptions: ["Black", "Silver", "Mill", "Custom"],
    thicknessOptions: null,
    brandOptions: null,
    lengthOptions: ["16'", "21'"],
    autoGenerateId: true,
    partNameHint: "e.g. PERL, PERR, PERZ",
    showJobNumber: false,
    showDimensions: false,
    showThickness: false,
    showBrand: false,
    showColor: true,
    showLength: true,
  },
  {
    value: "SRS_EXT",
    label: "SRS Extrusions",
    group: "Extrusions",
    colorOptions: ["Mill"],
    thicknessOptions: null,
    brandOptions: null,
    lengthOptions: ["16'", "21'"],
    autoGenerateId: true,
    partNameHint: "e.g. SRSC4, SRSC6",
    showJobNumber: false,
    showDimensions: false,
    showThickness: false,
    showBrand: false,
    showColor: true,
    showLength: true,
  },
  {
    value: "WET_EXT",
    label: "WET Extrusions",
    group: "Extrusions",
    colorOptions: ["Mill"],
    thicknessOptions: null,
    brandOptions: null,
    lengthOptions: ["16'", "21'"],
    autoGenerateId: true,
    partNameHint: "e.g. RRWR, RRWL, RRWB",
    showJobNumber: false,
    showDimensions: false,
    showThickness: false,
    showBrand: false,
    showColor: true,
    showLength: true,
  },
  {
    value: "CLIP_EXT",
    label: "Clip Extrusions",
    group: "Extrusions",
    colorOptions: null, // clips have varied colors per part
    thicknessOptions: null,
    brandOptions: null,
    lengthOptions: ["16'", "21'"],
    autoGenerateId: true,
    partNameHint: "e.g. SRSTLC, SRSJTC3, SPLCLP12",
    showJobNumber: false,
    showDimensions: false,
    showThickness: false,
    showBrand: false,
    showColor: true,
    showLength: true,
  },
  {
    value: "OTHER_EXT",
    label: "Other Extrusions",
    group: "Extrusions",
    colorOptions: null,
    thicknessOptions: null,
    brandOptions: null,
    lengthOptions: ["16'", "21'"],
    autoGenerateId: true,
    partNameHint: "e.g. S, HA, SH, Z, TM",
    showJobNumber: false,
    showDimensions: false,
    showThickness: false,
    showBrand: false,
    showColor: true,
    showLength: true,
  },
  {
    value: "HPL_EXT",
    label: "HPL Extrusions",
    group: "Extrusions",
    colorOptions: ["Black"],
    thicknessOptions: null,
    brandOptions: null,
    lengthOptions: ["16'", "21'"],
    autoGenerateId: true,
    partNameHint: "e.g. TRJHVY 173, TRJLT 174",
    showJobNumber: false,
    showDimensions: false,
    showThickness: false,
    showBrand: false,
    showColor: true,
    showLength: true,
  },
  {
    value: "FC_EXT",
    label: "FC Extrusions",
    group: "Extrusions",
    colorOptions: ["Black"],
    thicknessOptions: null,
    brandOptions: null,
    lengthOptions: ["16'", "21'"],
    autoGenerateId: true,
    partNameHint: "e.g. SPLHAT, SPLZEE, SPLMAT",
    showJobNumber: false,
    showDimensions: false,
    showThickness: false,
    showBrand: false,
    showColor: true,
    showLength: true,
  },
  // Sheet goods
  {
    value: "ACM_SHT",
    label: "ACM Sheets",
    group: "Sheets",
    colorOptions: null,
    thicknessOptions: null,
    brandOptions: ["Alucobond Plus", "Reyobond", "Plate", "Alpolic"],
    lengthOptions: null,
    autoGenerateId: true,
    partNameHint: "e.g. ACM_PLUS, ACM_REYO",
    showJobNumber: true,
    showDimensions: true,
    showThickness: true,
    showBrand: true,
    showColor: true,
    showLength: false,
  },
  {
    value: "FC_SHT",
    label: "FC Sheets",
    group: "Sheets",
    colorOptions: null,
    thicknessOptions: ["8", "10", "12"],
    brandOptions: null,
    lengthOptions: null,
    autoGenerateId: true,
    partNameHint: "e.g. SPL_SHT, SPL_GRAVIAL, SPL_PATINA",
    showJobNumber: true,
    showDimensions: true,
    showThickness: true,
    showBrand: true,
    showColor: true,
    showLength: false,
  },
  {
    value: "HPL_SHT",
    label: "HPL Sheets",
    group: "Sheets",
    colorOptions: null,
    thicknessOptions: ["8", "10", "12"],
    brandOptions: null,
    lengthOptions: null,
    autoGenerateId: true,
    partNameHint: "e.g. HPL_SHT",
    showJobNumber: true,
    showDimensions: true,
    showThickness: true,
    showBrand: true,
    showColor: true,
    showLength: false,
  },
  // Other categories
  {
    value: "RIVET",
    label: "Rivets",
    group: "Other",
    colorOptions: null,
    thicknessOptions: null,
    brandOptions: null,
    lengthOptions: null,
    autoGenerateId: false,
    partNameHint: "e.g. RIVET",
    showJobNumber: true,
    showDimensions: false,
    showThickness: false,
    showBrand: false,
    showColor: true,
    showLength: false,
  },
  {
    value: "MISC",
    label: "Miscellaneous",
    group: "Other",
    colorOptions: null,
    thicknessOptions: null,
    brandOptions: null,
    lengthOptions: null,
    autoGenerateId: false,
    partNameHint: "e.g. SRS_GUSSET, PER-DRY_GUSSET",
    showJobNumber: false,
    showDimensions: false,
    showThickness: false,
    showBrand: false,
    showColor: false,
    showLength: false,
  },
];

// ─── Legacy category mapping (old DB values → new values) ────────────────────
// Used by migration scripts and import logic to normalize old category strings.

export const LEGACY_CATEGORY_REMAP: Record<string, string> = {
  SRS: "SRS_EXT",
  WET: "WET_EXT",
  SPL_EXT: "FC_EXT",
  ACM: "ACM_SHT",
  SPL: "FC_SHT",
  HPL: "HPL_SHT",
};

// ─── Catalog Parts (from NEW_PARTS_LIST.xlsx) ───────────────────────────────
// Each entry represents a canonical part from the workbook.
// Only fields with fixed values are included; "Options" fields
// (e.g. "Color Options", "Thickness Options") are omitted because
// those are selected at receiving time.

export interface CatalogPart {
  partName: string;
  category: string;
  /** Fixed color — only set when the workbook specifies a single value (not "Color Options") */
  color?: string;
  /** Fixed brand */
  brand?: string;
  /** Fixed thickness in mm — only set when the workbook specifies a single value (not "Thickness Options") */
  thickness?: number;
}

export const CATALOG_PARTS: CatalogPart[] = [
  // ── DRY_EXT ── Color Options: Black, Silver, Mill, Custom (not fixed)
  { partName: "RDTSH", category: "DRY_EXT" },
  { partName: "RDL", category: "DRY_EXT" },
  { partName: "RDR", category: "DRY_EXT" },
  { partName: "RDT", category: "DRY_EXT" },
  { partName: "RDZ", category: "DRY_EXT" },
  { partName: "RDZH", category: "DRY_EXT" },
  { partName: "RDTP", category: "DRY_EXT" },
  { partName: "RDTPH", category: "DRY_EXT" },
  { partName: "RDBB", category: "DRY_EXT" },
  { partName: "RDTR", category: "DRY_EXT" },
  { partName: "RDIC", category: "DRY_EXT" },
  { partName: "RDJF", category: "DRY_EXT" },
  { partName: "RDTS", category: "DRY_EXT" },
  { partName: "RDXTC", category: "DRY_EXT" },
  { partName: "J", category: "DRY_EXT" },
  { partName: "RDXT", category: "DRY_EXT" },
  { partName: "RDXB", category: "DRY_EXT" },
  { partName: "RDCJC", category: "DRY_EXT" },
  { partName: "RDJ", category: "DRY_EXT" },
  { partName: "RDTH", category: "DRY_EXT" },
  { partName: "RDHA", category: "DRY_EXT" },
  { partName: "RDGHA", category: "DRY_EXT" },
  { partName: "RDFEC", category: "DRY_EXT" },
  { partName: "RDFED", category: "DRY_EXT" },
  { partName: "RDFEE", category: "DRY_EXT" },
  { partName: "RDFEA", category: "DRY_EXT" },
  { partName: "RDFEB", category: "DRY_EXT" },
  { partName: "RDOBQ", category: "DRY_EXT" },
  { partName: "RDGT", category: "DRY_EXT" },
  { partName: "RDCJ", category: "DRY_EXT" },
  { partName: "RDWEG", category: "DRY_EXT" },
  { partName: "RDJQ", category: "DRY_EXT" },
  { partName: "RDTRC", category: "DRY_EXT" },
  { partName: "RDTQ2", category: "DRY_EXT" },
  { partName: "RDLM", category: "DRY_EXT" },
  { partName: "RDA", category: "DRY_EXT" },
  { partName: "RDS", category: "DRY_EXT" },
  { partName: "RDBP", category: "DRY_EXT" },
  { partName: "RDHF", category: "DRY_EXT" },
  { partName: "RDTQ", category: "DRY_EXT" },
  { partName: "RDTF", category: "DRY_EXT" },
  { partName: "RDTW", category: "DRY_EXT" },
  { partName: "RDGE", category: "DRY_EXT" },
  { partName: "RDPP", category: "DRY_EXT" },
  { partName: "RDTA", category: "DRY_EXT" },
  { partName: "RDLT", category: "DRY_EXT" },
  { partName: "RDHH", category: "DRY_EXT" },
  { partName: "RDOB", category: "DRY_EXT" },

  // ── PER_EXT ── Color Options: Black, Silver, Mill, Custom (not fixed)
  { partName: "PERL", category: "PER_EXT" },
  { partName: "PERR", category: "PER_EXT" },
  { partName: "PERZ", category: "PER_EXT" },
  { partName: "PERFL", category: "PER_EXT" },
  { partName: "PERB", category: "PER_EXT" },
  { partName: "PERT", category: "PER_EXT" },
  { partName: "PERJM", category: "PER_EXT" },
  { partName: "PERTP", category: "PER_EXT" },
  { partName: "PERHA", category: "PER_EXT" },
  { partName: "PERJE", category: "PER_EXT" },
  { partName: "PERICA", category: "PER_EXT" },
  { partName: "PERJSHA", category: "PER_EXT" },
  { partName: "PERJS", category: "PER_EXT" },
  { partName: "PERSHA", category: "PER_EXT" },
  { partName: "PERCJF", category: "PER_EXT" },
  { partName: "PERJ", category: "PER_EXT" },
  { partName: "PERXB", category: "PER_EXT" },
  { partName: "PERXT", category: "PER_EXT" },
  { partName: "PERTF", category: "PER_EXT" },
  { partName: "PERSP", category: "PER_EXT" },
  { partName: "PERCJ", category: "PER_EXT" },
  { partName: "PERTFE", category: "PER_EXT" },
  { partName: "PERHF2", category: "PER_EXT" },
  { partName: "PERVFE", category: "PER_EXT" },
  { partName: "PERJF", category: "PER_EXT" },

  // ── SRS_EXT ── Fixed color: Mill
  { partName: "SRSC4", category: "SRS_EXT", color: "Mill" },
  { partName: "SRSC6", category: "SRS_EXT", color: "Mill" },

  // ── WET_EXT ── Fixed color: Mill
  { partName: "RRWR", category: "WET_EXT", color: "Mill" },
  { partName: "RRWL", category: "WET_EXT", color: "Mill" },
  { partName: "RRWB", category: "WET_EXT", color: "Mill" },
  { partName: "RRWZ", category: "WET_EXT", color: "Mill" },
  { partName: "RRWLD", category: "WET_EXT", color: "Mill" },
  { partName: "RRWRD", category: "WET_EXT", color: "Mill" },
  { partName: "RRWCB", category: "WET_EXT", color: "Mill" },
  { partName: "RRWCA", category: "WET_EXT", color: "Mill" },
  { partName: "RRWZD", category: "WET_EXT", color: "Mill" },

  // ── CLIP_EXT ── Fixed color per part (SRS-prefixed clips)
  { partName: "SRSJTC3", category: "CLIP_EXT", color: "Black" },
  { partName: "SRSJTT3", category: "CLIP_EXT", color: "Tan" },
  { partName: "SRSDLC3", category: "CLIP_EXT", color: "Red" },
  { partName: "SRSDLT3", category: "CLIP_EXT", color: "Light Green" },
  { partName: "SRSDLV3", category: "CLIP_EXT", color: "Adobe Brown" },
  { partName: "SRSLZ3", category: "CLIP_EXT", color: "Silver" },
  { partName: "SRSZ3", category: "CLIP_EXT", color: "White" },
  { partName: "SRSJF3", category: "CLIP_EXT", color: "Dark Brown" },
  { partName: "SRSJWC3", category: "CLIP_EXT", color: "Orange" },
  { partName: "SRSJWT3", category: "CLIP_EXT", color: "Blue" },
  { partName: "SRSDWT3", category: "CLIP_EXT", color: "Purple" },
  { partName: "SRSFEC3", category: "CLIP_EXT", color: "Hunter Green" },
  { partName: "SRSFET3", category: "CLIP_EXT", color: "Light Blue" },
  { partName: "SRSJSC", category: "CLIP_EXT", color: "Yellow" },
  { partName: "SRSASC", category: "CLIP_EXT", color: "Black" },
  { partName: "SRSBLC", category: "CLIP_EXT", color: "Pink" },
  { partName: "SRSTLC", category: "CLIP_EXT", color: "Cyan" },
  // Non-SRS clips
  { partName: "SPLCLP12", category: "CLIP_EXT", color: "Brown" },
  { partName: "SPLCLP8", category: "CLIP_EXT", color: "Black" },
  { partName: "SPFISC12", category: "CLIP_EXT", color: "White" },
  { partName: "SPFISC8", category: "CLIP_EXT", color: "Sand" },
  { partName: "TRECC", category: "CLIP_EXT", color: "Mill" },

  // ── OTHER_EXT ── No fixed color/brand/thickness
  { partName: "S", category: "OTHER_EXT" },
  { partName: "HA", category: "OTHER_EXT" },
  { partName: "SH", category: "OTHER_EXT" },
  { partName: "Z", category: "OTHER_EXT" },
  { partName: "TM", category: "OTHER_EXT" },
  { partName: "SWB", category: "OTHER_EXT" },
  { partName: "SWT", category: "OTHER_EXT" },
  { partName: "FTM-ACM", category: "OTHER_EXT" },
  { partName: "PARTITION", category: "OTHER_EXT" },
  { partName: "ZEE", category: "OTHER_EXT" },
  { partName: "EXTRCLP", category: "OTHER_EXT" },
  { partName: "PP1", category: "OTHER_EXT" },
  { partName: "TUBE", category: "OTHER_EXT" },

  // ── HPL_EXT ── Fixed color: Black
  { partName: "TRJHVY 173", category: "HPL_EXT", color: "Black" },
  { partName: "TRJLT 174", category: "HPL_EXT", color: "Black" },
  { partName: "TRHAT 175", category: "HPL_EXT", color: "Black" },
  { partName: "TRRAIL 176", category: "HPL_EXT", color: "Black" },
  { partName: "TRMAT 285", category: "HPL_EXT", color: "Black" },

  // ── FC_EXT (was SPL_EXT) ── Fixed color: Black
  { partName: "SPLHAT", category: "FC_EXT", color: "Black" },
  { partName: "SPLZEE", category: "FC_EXT", color: "Black" },
  { partName: "SPLMAT", category: "FC_EXT", color: "Black" },
  { partName: "SPLJ", category: "FC_EXT", color: "Black" },
  { partName: "SPLWHAT", category: "FC_EXT", color: "Black" },

  // ── ACM_SHT ── Fixed brand per part (color, dimensions, job# selected at receiving)
  { partName: "ACM_PLUS", category: "ACM_SHT", brand: "Alucobond Plus" },
  { partName: "ACM_REYO", category: "ACM_SHT", brand: "Reyobond" },
  { partName: "ACM_PLATE", category: "ACM_SHT", brand: "Plate" },
  { partName: "ACM_ALPOLIC", category: "ACM_SHT", brand: "Alpolic" },

  // ── FC_SHT (was SPL) ── SPL_SHT has Thickness Options (not fixed); others have fixed thickness
  { partName: "SPL_SHT", category: "FC_SHT" },
  { partName: "SPL_GRAVIAL", category: "FC_SHT", thickness: 12 },
  { partName: "SPL_PATINA", category: "FC_SHT", thickness: 8 },

  // ── HPL_SHT ── HPL_SHT has Thickness Options (not fixed)
  { partName: "HPL_SHT", category: "HPL_SHT" },

  // ── RIVET ──
  { partName: "RIVET", category: "RIVET" },

  // ── MISC ──
  { partName: "SRS_GUSSET", category: "MISC" },
  { partName: "PER-DRY_GUSSET", category: "MISC" },
];

/** Set of all canonical part names from the catalog (for filtering) */
export const CATALOG_PART_NAMES: Set<string> = new Set(
  CATALOG_PARTS.map((p) => p.partName)
);

/** Array version for use with SQL inArray() */
export const CATALOG_PART_NAMES_ARRAY: string[] = [...CATALOG_PART_NAMES];

/** Lookup a catalog entry by partName (returns first match) */
export function getCatalogPart(partName: string): CatalogPart | undefined {
  return CATALOG_PARTS.find((p) => p.partName === partName);
}

// ─── Helpers ────────────────────────────────────────────────────────────────

export const CATEGORY_VALUES = CATEGORIES.map((c) => c.value);

export const CATEGORY_BY_VALUE = new Map(CATEGORIES.map((c) => [c.value, c]));

export const CATEGORY_GROUPS = (() => {
  const groups: { group: string; categories: CategoryDef[] }[] = [];
  const seen = new Map<string, CategoryDef[]>();
  for (const cat of CATEGORIES) {
    if (!seen.has(cat.group)) {
      const arr: CategoryDef[] = [];
      seen.set(cat.group, arr);
      groups.push({ group: cat.group, categories: arr });
    }
    seen.get(cat.group)!.push(cat);
  }
  return groups;
})();

export function isExtrusionCategory(category: string): boolean {
  const cat = CATEGORY_BY_VALUE.get(category);
  return cat?.group === "Extrusions";
}

export function isSheetCategory(category: string): boolean {
  const cat = CATEGORY_BY_VALUE.get(category);
  return cat?.group === "Sheets";
}

export function getCategoryDef(category: string): CategoryDef | undefined {
  return CATEGORY_BY_VALUE.get(category);
}

/** Image prefix for filtering profile images from /public per extrusion type */
export function getExtrusionImagePrefix(category: string): string {
  switch (category) {
    case "PER_EXT":
      return "PER";
    case "DRY_EXT":
      return "RD";
    case "WET_EXT":
      return "RRW";
    case "SRS_EXT":
      return "SRS";
    case "CLIP_EXT":
      return ""; // show all
    case "OTHER_EXT":
      return "";
    case "HPL_EXT":
      return "TR";
    case "FC_EXT":
      return "SPL";
    default:
      return "";
  }
}
