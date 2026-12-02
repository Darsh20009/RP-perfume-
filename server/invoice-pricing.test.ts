import assert from "node:assert/strict";
import test from "node:test";
import { canReadInvoice } from "./invoice-access";
import { buildInvoiceLineBreakdowns } from "./invoice-pricing";

test("invoice line shows VAT as included, not added on top", () => {
  const [line] = buildInvoiceLineBreakdowns(
    [{ title: "عطر", price: 115, quantity: 1 }],
    115,
    0,
    15,
  );

  assert.deepEqual(line, {
    description: "عطر",
    quantity: 1,
    unitPrice: 115,
    discount: 0,
    taxableAmount: 100,
    taxRate: 15,
    taxAmount: 15,
    total: 115,
  });
});

test("invoice discount is allocated before extracting included VAT", () => {
  const [line] = buildInvoiceLineBreakdowns(
    [{ title: "عطر", price: 115, quantity: 1 }],
    115,
    10,
    13.7,
  );

  assert.equal(line.discount, 10);
  assert.equal(line.total, 105);
  assert.equal(line.taxAmount, 13.7);
  assert.equal(line.taxableAmount, 91.3);
});

test("invoice line VAT sums to the stored order VAT across rounded items", () => {
  const lines = buildInvoiceLineBreakdowns(
    [
      { title: "الأول", price: 19.99, quantity: 2 },
      { title: "الثاني", price: 39.99, quantity: 1 },
    ],
    79.97,
    5,
    9.78,
  );

  assert.equal(lines.reduce((sum, line) => sum + line.taxAmount, 0), 9.78);
  assert.equal(lines.reduce((sum, line) => sum + line.total, 0), 74.97);
});

test("invoice endpoint access is limited to its owner or admin", () => {
  const invoice = { userId: "customer-1" };

  assert.equal(canReadInvoice(invoice, null), false);
  assert.equal(canReadInvoice(invoice, { id: "customer-1", role: "customer" }), true);
  assert.equal(canReadInvoice(invoice, { id: "customer-2", role: "customer" }), false);
  assert.equal(canReadInvoice(invoice, { id: "admin-1", role: "admin" }), true);
  assert.equal(canReadInvoice(invoice, { id: "admin-1", isAdmin: true }), true);
});
