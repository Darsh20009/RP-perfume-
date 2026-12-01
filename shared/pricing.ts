export interface ProductPriceSource {
  price?: string | number | null;
  salePrice?: string | number | null;
  isOnSale?: boolean | null;
}

export interface VariantPriceSource {
  price?: string | number | null;
}

export function getBaseProductPrice(
  product?: ProductPriceSource | null,
  variant?: VariantPriceSource | null,
): number {
  const variantPrice = Number(variant?.price);
  if (Number.isFinite(variantPrice) && variantPrice > 0) return variantPrice;

  const productPrice = Number(product?.price);
  return Number.isFinite(productPrice) && productPrice >= 0 ? productPrice : 0;
}

export function getEffectiveProductPrice(
  product?: ProductPriceSource | null,
  variant?: VariantPriceSource | null,
): number {
  const basePrice = getBaseProductPrice(product, variant);
  const salePrice = Number(product?.salePrice);
  if (
    product?.isOnSale &&
    Number.isFinite(salePrice) &&
    salePrice > 0 &&
    salePrice < basePrice
  ) {
    return salePrice;
  }
  return basePrice;
}
