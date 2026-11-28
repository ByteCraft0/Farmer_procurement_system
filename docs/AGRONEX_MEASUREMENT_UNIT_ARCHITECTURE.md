# AGRONEX — Measurement Unit Architecture & Financial Invariance Engine

**Document Version:** 1.0.0  
**Phase:** 7.2 Core Architectural Document  
**Target Systems:** Canonical Database Layer (`crop_listings.canonical_quantity_kg`), Conversion Library (`src/lib/units.ts`), Marketplace UI (`src/routes/marketplace.tsx`)  
**Status:** PRODUCTION READY

---

## 1. Executive Summary

Indian agricultural commerce uses distinct measurement standards depending on commodity volume and trading channel:

- Mandi transactions and official MSP (Minimum Support Price) rely on **Quintals** (1 Quintal = 100 Kilograms).
- Retail and direct consumer transactions rely on **Kilograms** (kg).
- Large enterprise buyers, food processing mills, and export houses operate in **Metric Tonnes** (1 Metric Ton = 1,000 Kilograms).

If unit conversion is handled naively by only recalculating quantity without simultaneously scaling the unit price inversely, total transaction valuation will be corrupted.

Phase 7.2 establishes a mathematically rigorous **Measurement Unit Architecture** that:

1. Normalizes all physical quantities into canonical storage in kilograms (`canonical_quantity_kg`).
2. Provides real-time dynamic unit switching in the user interface.
3. Guarantees strict financial invariance:

$$\text{Converted Quantity} \times \text{Converted Unit Price} \equiv \text{Original Total Valuation}$$

---

## 2. Unit Factors & Conversion Mathematics

Defined in [src/lib/units.ts](file:///C:/Users/a2301/.gemini/antigravity/worktrees/Farmer_procurement_system/hybrid_marketplace_gemini_ai/src/lib/units.ts):

### 2.1 Conversion Factors (Relative to 1 Kilogram)

| Unit Identifier                    | Normalization Key | Multiplier to KG ($F$) |
| ---------------------------------- | ----------------- | ---------------------- |
| `kg` / `kilogram`                  | `kg`              | $1.0$                  |
| `quintal`                          | `quintal`         | $100.0$                |
| `metric_ton` / `ton` / `tonne`     | `metric_ton`      | $1,000.0$              |
| `bag` (Standard Mandi Jute Bag)    | `bag`             | $50.0$                 |
| `crate` (Standard Fruit/Veg Crate) | `crate`           | $25.0$                 |

### 2.2 Mathematical Proof of Financial Invariance

Let an original listing have:

- Original Quantity: $Q_0$ in original unit $U_0$
- Original Unit Price: $P_0$ in currency per unit $U_0$
- Total Financial Valuation: $V = Q_0 \times P_0$

Let $F_0$ be the factor converting $U_0$ to kg, and $F_1$ be the factor converting target unit $U_1$ to kg.

1. **Calculate Canonical Quantity in kg:**
   $$Q_{\text{kg}} = Q_0 \times F_0$$

2. **Calculate Converted Quantity in Target Unit $U_1$:**
   $$Q_1 = \frac{Q_{\text{kg}}}{F_1} = Q_0 \times \frac{F_0}{F_1}$$

3. **Calculate Converted Unit Price in Target Unit $U_1$:**
   $$P_1 = P_0 \times \frac{F_1}{F_0}$$

4. **Verify Converted Total Valuation:**
   $$V_1 = Q_1 \times P_1 = \left( Q_0 \times \frac{F_0}{F_1} \right) \times \left( P_0 \times \frac{F_1}{F_0} \right) = Q_0 \times P_0 \times \left( \frac{F_0}{F_1} \times \frac{F_1}{F_0} \right) = Q_0 \times P_0 = V$$

$$\therefore V_1 \equiv V \quad \text{(Invariant)}$$

---

## 3. Implementation Code

In [src/lib/units.ts](file:///C:/Users/a2301/.gemini/antigravity/worktrees/Farmer_procurement_system/hybrid_marketplace_gemini_ai/src/lib/units.ts):

```typescript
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
    unit: targetUnit,
    isConverted: true,
    total,
  };
}
```

---

## 4. Practical Real-World Example

A farmer lists **50 Quintals** of Sharbati Wheat at **₹2,400 per Quintal**:

- Original Total: $50 \times 2,400 = \text{₹}1,20,000$

### Converted Display Values:

1. **Switched to Kilograms (`kg`):**
   - $Q_1 = 50 \times \frac{100}{1} = 5,000 \text{ kg}$
   - $P_1 = 2,400 \times \frac{1}{100} = \text{₹}24.00 \text{ per kg}$
   - Valuation: $5,000 \times 24.00 = \text{₹}1,20,000$

2. **Switched to Metric Tonnes (`metric_ton`):**
   - $Q_1 = 50 \times \frac{100}{1,000} = 5.0 \text{ tonnes}$
   - $P_1 = 2,400 \times \frac{1,000}{100} = \text{₹}24,000.00 \text{ per tonne}$
   - Valuation: $5.0 \times 24,000.00 = \text{₹}1,20,000$

In both scenarios, the total financial outlay remains strictly invariant to the cent.
