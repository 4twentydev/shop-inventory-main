import { isExtrusionCategory } from "@/lib/parts-catalog";
import { PROFILE_IMAGE_INDEX } from "@/lib/profile-image-index";

function normalizeToken(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function findProfileImage(name: string): string | null {
  const token = normalizeToken(name);
  if (!token) return null;

  // Exact match
  if (PROFILE_IMAGE_INDEX[token]) return PROFILE_IMAGE_INDEX[token];

  // Prefix match: match keys that start with the token where the remaining
  // suffix is purely numeric (e.g. "RDT" matches "RDT150" but not "RDTF",
  // since "150" is a size suffix while "F" indicates a different profile).
  for (const [key, path] of Object.entries(PROFILE_IMAGE_INDEX)) {
    if (key.startsWith(token) && /^\d*$/.test(key.slice(token.length))) {
      return path;
    }
  }

  return null;
}

export function resolveExtrusionProfileImage({
  category,
  partName,
  sku,
  imageUrl,
}: {
  category: string | null;
  partName: string | null;
  sku?: string | null;
  color?: string | null;
  imageUrl?: string | null;
}): string | null {
  if (imageUrl) return imageUrl;
  if (!category || !isExtrusionCategory(category)) return null;

  if (partName) {
    const match = findProfileImage(partName);
    if (match) return match;
  }

  const baseSku = sku ? sku.split("-")[0] : "";
  if (baseSku) {
    const match = findProfileImage(baseSku);
    if (match) return match;
  }

  return null;
}
