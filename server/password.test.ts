import { test } from "node:test";
import assert from "node:assert/strict";
import { scrypt } from "crypto";
import { promisify } from "util";
import { hashPassword, isPasswordHash, verifyPassword } from "./password";

const scryptAsync = promisify(scrypt);

test("staff passwords use the same salted scrypt format as login", async () => {
  const plainPassword = "staff-test-password";
  const stored = await hashPassword(plainPassword);
  const [hash, salt] = stored.split(".");
  const candidate = (await scryptAsync(plainPassword, salt, 64)) as Buffer;

  assert.match(hash, /^[a-f0-9]{128}$/);
  assert.match(salt, /^[a-f0-9]{32}$/);
  assert.equal(Buffer.from(hash, "hex").length, candidate.length);
  assert.deepEqual(Buffer.from(hash, "hex"), candidate);
  assert.notEqual(stored, plainPassword);
});

test("customer login verifies a stored password hash and rejects mismatches", async () => {
  const plainPassword = "customer-test-password";
  const stored = await hashPassword(plainPassword);

  assert.equal(isPasswordHash(stored), true);
  assert.equal(await verifyPassword(plainPassword, stored), true);
  assert.equal(await verifyPassword("different-password", stored), false);
  assert.equal(await verifyPassword("", stored), false);
});

test("legacy plaintext passwords can be checked before upgrading", async () => {
  assert.equal(isPasswordHash("legacy-customer-password"), false);
  assert.equal(await verifyPassword("legacy-customer-password", "legacy-customer-password"), true);
  assert.equal(await verifyPassword("wrong-password", "legacy-customer-password"), false);
});
