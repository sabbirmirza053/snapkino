/** A size's discount price applies only when it is set and lower than the regular price. */
export function sizePrice(price: number | string, variant?: { sale_price?: number | string | null } | null) {
  const regular = Number(price)
  const sale = variant?.sale_price == null ? NaN : Number(variant.sale_price)
  return sale >= 0 && sale < regular ? sale : regular
}
