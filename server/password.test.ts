import { test } from "node:test";
import assert from "node:assert/strict";
import { scrypt } from "crypto";
import { promisify } from "util";
import { hashPassword } from "./password";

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
