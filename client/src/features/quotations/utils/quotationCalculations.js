export function createEmptyLineItem() {
  return {
    itemType: 'PRODUCT',
    name: '',
    description: '',
    sku: '',
    quantity: '1',
    unit: 'unit',
    unitPrice: '0',
    discountType: 'NONE',
    discountValue: '0',
    taxRate: '18',
  };
}

/**
 * Mirrors server `quotationCalculationService.js` using integer minor units (cents/paise)
 * so live frontend previews match backend calculations without floating-point drift.
 */
export function calculateQuotationPreview({
  items = [],
  discountType = 'NONE',
  discountValue = 0,
}) {
  let subtotalCents = 0;
  let totalItemDiscountCents = 0;
  let rawItemTaxCents = 0;

  const calculatedItems = items.map((item) => {
    const qtyNum = Number(item.quantity);
    const qtyMilli = Number.isFinite(qtyNum) && qtyNum > 0 ? Math.round(qtyNum * 1000) : 0;

    const priceNum = Number(item.unitPrice);
    const unitPriceCents =
      Number.isFinite(priceNum) && priceNum >= 0 ? Math.round(priceNum * 100) : 0;

    const lineSubtotalCents = Math.round((qtyMilli * unitPriceCents) / 1000);

    const itemDiscType = item.discountType || 'NONE';
    const itemDiscVal = Number(item.discountValue ?? 0);
    let itemDiscountCents = 0;

    if (itemDiscType === 'PERCENTAGE' && Number.isFinite(itemDiscVal)) {
      const bps = Math.round(Math.min(100, Math.max(0, itemDiscVal)) * 100);
      itemDiscountCents = Math.round((lineSubtotalCents * bps) / 10000);
    } else if (itemDiscType === 'FIXED' && Number.isFinite(itemDiscVal)) {
      itemDiscountCents = Math.min(
        lineSubtotalCents,
        Math.round(Math.max(0, itemDiscVal) * 100)
      );
    }

    const lineTaxableCents = lineSubtotalCents - itemDiscountCents;
    const taxRateNum = Number(item.taxRate ?? 0);
    const taxRateBps =
      Number.isFinite(taxRateNum) && taxRateNum >= 0
        ? Math.round(Math.min(100, taxRateNum) * 100)
        : 0;
    const lineTaxCents = Math.round((lineTaxableCents * taxRateBps) / 10000);
    const lineTotalCents = lineTaxableCents + lineTaxCents;

    subtotalCents += lineSubtotalCents;
    totalItemDiscountCents += itemDiscountCents;
    rawItemTaxCents += lineTaxCents;

    return {
      lineSubtotal: lineSubtotalCents / 100,
      discountAmount: itemDiscountCents / 100,
      taxAmount: lineTaxCents / 100,
      lineTotal: lineTotalCents / 100,
    };
  });

  const netAfterItemDiscountsCents = subtotalCents - totalItemDiscountCents;
  const quoteDiscVal = Number(discountValue ?? 0);
  let quoteDiscountCents = 0;

  if (discountType === 'PERCENTAGE' && Number.isFinite(quoteDiscVal)) {
    const bps = Math.round(Math.min(100, Math.max(0, quoteDiscVal)) * 100);
    quoteDiscountCents = Math.round((netAfterItemDiscountsCents * bps) / 10000);
  } else if (discountType === 'FIXED' && Number.isFinite(quoteDiscVal)) {
    quoteDiscountCents = Math.min(
      netAfterItemDiscountsCents,
      Math.round(Math.max(0, quoteDiscVal) * 100)
    );
  }

  const totalDiscountCents = totalItemDiscountCents + quoteDiscountCents;
  const taxableAmountCents = netAfterItemDiscountsCents - quoteDiscountCents;

  let totalTaxCents = rawItemTaxCents;
  if (quoteDiscountCents > 0 && netAfterItemDiscountsCents > 0) {
    totalTaxCents = Math.round((rawItemTaxCents * taxableAmountCents) / netAfterItemDiscountsCents);
  }

  const grandTotalCents = Math.max(0, taxableAmountCents + totalTaxCents);

  return {
    items: calculatedItems,
    totals: {
      subtotal: subtotalCents / 100,
      itemDiscounts: totalItemDiscountCents / 100,
      quotationDiscount: quoteDiscountCents / 100,
      discountAmount: totalDiscountCents / 100,
      taxableAmount: taxableAmountCents / 100,
      taxAmount: totalTaxCents / 100,
      grandTotal: grandTotalCents / 100,
    },
  };
}
