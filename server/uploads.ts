/**
 * Uploaded files are stored in MongoDB GridFS so they survive app updates.
 * Local disk remains a fallback only for standalone development without a
 * connected MongoDB instance. Both modes keep the `/uploads/<filename>` URL.
 */

import fs from "fs";
import path from "path";
import { createReadStream } from "node:fs";
import { pipeline } from "node:stream/promises";
import type { Request, Response } from "express";
import mongoose from "mongoose";

const LOCAL_DIR = path.join(process.cwd(), "uploads");
if (!fs.existsSync(LOCAL_DIR)) fs.mkdirSync(LOCAL_DIR, { recursive: true });
const GRIDFS_BUCKET_NAME = "appImages";

function getImageBucket() {
  const db = mongoose.connection.db;
  if (mongoose.connection.readyState !== 1 || !db) {
    throw new Error("MongoDB must be connected before storing or serving images");
  }
  return new mongoose.mongo.GridFSBucket(db, { bucketName: GRIDFS_BUCKET_NAME });
}

const MIME_BY_EXT: Record<string, string> = {
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".webp": "image/webp", ".gif": "image/gif", ".svg": "image/svg+xml",
  ".mp4": "video/mp4", ".webm": "video/webm", ".pdf": "application/pdf",
};
function mimeFor(name: string): string {
  return MIME_BY_EXT[path.extname(name).toLowerCase()] || "application/octet-stream";
}

export function getLocalUploadsDir() { return LOCAL_DIR; }
export function isCloudMode() { return mongoose.connection.readyState === 1; }

export interface UploadResult {
  filename: string;
  url: string;
  storage: "mongodb" | "local";
  bytes: number;
}

/** Persist a Multer temporary file in MongoDB GridFS before removing its local copy. */
export async function persistUpload(localPath: string, filename: string): Promise<UploadResult> {
  const stats = fs.statSync(localPath);
  try {
    const bucket = getImageBucket();
    const uploadStream = bucket.openUploadStream(filename, {
      metadata: { contentType: mimeFor(filename) },
    });
    await pipeline(createReadStream(localPath), uploadStream);
    try { fs.unlinkSync(localPath); } catch {}
    return { filename, url: `/uploads/${filename}`, storage: "mongodb", bytes: stats.size };
  } catch (e: any) {
    if (process.env.NODE_ENV === "production" || process.env.REPL_ID) throw e;
    console.error(`[uploads] MongoDB upload failed (${filename}), keeping local copy:`, e?.message);
    return { filename, url: `/uploads/${filename}`, storage: "local", bytes: stats.size };
  }
}

/** Express handler that serves /uploads/:key from MongoDB GridFS or local disk.
 *  Uses path.basename to strip any traversal attempts (../ or %2e%2e/), and verifies
 *  the resolved local path stays inside LOCAL_DIR before serving. */
export async function serveUpload(req: Request, res: Response) {
  const rawKey = req.params.key || "";
  const key = path.basename(rawKey); // strips any directory components
  if (!key || key !== rawKey) return res.sendStatus(400);

  // Try local disk first (fast path — multer-saved files, dev mode, fallback)
  const localPath = path.join(LOCAL_DIR, key);
  const resolved = path.resolve(localPath);
  if (!resolved.startsWith(path.resolve(LOCAL_DIR) + path.sep)) {
    return res.sendStatus(400);
  }
  if (fs.existsSync(resolved)) {
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.setHeader("Content-Type", mimeFor(key));
    res.setHeader("X-Content-Type-Options", "nosniff");
    return res.sendFile(resolved);
  }

  try {
    const bucket = getImageBucket();
    const [file] = await bucket.find({ filename: key }).sort({ uploadDate: -1 }).limit(1).toArray();
    if (!file) return res.sendStatus(404);
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.setHeader("Content-Type", file.metadata?.contentType || mimeFor(key));
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Length", file.length);
    const stream = bucket.openDownloadStream(file._id);
    stream.on("error", (e: any) => {
      console.error(`[uploads] MongoDB image read failed for ${key}:`, e?.message);
      if (!res.headersSent) res.sendStatus(502);
      else res.destroy(e);
    });
    return stream.pipe(res);
  } catch (e: any) {
    console.error(`[uploads] MongoDB image read failed for ${key}:`, e?.message);
    return res.sendStatus(502);
  }
}

/** Optional: delete a file from the active backend. */
export async function deleteUpload(filename: string): Promise<boolean> {
  let ok = false;
  const localPath = path.join(LOCAL_DIR, filename);
  if (fs.existsSync(localPath)) { try { fs.unlinkSync(localPath); ok = true; } catch {} }
  try {
    const bucket = getImageBucket();
    const files = await bucket.find({ filename }).toArray();
    for (const file of files) {
      await bucket.delete(file._id);
      ok = true;
    }
  } catch (e: any) {
    console.error(`[uploads] MongoDB image delete failed for ${filename}:`, e?.message);
  }
  return ok;
}
