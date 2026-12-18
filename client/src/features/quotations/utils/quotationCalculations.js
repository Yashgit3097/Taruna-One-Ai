export const PRICING_MODEL_OPTIONS = [
  { value: 'FIXED', label: 'Fixed Fee' },
  { value: 'PER_UNIT', label: 'Per Unit / Piece' },
  { value: 'PER_HOUR', label: 'Per Hour' },
  { value: 'PER_DAY', label: 'Per Day' },
  { value: 'PER_MONTH', label: 'Per Month' },
  { value: 'PER_YEAR', label: 'Per Year' },
  { value: 'PER_USER', label: 'Per User / Seat' },
  { value: 'PER_USER_PER_YEAR', label: 'Per User / Year' },
  { value: 'PER_MILESTONE', label: 'Per Milestone' },
  { value: 'PERCENTAGE', label: 'Percentage (%)' },
  { value: 'CUSTOM', label: 'Custom Unit' },
];

export function createEmptyLineItem(defaultModel = 'PER_UNIT') {
  return {
    itemType: 'PRODUCT',
    name: '',
    description: '',
    sku: '',
    pricingModel: defaultModel || 'PER_UNIT',
    billingPeriod: '',
    durationValue: '1',
    percentageBase: '0',
    quantity: '1',
    unit: 'unit',
    unitPrice: '0',
    discountType: 'NONE',
    discountValue: '0',
    taxRate: '18',
  };
}

export function formatPricingBasis(item) {
  const model = item?.pricingModel || 'PER_UNIT';
  if (model === 'FIXED') return 'Fixed';
  if (model === 'PER_MILESTONE') return 'Milestone';
  if (model === 'PERCENTAGE') return `${Number(item?.unitPrice || 0)}%`;
  if (model === 'PER_USER') return `${Number(item?.quantity || 0)} users`;
  if (model === 'PER_USER_PER_YEAR') {
    return `${Number(item?.quantity || 0)} users × ${Number(item?.durationValue || 1)} yr`;
  }
  if (['PER_HOUR', 'PER_DAY', 'PER_MONTH', 'PER_YEAR'].includes(model)) {
    const pMap = { PER_HOUR: 'hr', PER_DAY: 'day', PER_MONTH: 'mo', PER_YEAR: 'yr' };
    const period = item?.billingPeriod || pMap[model];
    return `${Number(item?.durationValue || item?.quantity || 0)} ${period}`;
  }
  return `${Number(item?.quantity || 0)}${item?.unit ? ` ${item.unit}` : ''}`;
}

export function formatPricingRate(item, currency, formatMoney) {
  const model = item?.pricingModel || 'PER_UNIT';
  if (model === 'PERCENTAGE') {
    return `of ${formatMoney(item?.percentageBase || 0, currency)}`;
  }
  if (model === 'PER_USER_PER_YEAR') {
    return `${formatMoney(item?.unitPrice, currency)}/user/yr`;
  }
  if (model === 'PER_USER') {
    return `${formatMoney(item?.unitPrice, currency)}/user`;
  }
  if (['PER_HOUR', 'PER_DAY', 'PER_MONTH', 'PER_YEAR'].includes(model)) {
    const pMap = { PER_HOUR: 'hr', PER_DAY: 'day', PER_MONTH: 'mo', PER_YEAR: 'yr' };
    return `${formatMoney(item?.unitPrice, currency)}/${item?.billingPeriod || pMap[model]}`;
  }
  return formatMoney(item?.unitPrice, currency);
}

function computePreviewLineSubtotalCents(item) {
  const model = item?.pricingModel || 'PER_UNIT';
  const priceNum = Number(item?.unitPrice);
  const unitPriceCents =
    Number.isFinite(priceNum) && priceNum >= 0 ? Math.round(priceNum * 100) : 0;

  if (model === 'FIXED' || model === 'PER_MILESTONE') {
    return unitPriceCents;
  }
  if (model === 'PERCENTAGE') {
    const baseNum = Number(item?.percentageBase ?? 0);
    const baseCents = Number.isFinite(baseNum) && baseNum >= 0 ? Math.round(baseNum * 100) : 0;
    const rateBps =
      Number.isFinite(priceNum) && priceNum >= 0
        ? Math.round(Math.min(100, priceNum) * 100)
        : 0;
    return Math.round((baseCents * rateBps) / 10000);
  }
  if (model === 'PER_USER_PER_YEAR') {
    const usersNum = Number(item?.quantity ?? 1);
    const yearsNum = Number(item?.durationValue !== undefined && item?.durationValue !== '' ? item.durationValue : 1);
    const usersMilli = Number.isFinite(usersNum) && usersNum > 0 ? Math.round(usersNum * 1000) : 0;
    const yearsMilli = Number.isFinite(yearsNum) && yearsNum > 0 ? Math.round(yearsNum * 1000) : 0;
    return Math.round((usersMilli * yearsMilli * unitPriceCents) / 1_000_000);
  }
  if (['PER_HOUR', 'PER_DAY', 'PER_MONTH', 'PER_YEAR'].includes(model)) {
    const usageNum = Number(
      item?.durationValue !== undefined && item?.durationValue !== null && item?.durationValue !== ''
        ? item.durationValue
        : item?.quantity ?? 1
    );
    const usageMilli = Number.isFinite(usageNum) && usageNum > 0 ? Math.round(usageNum * 1000) : 0;
    return Math.round((usageMilli * unitPriceCents) / 1000);
  }
  const qtyNum = Number(item?.quantity ?? 1);
  const qtyMilli = Number.isFinite(qtyNum) && qtyNum > 0 ? Math.round(qtyNum * 1000) : 0;
  return Math.round((qtyMilli * unitPriceCents) / 1000);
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
    const lineSubtotalCents = computePreviewLineSubtotalCents(item);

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
