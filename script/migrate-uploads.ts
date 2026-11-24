import { createReadStream } from "node:fs";
import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import mongoose from "mongoose";

if (!process.env.MONGODB_URI) {
  throw new Error("MONGODB_URI must be set to migrate existing images.");
}

const GRIDFS_BUCKET_NAME = "appImages";
const uploadsDir = path.join(process.cwd(), "uploads");
const imageExtensions = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif"]);

function mimeFor(filename: string) {
  const extension = path.extname(filename).toLowerCase();
  return {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
  }[extension] || "application/octet-stream";
}

await mongoose.connect(process.env.MONGODB_URI);
try {
  const db = mongoose.connection.db;
  if (!db) throw new Error("MongoDB connected without an active database.");

  const bucket = new mongoose.mongo.GridFSBucket(db, { bucketName: GRIDFS_BUCKET_NAME });
  const entries = await readdir(uploadsDir, { withFileTypes: true });
  const files = entries.filter(
    (entry) =>
      entry.isFile() &&
      !entry.name.startsWith("._") &&
      imageExtensions.has(path.extname(entry.name).toLowerCase()),
  );

  let uploaded = 0;
  let alreadyPresent = 0;
  let failed = 0;
  let bytesUploaded = 0;

  for (const file of files) {
    const existing = await bucket
      .find({ filename: file.name })
      .limit(1)
      .toArray();
    if (existing.length > 0) {
      alreadyPresent++;
      continue;
    }

    const filePath = path.join(uploadsDir, file.name);
    try {
      const fileStats = await stat(filePath);
      const uploadStream = bucket.openUploadStream(file.name, {
        metadata: { contentType: mimeFor(file.name) },
      });
      await pipeline(createReadStream(filePath), uploadStream);
      uploaded++;
      bytesUploaded += fileStats.size;
    } catch {
      failed++;
      console.error("[uploads:migrate] An image could not be copied to MongoDB; check the connection and available database storage.");
    }
  }

  console.log(
    `[uploads:migrate] Uploaded ${uploaded}; already present ${alreadyPresent}; failed ${failed}; bytes copied ${bytesUploaded}. Local files were preserved.`,
  );

  if (failed > 0) process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
