import { Command } from "commander";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, extname } from "node:path";
import { pathToFileURL } from "node:url";
import { processImages } from "./upload.js";
import type { BlogtoolOptions, ProcessOptions } from "./types.js";

async function loadConfig(configPath: string): Promise<BlogtoolOptions> {
  const absPath = join(process.cwd(), configPath);
  if (!existsSync(absPath)) {
    console.log(`Config file not found: ${absPath}, skipping blogtool`);
    process.exit(0);
  }

  const ext = extname(configPath).toLowerCase();
  if (ext === ".json") {
    return JSON.parse(readFileSync(absPath, "utf-8"));
  }

  const mod = await import(pathToFileURL(absPath).href);
  return mod.default || mod;
}

function logResults(result: Awaited<ReturnType<typeof processImages>>, dryRun: boolean) {
  for (const file of result.files) {
    if (file.images.length === 0) {
      console.log(`  Skipped (no local images): ${file.filePath}`);
      continue;
    }

    console.log(`  Processing: ${file.filePath} (${file.images.length} local image(s))`);
    for (const img of file.images) {
      if (dryRun) {
        console.log(`    [dry-run] ${img.localPath} -> ${img.url}`);
      } else {
        const status = img.uploaded ? "Uploaded" : "Already exists, skipped";
        console.log(`    ${status}: ${img.localPath} -> ${img.url}`);
      }
    }

    if (file.modified) {
      console.log(`    Updated: ${file.filePath}`);
    }
  }

  if (!dryRun) {
    console.log(`\nUploaded: ${result.uploaded} | Skipped: ${result.skipped}`);
  }
}

const CONFIG_TEMPLATE = `export default {
  storage: {
    // S3-compatible endpoint (Cloudflare R2 example)
    endpoint: \`https://\${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com\`,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
    },
    bucket: process.env.R2_BUCKET,
    // Public access domain for uploaded images
    publicDomain: "img.example.com",
    // Key prefix in bucket (default: "blog")
    // keyPrefix: "blog",
  },

  // Watermark config (remove this section to disable)
  watermark: {
    // Path to watermark image (SVG or PNG)
    imagePath: "./logo.svg",
    opacity: 0.15,
    maxSize: 120,
    minImageSize: 400,
    padding: 16,
    position: "bottom-left",
  },

  markdown: {
    // Directories to scan for markdown files
    dirs: ["./src/content/blog"],
  },
};
`;

async function main() {
  const program = new Command();

  program
    .name("blogtool")
    .description("Upload markdown local images to S3/R2 with watermark and link replacement")
    .version("1.0.0");

  program
    .command("init")
    .description("generate a config file template")
    .option("-o, --output <path>", "output file path", "blogtool.config.mjs")
    .action((opts) => {
      const outPath = join(process.cwd(), opts.output);
      if (existsSync(outPath)) {
        console.error(`File already exists: ${opts.output}`);
        process.exit(1);
      }
      writeFileSync(outPath, CONFIG_TEMPLATE, "utf-8");
      console.log(`Created: ${opts.output}`);
    });

  program
    .option("-c, --config <path>", "config file path", "blogtool.config.mjs")
    .option("--dry-run", "preview without uploading", false)
    .option("-f, --file <path>", "process a single markdown file")
    .action(async (opts) => {
      const config = await loadConfig(opts.config);

      const processOpts: ProcessOptions = {
        ...config,
        dryRun: opts.dryRun,
        file: opts.file,
      };

      console.log(`blogtool${opts.dryRun ? " (dry-run)" : ""}`);
      console.log(`Domain: ${config.storage.publicDomain}`);
      console.log(`Bucket: ${config.storage.bucket}\n`);

      const result = await processImages(processOpts);
      logResults(result, opts.dryRun);

      console.log("\nDone!");
    });

  program.parse();
}

main().catch((err) => {
  console.error("Error:", err.message);
  process.exit(1);
});
