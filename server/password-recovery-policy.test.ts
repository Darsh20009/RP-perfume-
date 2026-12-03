import assert from "node:assert/strict";
import test from "node:test";
import { matchesPasswordRecoveryIdentity } from "./password-recovery-policy";

test("password recovery requires the exact account name and a matching order", () => {
  assert.equal(matchesPasswordRecoveryIdentity("ليلى أحمد", "ليلى أحمد", true), true);
  assert.equal(matchesPasswordRecoveryIdentity("ليلى أحمد", "ليلى أحمد", false), false);
  assert.equal(matchesPasswordRecoveryIdentity("", "ليلى أحمد", true), false);
  assert.equal(matchesPasswordRecoveryIdentity("ليلى أحمد", "ليلى محمود", true), false);
});

test("password recovery name matching ignores repeated spaces and letter case", () => {
  assert.equal(matchesPasswordRecoveryIdentity("  LAYLA   AHMED ", "layla ahmed", true), true);
});
