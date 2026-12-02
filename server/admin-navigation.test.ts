import assert from "node:assert/strict";
import test from "node:test";
import {
  canAccessAdminLink,
  canAccessAdminTab,
  firstAccessibleAdminTab,
} from "../shared/admin-navigation";

test("employee navigation contains only modules covered by assigned permissions", () => {
  const employee = {
    role: "employee",
    permissions: ["orders.view", "products.view", "pos.access"],
  };
  assert.equal(canAccessAdminTab(employee, "orders"), true);
  assert.equal(canAccessAdminTab(employee, "products"), true);
  assert.equal(canAccessAdminTab(employee, "settings"), false);
  assert.equal(canAccessAdminTab(employee, "integrations"), false);
  assert.equal(firstAccessibleAdminTab(employee), "orders");
});

test("admin keeps the complete navigation and quick links", () => {
  const admin = { role: "admin", permissions: [] };
  assert.equal(canAccessAdminTab(admin, "integrations"), true);
  assert.equal(canAccessAdminLink(admin, "/cash-report"), true);
  assert.equal(canAccessAdminLink(admin, "/pos"), true);
});

test("staff quick links follow their assigned permissions", () => {
  const cashier = { role: "cashier", permissions: ["pos.access"] };
  assert.equal(canAccessAdminLink(cashier, "/pos"), true);
  assert.equal(canAccessAdminLink(cashier, "/cash-report"), false);
  assert.equal(canAccessAdminLink(cashier, "/"), true);
});
