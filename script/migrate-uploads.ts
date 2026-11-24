import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { Client } from "@replit/object-storage";

const bucketId =
  process.env.OBJECT_STORAGE_BUCKET || process.env.REPLIT_OBJECT_STORAGE_BUCKET;

if (!bucketId) {
  throw new Error("Set OBJECT_STORAGE_BUCKET to the Replit App Storage bucket ID.");
}

const uploadsDir = path.join(process.cwd(), "uploads");
const entries = await readdir(uploadsDir, { withFileTypes: true });
const imageExtensions = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif"]);
const files = entries.filter(
  (entry) =>
    entry.isFile() &&
    !entry.name.startsWith("._") &&
    imageExtensions.has(path.extname(entry.name).toLowerCase()),
);
const client = new Client({ bucketId });

let uploaded = 0;
let alreadyPresent = 0;
let failed = 0;
let bytesUploaded = 0;

for (const file of files) {
  const filePath = path.join(uploadsDir, file.name);
  const existing = await client.exists(file.name);
  if (!existing.ok) {
    failed++;
    console.error("[uploads:migrate] Could not check an existing object.");
    continue;
  }
  if (existing.value) {
    alreadyPresent++;
    continue;
  }

  const [contents, fileStats] = await Promise.all([
    readFile(filePath),
    stat(filePath),
  ]);
  const result = await client.uploadFromBytes(file.name, contents);
  if (!result.ok) {
    failed++;
    console.error("[uploads:migrate] An image could not be copied to App Storage.");
    continue;
  }

  uploaded++;
  bytesUploaded += fileStats.size;
}

console.log(
  `[uploads:migrate] Uploaded ${uploaded}; already present ${alreadyPresent}; failed ${failed}; bytes copied ${bytesUploaded}. Local files were preserved.`,
);

if (failed > 0) process.exitCode = 1;
