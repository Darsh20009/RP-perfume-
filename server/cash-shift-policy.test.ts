import assert from "node:assert/strict";
import test from "node:test";
import {
  canManageCashShift,
  canUseCashDrawer,
  canViewCashShiftReport,
  resolveCashShiftBranch,
} from "./cash-shift-policy";

test("cash drawer is unavailable to customer accounts", () => {
  assert.equal(canUseCashDrawer({ id: "customer-1", role: "customer" }), false);
});

test("cashier can manage only their own shift", () => {
  const cashier = { id: "cashier-1", role: "cashier", permissions: ["pos.access"] };
  assert.equal(canManageCashShift(cashier, { cashierId: "cashier-1" }), true);
  assert.equal(canManageCashShift(cashier, { cashierId: "cashier-2" }), false);
});

test("cash drawer users cannot choose another branch", () => {
  const cashier = { id: "cashier-1", role: "cashier", branchId: "riyadh", permissions: ["pos.access"] };
  assert.deepEqual(resolveCashShiftBranch(cashier), { ok: true, branchId: "riyadh" });
  assert.deepEqual(resolveCashShiftBranch(cashier, "jeddah"), { ok: false, reason: "branch_forbidden" });
});

test("cash report is limited to the assigned branch unless admin", () => {
  const accountant = { id: "accountant-1", branchId: "riyadh", permissions: ["reports.view"] };
  assert.equal(canViewCashShiftReport(accountant, "riyadh"), true);
  assert.equal(canViewCashShiftReport(accountant, "jeddah"), false);
  assert.equal(canViewCashShiftReport({ id: "staff-1" }, "riyadh"), false);
  assert.equal(canViewCashShiftReport({ id: "admin-1", role: "admin" }, "jeddah"), true);
});
