import { randomBytes, scrypt, timingSafeEqual } from "crypto";
import { promisify } from "util";

const scryptAsync = promisify(scrypt);

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const hash = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${hash.toString("hex")}.${salt}`;
}

export function isPasswordHash(stored: unknown): stored is string {
  if (typeof stored !== "string") return false;
  const parts = stored.split(".");
  return parts.length === 2 &&
    /^[a-f0-9]{128}$/i.test(parts[0]) &&
    /^[a-f0-9]{32}$/i.test(parts[1]);
}

export async function verifyPassword(candidate: unknown, stored: unknown): Promise<boolean> {
  if (typeof candidate !== "string" || typeof stored !== "string" || !candidate || !stored) return false;

  if (!isPasswordHash(stored)) {
    const candidateBytes = Buffer.from(candidate);
    const storedBytes = Buffer.from(stored);
    return candidateBytes.length === storedBytes.length && timingSafeEqual(candidateBytes, storedBytes);
  }

  const [expectedHash, salt] = stored.split(".");
  const derived = (await scryptAsync(candidate, salt, 64)) as Buffer;
  const expected = Buffer.from(expectedHash, "hex");
  return expected.length === derived.length && timingSafeEqual(expected, derived);
}
