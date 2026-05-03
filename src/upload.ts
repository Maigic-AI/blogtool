import { readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { join, dirname, extname } from "node:path";
import { extractLocalImagePaths, replaceImagePath } from "./markdown.js";
import { applyWatermark } from "./watermark.js";
import {
  createStorageClient,
  fileExists,
  uploadBuffer,
  buildKey,
  buildPublicUrl,
} from "./storage.js";
import type { ProcessOptions, ProcessResult, FileResult, ImageResult } from "./types.js";

const IMAGE_EXTENSIONS = new Set([
  ".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg", ".bmp", ".avif",
]);

function getMarkdownFiles(dirs: string[], pattern: string): string[] {
  const files: string[] = [];
  const recursive = pattern.includes("**");

  function walk(d: string) {
    for (const entry of readdirSync(d, { withFileTypes: true })) {
      const full = join(d, entry.name);
      if (entry.isDirectory() && recursive) walk(full);
      else if (entry.name.endsWith(".md")) files.push(full);
    }
  }

  for (const dir of dirs) {
    const abs = join(process.cwd(), dir);
    if (existsSync(abs)) walk(abs);
  }
  return files;
}

export async function processImages(options: ProcessOptions): Promise<ProcessResult> {
  const {
    storage: storageOpts,
    watermark: watermarkOpts,
    markdown: mdOpts,
    dryRun = false,
    file: singleFile,
  } = options;

  const client = createStorageClient(storageOpts);
  const prefix = storageOpts.keyPrefix || "blog";

  const files = singleFile
    ? [join(process.cwd(), singleFile)]
    : getMarkdownFiles(mdOpts.dirs, mdOpts.filePattern ?? "**/*.md");

  const results: FileResult[] = [];
  let totalUploaded = 0;
  let totalSkipped = 0;

  for (const filePath of files) {
    if (!existsSync(filePath)) continue;

    const content = readFileSync(filePath, "utf-8");
    const localPaths = extractLocalImagePaths(content);

    if (localPaths.length === 0) {
      results.push({ filePath, images: [], modified: false });
      continue;
    }

    const mdDir = dirname(filePath);
    let newContent = content;
    const images: ImageResult[] = [];

    for (const imgPath of localPaths) {
      const absImgPath = join(mdDir, imgPath);

      if (!existsSync(absImgPath)) {
        continue;
      }

      const ext = extname(imgPath).toLowerCase();
      if (!IMAGE_EXTENSIONS.has(ext)) continue;

      // Read and optionally watermark
      let imageBuffer: Buffer = Buffer.from(readFileSync(absImgPath));
      let watermarked = false;

      if (watermarkOpts) {
        const processed = await applyWatermark(imageBuffer, absImgPath, watermarkOpts);
        if (processed.length !== imageBuffer.length || !processed.equals(imageBuffer)) {
          imageBuffer = processed;
          watermarked = true;
        }
      }

      const key = buildKey(imageBuffer, ext, prefix);
      const url = buildPublicUrl(storageOpts.publicDomain, key);

      let uploaded = false;

      if (dryRun) {
        images.push({ localPath: imgPath, absolutePath: absImgPath, key, url, uploaded: false, watermarked });
        continue;
      }

      const exists = await fileExists(client, storageOpts.bucket, key);
      if (exists) {
        totalSkipped++;
      } else {
        await uploadBuffer(client, storageOpts.bucket, imageBuffer, key, ext);
        uploaded = true;
        totalUploaded++;
      }

      images.push({ localPath: imgPath, absolutePath: absImgPath, key, url, uploaded, watermarked });

      newContent = replaceImagePath(newContent, imgPath, url);
    }

    const modified = !dryRun && newContent !== content;
    if (modified) {
      writeFileSync(filePath, newContent, "utf-8");
    }

    results.push({ filePath, images, modified });
  }

  return { files: results, uploaded: totalUploaded, skipped: totalSkipped };
}
