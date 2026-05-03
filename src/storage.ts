import { createHash } from "node:crypto";
import {
  S3Client,
  PutObjectCommand,
  HeadObjectCommand,
} from "@aws-sdk/client-s3";
import type { StorageOptions } from "./types.js";

const CONTENT_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".bmp": "image/bmp",
  ".avif": "image/avif",
};

export function createStorageClient(options: StorageOptions): S3Client {
  return new S3Client({
    region: options.region || "auto",
    endpoint: options.endpoint,
    credentials: {
      accessKeyId: options.credentials.accessKeyId,
      secretAccessKey: options.credentials.secretAccessKey,
    },
  });
}

export async function fileExists(
  client: S3Client,
  bucket: string,
  key: string
): Promise<boolean> {
  try {
    await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return true;
  } catch {
    return false;
  }
}

export async function uploadBuffer(
  client: S3Client,
  bucket: string,
  body: Buffer,
  key: string,
  ext: string
): Promise<void> {
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: CONTENT_TYPES[ext] || "application/octet-stream",
    })
  );
}

export function buildKey(
  buffer: Buffer,
  ext: string,
  prefix: string
): string {
  const hash = createHash("md5").update(buffer).digest("hex");
  return `${prefix}/${hash.slice(0, 2)}/${hash}${ext}`;
}

export function buildPublicUrl(domain: string, key: string): string {
  return `https://${domain}/${key}`;
}
