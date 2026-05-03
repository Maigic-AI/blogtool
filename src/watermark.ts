import { readFileSync, existsSync } from "node:fs";
import { extname } from "node:path";
import sharp from "sharp";
import type { WatermarkOptions, WatermarkPosition } from "./types.js";

const IMAGE_EXTENSIONS = new Set([
  ".png", ".jpg", ".jpeg", ".webp", ".bmp", ".avif",
]);

const DEFAULTS = {
  opacity: 0.15,
  maxSize: 120,
  minImageSize: 400,
  padding: 16,
  position: "bottom-left" as WatermarkPosition,
};

let cachedWatermarkBuffer: Buffer | null = null;

async function createWatermarkBuffer(
  options: Required<Pick<WatermarkOptions, "imagePath" | "opacity" | "maxSize">>
): Promise<Buffer | null> {
  if (cachedWatermarkBuffer) return cachedWatermarkBuffer;

  const { imagePath, opacity, maxSize } = options;

  if (!existsSync(imagePath)) return null;

  const ext = extname(imagePath).toLowerCase();

  // SVG: remove background rects, wrap all content in opacity group
  if (ext === ".svg") {
    let svgContent = readFileSync(imagePath, "utf-8");
    // Remove full-size background rects
    svgContent = svgContent.replace(/<rect[^>]*width="512"[^>]*>\s*/g, "");
    // Remove any remaining solid background rects (white or dark fill, no x/y offset)
    svgContent = svgContent.replace(/<rect[^>]*fill="#1E1E1E"[^>]*>\s*/g, "");
    svgContent = svgContent.replace(/<rect[^>]*fill="white"[^>]*>\s*/g, "");
    // Wrap inner content in opacity group
    svgContent = svgContent.replace(
      /(<svg[^>]*>)([\s\S]*?)(<\/svg>)/,
      `$1<g opacity="${opacity}">$2</g>$3`
    );

    cachedWatermarkBuffer = await sharp(Buffer.from(svgContent))
      .resize(maxSize, maxSize, { fit: "contain" })
      .ensureAlpha()
      .png()
      .toBuffer();
  } else {
    // Raster image: apply opacity via composite
    const original = await sharp(imagePath)
      .resize(maxSize, maxSize, { fit: "contain" })
      .ensureAlpha()
      .toBuffer();

    const meta = await sharp(original).metadata();
    const alphaOverlay = Buffer.alloc(meta.width! * meta.height!, Math.round(opacity * 255));

    cachedWatermarkBuffer = await sharp(original)
      .joinChannel(alphaOverlay, { raw: { width: meta.width!, height: meta.height!, channels: 1 } })
      .png()
      .toBuffer();
  }

  return cachedWatermarkBuffer;
}

function computePosition(
  imgWidth: number,
  imgHeight: number,
  logoWidth: number,
  logoHeight: number,
  position: WatermarkPosition,
  padding: number
): { left: number; top: number } {
  switch (position) {
    case "top-left":
      return { left: padding, top: padding };
    case "top-right":
      return { left: imgWidth - logoWidth - padding, top: padding };
    case "bottom-right":
      return { left: imgWidth - logoWidth - padding, top: imgHeight - logoHeight - padding };
    case "bottom-left":
    default:
      return { left: padding, top: imgHeight - logoHeight - padding };
  }
}

export async function applyWatermark(
  imageBuffer: Buffer,
  filePath: string,
  options: WatermarkOptions
): Promise<Buffer> {
  const ext = extname(filePath).toLowerCase();
  if (!IMAGE_EXTENSIONS.has(ext)) return imageBuffer;

  const opts = { ...DEFAULTS, ...options };
  const logo = await createWatermarkBuffer({
    imagePath: opts.imagePath,
    opacity: opts.opacity,
    maxSize: opts.maxSize,
  });

  if (!logo) return imageBuffer;

  const image = sharp(imageBuffer);
  const meta = await image.metadata();

  const shortSide = Math.min(meta.width!, meta.height!);
  if (shortSide < opts.minImageSize) return imageBuffer;

  // Dynamic sizing: 8% of short side, capped at maxSize
  const logoSize = Math.min(Math.round(shortSide * 0.08), opts.maxSize);
  const resizedLogo = await sharp(logo)
    .resize(logoSize, logoSize, { fit: "contain" })
    .ensureAlpha()
    .png()
    .toBuffer();

  const logoMeta = await sharp(resizedLogo).metadata();
  const { left, top } = computePosition(
    meta.width!,
    meta.height!,
    logoMeta.width!,
    logoMeta.height!,
    opts.position,
    opts.padding
  );

  const format = meta.format || "png";
  return image
    .composite([{
      input: resizedLogo,
      left: Math.max(left, 0),
      top: Math.max(top, 0),
      blend: "over",
      premultiply: true,
    }])
    [format]({ quality: 90 })
    .toBuffer();
}
