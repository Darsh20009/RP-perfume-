import assert from "node:assert/strict";
import test from "node:test";
import { initiateSTPay, verifySTCPay } from "./payment-simulator";

test("STC simulation sessions are bound to the account that started them", async () => {
  const started = await initiateSTPay({
    orderId: "audit-order",
    amount: 10,
    phone: "0501234567",
    userId: "customer-1",
  });
  assert.equal(started.success, true);
  assert.ok(started.sessionToken);

  const wrongUser = await verifySTCPay({
    sessionToken: started.sessionToken!,
    otp: "1234",
    userId: "customer-2",
  });
  assert.equal(wrongUser.success, false);

  const rightUser = await verifySTCPay({
    sessionToken: started.sessionToken!,
    otp: "1234",
    userId: "customer-1",
  });
  assert.equal(rightUser.success, true);
  assert.equal(rightUser.orderId, "audit-order");
  assert.equal(rightUser.amount, 10);
});
