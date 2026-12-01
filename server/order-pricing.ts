export interface PriceLine {
  productId: string;
  categoryId?: string;
  categoryIds?: string[];
  price: number;
  quantity: number;
}

export interface CouponRule {
  type: "percentage" | "fixed" | "cashback";
  value: number;
  maxCashback?: number;
  minOrderAmount?: number;
  targetProductIds?: string[];
  targetCategoryIds?: string[];
}

export interface OrderAmountInput {
  subtotal: number;
  shippingCost: number;
  couponDiscount?: number;
  bundleDiscount?: number;
  loyaltyDiscount?: number;
  phoneDiscount?: number;
  manualDiscount?: number;
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateCouponAdjustment(
  coupon: CouponRule,
  lines: PriceLine[],
  subtotal: number,
): { discount: number; cashback: number } {
  if (!Number.isFinite(coupon.value) || coupon.value < 0) {
    throw new Error("invalid_coupon_value");
  }
  if (coupon.minOrderAmount && subtotal < coupon.minOrderAmount) {
    throw new Error("coupon_minimum_not_met");
  }

  const productTargets = new Set(coupon.targetProductIds || []);
  const categoryTargets = new Set(coupon.targetCategoryIds || []);
  const hasTargets = productTargets.size > 0 || categoryTargets.size > 0;
  const eligibleSubtotal = roundMoney(lines.reduce((sum, line) => {
    const categoryIds = new Set([line.categoryId, ...(line.categoryIds || [])].filter(Boolean) as string[]);
    const eligible = !hasTargets ||
      productTargets.has(line.productId) ||
      [...categoryTargets].some((id) => categoryIds.has(id));
    return sum + (eligible ? line.price * line.quantity : 0);
  }, 0));

  if (eligibleSubtotal <= 0) throw new Error("coupon_not_applicable");

  if (coupon.type === "cashback") {
    const rawCashback = roundMoney(eligibleSubtotal * coupon.value / 100);
    return {
      discount: 0,
      cashback: roundMoney(
        coupon.maxCashback && coupon.maxCashback > 0
          ? Math.min(rawCashback, coupon.maxCashback)
          : rawCashback,
      ),
    };
  }

  const discount = coupon.type === "percentage"
    ? eligibleSubtotal * coupon.value / 100
    : coupon.value;
  return { discount: roundMoney(Math.min(eligibleSubtotal, discount)), cashback: 0 };
}

/** Product prices include 15% VAT; shipping remains a separately quoted charge. */
export function calculateOrderAmounts(input: OrderAmountInput) {
  const values = [
    input.subtotal,
    input.shippingCost,
    input.couponDiscount || 0,
    input.bundleDiscount || 0,
    input.loyaltyDiscount || 0,
    input.phoneDiscount || 0,
    input.manualDiscount || 0,
  ];
  if (values.some((value) => !Number.isFinite(value) || value < 0)) {
    throw new Error("invalid_order_amount");
  }

  const requestedDiscount = values.slice(2).reduce((sum, value) => sum + value, 0);
  const discountAmount = roundMoney(Math.min(input.subtotal, requestedDiscount));
  const discountedSubtotal = roundMoney(Math.max(0, input.subtotal - discountAmount));
  const vatAmount = roundMoney(discountedSubtotal * 15 / 115);
  const total = roundMoney(discountedSubtotal + input.shippingCost);

  return {
    subtotal: roundMoney(input.subtotal),
    shippingCost: roundMoney(input.shippingCost),
    discountAmount,
    vatAmount,
    total,
  };
}
