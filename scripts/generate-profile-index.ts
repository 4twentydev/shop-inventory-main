import fs from "node:fs";
import path from "node:path";

const PUBLIC_ROOT = path.join(process.cwd(), "public");
const OUTPUT_FILE = path.join(process.cwd(), "lib", "profile-image-index.ts");
const SUPPORTED_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp", ".svg"]);

function normalizeToken(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function generateIndex() {
  const index: Record<string, string> = {};

  const entries = fs.readdirSync(PUBLIC_ROOT, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const ext = path.extname(entry.name).toLowerCase();
    if (!SUPPORTED_EXTENSIONS.has(ext)) continue;

    const basename = path.basename(entry.name, ext);
    // Skip @2x retina variants — they are not unique profile images
    if (basename.startsWith("@") || basename.endsWith("@2x")) continue;
    const normalized = normalizeToken(basename);
    if (!normalized) continue;

    // Keep shortest filename per normalized name
    if (!index[normalized] || entry.name.length < index[normalized].length) {
      index[normalized] = entry.name;
    }
  }

  const lines: string[] = [
    '// Auto-generated from /public — regenerate with: bun run scripts/generate-profile-index.ts',
    '',
    'export const PROFILE_IMAGE_INDEX: Record<string, string> = {',
  ];

  const sorted = Object.entries(index).sort(([a], [b]) => a.localeCompare(b));
  for (const [key, value] of sorted) {
    lines.push(`  "${key}": "${value}",`);
  }

  lines.push('};');
  lines.push('');

  fs.writeFileSync(OUTPUT_FILE, lines.join('\n'));
  console.log(`Generated ${OUTPUT_FILE}`);
  console.log(`  ${sorted.length} images indexed`);
}

generateIndex();
