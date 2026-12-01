export interface OrderActor {
  id?: string;
  _id?: string;
  role?: string;
  permissions?: string[];
}

export interface RequestedOrderIdentity {
  type?: "online" | "pos";
  userId?: string;
}

export type OrderIdentityResult =
  | { ok: true; type: "online" | "pos"; userId: string; cashierId?: string }
  | { ok: false; reason: "missing_actor" | "pos_forbidden" };

export function resolveOrderIdentity(
  actor: OrderActor | null | undefined,
  requested: RequestedOrderIdentity,
): OrderIdentityResult {
  const actorId = String(actor?.id || actor?._id || "");
  if (!actorId) return { ok: false, reason: "missing_actor" };

  const canUsePos = actor?.role === "admin" || actor?.permissions?.includes("pos.access") === true;
  if (requested.type === "pos" && !canUsePos) {
    return { ok: false, reason: "pos_forbidden" };
  }

  if (requested.type === "pos") {
    return {
      ok: true,
      type: "pos",
      userId: String(requested.userId || actorId),
      cashierId: actorId,
    };
  }

  // Online orders always belong to the signed-in account, never the submitted userId.
  return { ok: true, type: "online", userId: actorId };
}

export type OrderPaymentMethod =
  | "cod" | "bank_transfer" | "apple_pay" | "card" | "cash" | "wallet"
  | "tap" | "stc_pay" | "tamara" | "tabby";

export type OrderSettlement =
  | { ok: true; status: "new" | "pending_payment" | "completed"; paymentStatus: "pending" | "paid" }
  | { ok: false; reason: "unsupported_pos_payment" };

export function resolveOrderSettlement(
  type: "online" | "pos",
  paymentMethod: OrderPaymentMethod,
): OrderSettlement {
  if (type === "pos") {
    if (paymentMethod !== "cash" && paymentMethod !== "card" && paymentMethod !== "wallet") {
      return { ok: false, reason: "unsupported_pos_payment" };
    }
    return { ok: true, status: "completed", paymentStatus: "paid" };
  }

  if (paymentMethod === "wallet") {
    return { ok: true, status: "new", paymentStatus: "paid" };
  }

  if (["tap", "apple_pay", "card", "stc_pay", "tabby", "tamara"].includes(paymentMethod)) {
    return { ok: true, status: "pending_payment", paymentStatus: "pending" };
  }

  return { ok: true, status: "new", paymentStatus: "pending" };
}

export interface PaymentActor {
  id?: string;
  _id?: string;
  role?: string;
}

export interface PaymentOrder {
  userId: string;
  paymentMethod?: string;
  status?: string;
  paymentStatus?: string;
  total?: string | number;
}

export type PaymentAuthorization =
  | { ok: true }
  | { ok: false; reason: "missing_actor" | "missing_order" | "forbidden" | "wrong_method" | "not_pending" | "amount_mismatch" };

const paymentStaffRoles = new Set([
  "admin",
  "assistant_manager",
  "cashier",
  "support",
  "tech_support",
  "branch_manager",
  "branch_assistant",
]);

export function authorizeOrderPayment(
  actor: PaymentActor | null | undefined,
  order: PaymentOrder | null | undefined,
  allowedMethods: string[],
  requestedAmount: number,
): PaymentAuthorization {
  const actorId = String(actor?.id || actor?._id || "");
  if (!actorId) return { ok: false, reason: "missing_actor" };
  if (!order) return { ok: false, reason: "missing_order" };

  const ownsOrder = String(order.userId) === actorId;
  if (!ownsOrder && !paymentStaffRoles.has(String(actor?.role || ""))) {
    return { ok: false, reason: "forbidden" };
  }
  if (!allowedMethods.includes(String(order.paymentMethod || ""))) {
    return { ok: false, reason: "wrong_method" };
  }
  if (order.status !== "pending_payment" || order.paymentStatus !== "pending") {
    return { ok: false, reason: "not_pending" };
  }

  const expectedAmount = Number(order.total);
  if (
    !Number.isFinite(expectedAmount) ||
    expectedAmount <= 0 ||
    !Number.isFinite(requestedAmount) ||
    requestedAmount <= 0 ||
    Math.abs(expectedAmount - requestedAmount) > 0.01
  ) {
    return { ok: false, reason: "amount_mismatch" };
  }

  return { ok: true };
}
