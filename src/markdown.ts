const MD_IMAGE_RE = /!\[([^\]]*)\]\(([^)]+)\)/g;
const HTML_IMG_RE = /<img[^>]+src=["']([^"']+)["'][^>]*>/gi;

export function isLocalPath(p: string): boolean {
  const trimmed = p.trim();
  return (
    trimmed.length > 0 &&
    !trimmed.startsWith("http://") &&
    !trimmed.startsWith("https://") &&
    !trimmed.startsWith("//") &&
    !trimmed.startsWith("data:")
  );
}

export function extractLocalImagePaths(content: string): string[] {
  const paths = new Set<string>();

  for (const [, , path] of content.matchAll(MD_IMAGE_RE)) {
    if (isLocalPath(path)) paths.add(path);
  }

  for (const [, src] of content.matchAll(HTML_IMG_RE)) {
    if (isLocalPath(src)) paths.add(src);
  }

  return [...paths];
}

export function replaceImagePath(
  content: string,
  oldPath: string,
  newPath: string
): string {
  const escaped = oldPath.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  let result = content.replace(
    new RegExp(`(\\!\\[[^\\]]*\\]\\()${escaped}(\\))`, "g"),
    `$1${newPath}$2`
  );
  result = result.replace(
    new RegExp(`(<img[^>]+src=["'])${escaped}(["'][^>]*>)`, "gi"),
    `$1${newPath}$2`
  );

  return result;
}
