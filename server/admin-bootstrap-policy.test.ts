import assert from "node:assert/strict";
import test from "node:test";
import { hashPassword } from "./password";
import { shouldResetAdminPassword } from "./admin-bootstrap-policy";

test("admin bootstrap password is not reapplied when the configured secret is unchanged", async () => {
  const marker = await hashPassword("bootstrap-password");
  assert.equal(await shouldResetAdminPassword("bootstrap-password", marker), false);
});

test("changing the configured admin secret triggers one password reset", async () => {
  const marker = await hashPassword("old-bootstrap-password");
  assert.equal(await shouldResetAdminPassword("new-bootstrap-password", marker), true);
});

test("legacy admin records without a bootstrap marker get initialized once", async () => {
  assert.equal(await shouldResetAdminPassword("bootstrap-password", undefined), true);
});
