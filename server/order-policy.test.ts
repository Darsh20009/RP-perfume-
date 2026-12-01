import assert from "node:assert/strict";
import test from "node:test";
import { authorizeOrderPayment, resolveOrderIdentity, resolveOrderSettlement } from "./order-policy";
import { calculateCouponAdjustment, calculateOrderAmounts } from "./order-pricing";
import { insertOrderSchema } from "../shared/schema";
import { getEffectiveProductPrice } from "../shared/pricing";

test("online orders stay attached to the authenticated customer", () => {
  const result = resolveOrderIdentity(
    { id: "customer-1", role: "customer" },
    { type: "online", userId: "customer-2" },
  );

  assert.deepEqual(result, { ok: true, type: "online", userId: "customer-1" });
});

test("customers cannot create POS orders", () => {
  const result = resolveOrderIdentity(
    { id: "customer-1", role: "customer" },
    { type: "pos", userId: "customer-2" },
  );

  assert.deepEqual(result, { ok: false, reason: "pos_forbidden" });
});

test("authorized POS users can create an order for a selected customer", () => {
  const result = resolveOrderIdentity(
    { id: "cashier-1", role: "cashier", permissions: ["pos.access"] },
    { type: "pos", userId: "customer-2" },
  );

  assert.deepEqual(result, {
    ok: true,
    type: "pos",
    userId: "customer-2",
    cashierId: "cashier-1",
  });
});

test("customers cannot mark online gateway orders as paid", () => {
  assert.deepEqual(resolveOrderSettlement("online", "tap"), {
    ok: true,
    status: "pending_payment",
    paymentStatus: "pending",
  });
  assert.deepEqual(resolveOrderSettlement("online", "wallet"), {
    ok: true,
    status: "new",
    paymentStatus: "paid",
  });
});

test("POS settlement accepts only its supported methods", () => {
  assert.deepEqual(resolveOrderSettlement("pos", "cash"), {
    ok: true,
    status: "completed",
    paymentStatus: "paid",
  });
  assert.deepEqual(resolveOrderSettlement("pos", "tabby"), {
    ok: false,
    reason: "unsupported_pos_payment",
  });
});

test("order quantities must be positive whole numbers", () => {
  const order = {
    userId: "customer-1",
    total: "10",
    subtotal: "10",
    vatAmount: "1.30",
    shippingCost: "0",
    items: [{
      productId: "product-1",
      variantSku: "sku-1",
      quantity: 1,
      price: 10,
      cost: 5,
      title: "Test product",
    }],
    shippingMethod: "pickup",
    paymentMethod: "cash",
  };

  assert.equal(insertOrderSchema.safeParse(order).success, true);
  assert.equal(insertOrderSchema.safeParse({
    ...order,
    items: [{ ...order.items[0], quantity: -1 }],
  }).success, false);
  assert.equal(insertOrderSchema.safeParse({
    ...order,
    items: [{ ...order.items[0], quantity: 1.5 }],
  }).success, false);
});

test("payment initiation is bound to the owner, method, pending state, and stored amount", () => {
  const order = {
    userId: "customer-1",
    paymentMethod: "tabby",
    status: "pending_payment",
    paymentStatus: "pending",
    total: "125.50",
  };

  assert.deepEqual(authorizeOrderPayment(
    { id: "customer-1", role: "customer" },
    order,
    ["tabby"],
    125.5,
  ), { ok: true });
  assert.deepEqual(authorizeOrderPayment(
    { id: "customer-2", role: "customer" },
    order,
    ["tabby"],
    125.5,
  ), { ok: false, reason: "forbidden" });
  assert.deepEqual(authorizeOrderPayment(
    { id: "customer-1", role: "customer" },
    order,
    ["tabby"],
    1,
  ), { ok: false, reason: "amount_mismatch" });
  assert.deepEqual(authorizeOrderPayment(
    { id: "customer-1", role: "customer" },
    { ...order, status: "new" },
    ["tabby"],
    125.5,
  ), { ok: false, reason: "not_pending" });
});

test("server price totals extract VAT from discounted inclusive prices", () => {
  assert.deepEqual(calculateOrderAmounts({
    subtotal: 115,
    shippingCost: 30,
    couponDiscount: 15,
    loyaltyDiscount: 1,
  }), {
    subtotal: 115,
    shippingCost: 30,
    discountAmount: 16,
    vatAmount: 12.91,
    total: 129,
  });
});

test("coupon rules respect product/category targets and cashback caps", () => {
  const lines = [
    { productId: "p1", categoryId: "c1", price: 100, quantity: 1 },
    { productId: "p2", categoryId: "c2", price: 50, quantity: 1 },
  ];
  assert.deepEqual(calculateCouponAdjustment({
    type: "percentage",
    value: 10,
    targetCategoryIds: ["c2"],
  }, lines, 150), { discount: 5, cashback: 0 });

  assert.deepEqual(calculateCouponAdjustment({
    type: "cashback",
    value: 20,
    maxCashback: 8,
  }, lines, 150), { discount: 0, cashback: 8 });
});

test("an active sale price applies consistently to variants without raising cheaper variants", () => {
  const product = { price: "100", isOnSale: true, salePrice: "79" };
  assert.equal(getEffectiveProductPrice(product, { price: "100" }), 79);
  assert.equal(getEffectiveProductPrice(product, { price: "150" }), 79);
  assert.equal(getEffectiveProductPrice(product, { price: "70" }), 70);
  assert.equal(getEffectiveProductPrice({ ...product, isOnSale: false }, { price: "100" }), 100);
});
