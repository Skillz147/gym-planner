/**
 * Rasterize brand SVGs into PWA / platform icons.
 * Run: node scripts/generate-brand-icons.mjs
 */
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const brandDir = join(root, "public", "brand");
const iconsDir = join(root, "public", "icons");
const appDir = join(root, "src", "app");

mkdirSync(iconsDir, { recursive: true });

const appIconSvg = readFileSync(join(brandDir, "app-icon.svg"));
const markSvg = readFileSync(join(brandDir, "mark.svg"));
const ogSvg = readFileSync(join(brandDir, "og.svg"));

const BG = "#0B0F14";

/** Maskable safe zone: logo fits in central 80% (Android adaptive icon). */
async function maskablePng(size) {
  const inner = Math.round(size * 0.8);
  const inset = Math.round((size - inner) / 2);
  const markRaster = await sharp(markSvg).resize(inner, inner).png().toBuffer();
  return sharp({
    create: {
      width: size,
      height: size,
      channels: 4,
      background: BG,
    },
  })
    .composite([{ input: markRaster, left: inset, top: inset }])
    .png()
    .toBuffer();
}

async function main() {
  await sharp(appIconSvg).resize(192, 192).png().toFile(join(iconsDir, "icon-192.png"));
  await sharp(appIconSvg).resize(512, 512).png().toFile(join(iconsDir, "icon-512.png"));

  const m192 = await maskablePng(192);
  const m512 = await maskablePng(512);
  writeFileSync(join(iconsDir, "icon-192-maskable.png"), m192);
  writeFileSync(join(iconsDir, "icon-512-maskable.png"), m512);

  await sharp(appIconSvg).resize(180, 180).png().toFile(join(iconsDir, "apple-touch-icon.png"));

  writeFileSync(join(iconsDir, "icon.svg"), markSvg);
  writeFileSync(join(appDir, "icon.svg"), appIconSvg);

  const favicon32 = await sharp(appIconSvg).resize(32, 32).png().toBuffer();
  await sharp(favicon32)
    .resize(32, 32)
    .toFile(join(appDir, "favicon.ico"));

  await sharp(ogSvg).resize(1200, 630).png().toFile(join(iconsDir, "og.png"));
  await sharp(ogSvg).resize(1200, 630).png().toFile(join(brandDir, "og.png"));

  console.log("Brand icons generated in public/icons/ and src/app/");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});