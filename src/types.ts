export interface StorageOptions {
  /** S3-compatible endpoint (e.g. https://xxx.r2.cloudflarestorage.com) */
  endpoint: string;
  /** Region, defaults to "auto" */
  region?: string;
  /** S3 credentials */
  credentials: {
    accessKeyId: string;
    secretAccessKey: string;
  };
  /** Bucket name */
  bucket: string;
  /** Public access domain (e.g. img.maigic.top) */
  publicDomain: string;
  /** Key prefix in bucket, defaults to "blog" */
  keyPrefix?: string;
}

export type WatermarkPosition =
  | "bottom-left"
  | "bottom-right"
  | "top-left"
  | "top-right";

export interface WatermarkOptions {
  /** Path to watermark image (SVG or PNG) */
  imagePath: string;
  /** Opacity 0-1, defaults to 0.15 */
  opacity?: number;
  /** Max watermark size in px, defaults to 120 */
  maxSize?: number;
  /** Skip watermark if image short side is below this, defaults to 400 */
  minImageSize?: number;
  /** Padding from edge in px, defaults to 16 */
  padding?: number;
  /** Watermark position, defaults to "bottom-left" */
  position?: WatermarkPosition;
}

export interface MarkdownOptions {
  /** Directories to scan for markdown files */
  dirs: string[];
  /** Glob pattern for markdown files, defaults to double-star-slash-md */
  filePattern?: string;
}

export interface BlogtoolOptions {
  /** S3 storage configuration */
  storage: StorageOptions;
  /** Watermark configuration (optional) */
  watermark?: WatermarkOptions;
  /** Markdown scanning configuration */
  markdown: MarkdownOptions;
}

export interface ProcessOptions extends BlogtoolOptions {
  /** Dry-run mode: preview without uploading */
  dryRun?: boolean;
  /** Process a single file (overrides markdown.dirs) */
  file?: string;
}

export interface ImageResult {
  /** Original local path in markdown */
  localPath: string;
  /** Absolute path on disk */
  absolutePath: string;
  /** R2 object key */
  key: string;
  /** Public URL after upload */
  url: string;
  /** Whether the file was uploaded (false = already existed) */
  uploaded: boolean;
  /** Whether watermark was applied */
  watermarked: boolean;
}

export interface FileResult {
  /** Markdown file path */
  filePath: string;
  /** Images processed in this file */
  images: ImageResult[];
  /** Whether the file content was modified */
  modified: boolean;
}

export interface ProcessResult {
  /** Results per file */
  files: FileResult[];
  /** Total images uploaded */
  uploaded: number;
  /** Total images skipped (already existed) */
  skipped: number;
}
