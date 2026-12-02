export interface InvoiceOrderLine {
  title?: string;
  name?: string;
  color?: string;
  size?: string;
  price?: number | string;
  quantity?: number | string;
}

export interface InvoiceLineBreakdown {
  description: string;
  color?: string;
  size?: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  taxableAmount: number;
  taxRate: number;
  taxAmount: number;
  total: number;
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function finiteNonNegative(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
}

/** Product prices and discounts are VAT-inclusive; shipping is handled separately. */
export function buildInvoiceLineBreakdowns(
  items: InvoiceOrderLine[],
  orderSubtotal: number,
  orderDiscount: number,
  orderVat: number | string | null | undefined,
): InvoiceLineBreakdown[] {
  const subtotal = finiteNonNegative(orderSubtotal);
  const discount = Math.min(subtotal, finiteNonNegative(orderDiscount));
  const lines = Array.isArray(items) ? items : [];
  let allocatedDiscount = 0;
  const result = lines.map((item, index) => {
    const quantity = finiteNonNegative(item.quantity);
    const unitPrice = finiteNonNegative(item.price);
    const gross = roundMoney(unitPrice * quantity);
    const allocation = index === lines.length - 1
      ? roundMoney(Math.max(0, discount - allocatedDiscount))
      : subtotal > 0
        ? roundMoney(discount * gross / subtotal)
        : 0;
    allocatedDiscount = roundMoney(allocatedDiscount + allocation);
    const total = roundMoney(Math.max(0, gross - allocation));
    const taxAmount = roundMoney(total * 15 / 115);
    return {
      description: item.title || item.name || "",
      ...(item.color ? { color: item.color } : {}),
      ...(item.size ? { size: item.size } : {}),
      quantity,
      unitPrice,
      discount: allocation,
      taxableAmount: roundMoney(total - taxAmount),
      taxRate: 15,
      taxAmount,
      total,
    };
  });

  const lastProduct = [...result].reverse().find((line) => line.description !== "الشحن");
  const hasTargetTax = orderVat !== undefined && orderVat !== null && orderVat !== "";
  if (lastProduct && hasTargetTax) {
    const currentTax = roundMoney(result.reduce((sum, line) => sum + line.taxAmount, 0));
    const targetTax = finiteNonNegative(orderVat);
    const correctedTax = roundMoney(Math.max(0, lastProduct.taxAmount + targetTax - currentTax));
    lastProduct.taxAmount = Math.min(lastProduct.total, correctedTax);
    lastProduct.taxableAmount = roundMoney(lastProduct.total - lastProduct.taxAmount);
  }

  return result;
}
