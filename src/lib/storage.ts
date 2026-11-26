import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { db } from "./db";

// Image storage with three interchangeable drivers:
//   local — a directory on the server (outside the public web root)
//   db    — the PostgreSQL database itself; needs no extra service, and is the
//           default on serverless hosts such as Vercel where the disk is not kept
//   s3    — any S3-compatible private bucket (best for large catalogues)
// Files are never exposed directly. They are served by /api/files/[...key],
// which checks permissions before returning private payment screenshots.

export type Folder = "products" | "payments";

const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const KEY_PATTERN = /^(products|payments)\/[a-f0-9-]{36}\.webp$/;

export function isValidKey(key: string): boolean {
  return KEY_PATTERN.test(key);
}

function driver(): "local" | "db" | "s3" {
  const chosen = process.env.STORAGE_DRIVER;
  if (chosen === "s3" || chosen === "db" || chosen === "local") return chosen;
  return process.env.VERCEL ? "db" : "local";
}
const localDir = () => path.resolve(/*turbopackIgnore: true*/ process.env.STORAGE_LOCAL_DIR || "./storage");

async function s3() {
  const { S3Client } = await import("@aws-sdk/client-s3");
  const bucket = process.env.S3_BUCKET;
  if (!bucket) throw new Error("S3_BUCKET is not configured");
  const client = new S3Client({
    region: process.env.S3_REGION || "auto",
    endpoint: process.env.S3_ENDPOINT || undefined,
    forcePathStyle: Boolean(process.env.S3_ENDPOINT),
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY_ID || "",
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || "",
    },
  });
  return { client, bucket };
}

async function put(key: string, body: Buffer) {
  if (driver() === "s3") {
    const { PutObjectCommand } = await import("@aws-sdk/client-s3");
    const { client, bucket } = await s3();
    await client.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: "image/webp" }));
    return;
  }
  if (driver() === "db") {
    await db.storedFile.create({ data: { key, data: new Uint8Array(body) } });
    return;
  }
  const target = path.join(localDir(), key);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, body);
}

/**
 * Validates and stores an image. The upload is decoded and re-encoded as WebP,
 * which guarantees the stored file really is an image, strips metadata (such as
 * GPS location in phone photos) and keeps file sizes small.
 */
export async function saveImageBuffer(input: Buffer, folder: Folder): Promise<string> {
  const output = await sharp(input, { limitInputPixels: 50_000_000 })
    .rotate()
    .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();
  const key = `${folder}/${randomUUID()}.webp`;
  await put(key, output);
  return key;
}

export type UploadResult = { ok: true; key: string } | { ok: false; error: string };

export async function saveUpload(file: File, folder: Folder): Promise<UploadResult> {
  if (file.size > MAX_UPLOAD_BYTES) return { ok: false, error: "Image is too large. The maximum size is 8 MB." };
  try {
    const key = await saveImageBuffer(Buffer.from(await file.arrayBuffer()), folder);
    return { ok: true, key };
  } catch {
    return { ok: false, error: "That file could not be read as an image. Please upload a JPG, PNG or WebP picture." };
  }
}

export async function readFile(key: string): Promise<Buffer | null> {
  if (!isValidKey(key)) return null;
  try {
    if (driver() === "s3") {
      const { GetObjectCommand } = await import("@aws-sdk/client-s3");
      const { client, bucket } = await s3();
      const res = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      if (!res.Body) return null;
      return Buffer.from(await res.Body.transformToByteArray());
    }
    if (driver() === "db") {
      const file = await db.storedFile.findUnique({ where: { key } });
      return file ? Buffer.from(file.data) : null;
    }
    return await fs.readFile(path.join(localDir(), key));
  } catch {
    return null;
  }
}

export async function deleteFile(key: string): Promise<void> {
  if (!isValidKey(key)) return;
  try {
    if (driver() === "s3") {
      const { DeleteObjectCommand } = await import("@aws-sdk/client-s3");
      const { client, bucket } = await s3();
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
      return;
    }
    if (driver() === "db") {
      await db.storedFile.deleteMany({ where: { key } });
      return;
    }
    await fs.unlink(path.join(localDir(), key));
  } catch {
    // A missing file is not an error worth surfacing.
  }
}

/** True when the form field actually contains an uploaded file. */
export function isUploadedFile(value: FormDataEntryValue | null): value is File {
  return typeof value === "object" && value !== null && "size" in value && value.size > 0;
}
