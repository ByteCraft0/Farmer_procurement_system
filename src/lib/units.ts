export const UNIT_FACTORS: Record<string, number> = {
  kg: 1,
  kilogram: 1,
  quintal: 100,
  metric_ton: 1000,
  ton: 1000,
  tonne: 1000,
  bag: 50,
  crate: 25,
};

export function convertUnits(qty: number, price: number, originalUnit: string, targetUnit: string) {
  const normOriginal = (originalUnit || "quintal").toLowerCase();
  const normTarget = (targetUnit || "original").toLowerCase();

  if (targetUnit === "original" || normOriginal === normTarget) {
    return {
      qty,
      price,
      unit: originalUnit,
      isConverted: false,
      total: Math.round(qty * price * 100) / 100,
    };
  }

  const factorFrom = UNIT_FACTORS[normOriginal] || 100;
  const factorTo = UNIT_FACTORS[normTarget] || 100;

  const totalKg = qty * factorFrom;
  const convertedQty = totalKg / factorTo;
  const convertedPrice = (price / factorFrom) * factorTo;
  const total = Math.round(convertedQty * convertedPrice * 100) / 100;

  return {
    qty: Math.round(convertedQty * 1000) / 1000,
    price: Math.round(convertedPrice * 100) / 100,
    unit: targetUnit === "metric_ton" ? "tonne" : targetUnit,
    isConverted: true,
    total,
  };
}
