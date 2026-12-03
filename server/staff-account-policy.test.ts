import assert from "node:assert/strict";
import test from "node:test";
import { isStaffAccountRole, shouldStaffAccountBeActive } from "./staff-account-policy";

test("every staff role stays active even if old data says disabled", () => {
  for (const role of ["admin", "assistant_manager", "tech_support", "accountant", "legal_consultant", "employee", "support", "cashier"]) {
    assert.equal(isStaffAccountRole(role), true);
    assert.equal(shouldStaffAccountBeActive(role, false), true);
  }
});

test("customer account status remains controlled by its stored value", () => {
  assert.equal(isStaffAccountRole("customer"), false);
  assert.equal(shouldStaffAccountBeActive("customer", false), false);
  assert.equal(shouldStaffAccountBeActive("customer", true), true);
});
