import { BadRequestError } from '../../../common/errors/AppError.js';
import { PRICING_MODELS } from '../../crmConfig/constants/industryProfiles.js';

function toCents(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num) || num < 0) {
    throw new BadRequestError('Monetary values must be non-negative finite numbers', undefined, 'INVALID_MONETARY_VALUE');
  }
  return Math.round(num * 100);
}

function toMilliUnits(qty) {
  const num = Number(qty);
  if (!Number.isFinite(num) || num <= 0) {
    throw new BadRequestError('Item quantity must be greater than zero', undefined, 'INVALID_QUANTITY');
  }
  return Math.round(num * 1000);
}

function toBasisPoints(pct) {
  const num = Number(pct);
  if (!Number.isFinite(num) || num < 0 || num > 100) {
    throw new BadRequestError('Percentage values must be between 0 and 100', undefined, 'INVALID_PERCENTAGE');
  }
  return Math.round(num * 100);
}

function formatCents(cents) {
  return (cents / 100).toFixed(2);
}

function formatQty(milli) {
  return (milli / 1000).toFixed(3);
}

/**
 * Decimal-safe financial calculation service using integer minor units (cents/paise).
 *
 * Calculation order:
 * 1. Line subtotal = round(quantity * unitPrice)
 * 2. Line discount = NONE (0) | PERCENTAGE (lineSubtotal * pct / 100) | FIXED (<= lineSubtotal)
 * 3. Line taxable = lineSubtotal - lineDiscount
 * 4. Line tax = round(lineTaxable * taxRate / 100)
 * 5. Line total = lineTaxable + line tax
 * 6. Quotation subtotal = sum(lineSubtotal)
 * 7. Net after item discounts = subtotal - sum(lineDiscount)
 * 8. Quotation discount = NONE (0) | PERCENTAGE (net * pct / 100) | FIXED (<= net)
 * 9. Total discount = sum(lineDiscount) + quotationDiscount
 * 10. Taxable amount = netAfterItemDiscounts - quotationDiscount
 * 11. Total tax = sum(lineTax) pro-rated if quotation-level discount > 0
 * 12. Grand total = max(0, taxableAmount + totalTax)
 */
function computeLinePricing(item) {
  const pricingModel = PRICING_MODELS.includes(item.pricingModel) ? item.pricingModel : 'PER_UNIT';
  const unitPriceCents = toCents(item.unitPrice);

  if (pricingModel === 'FIXED' || pricingModel === 'PER_MILESTONE') {
    return {
      pricingModel,
      quantity: '1.000',
      durationValue: null,
      billingPeriod: item.billingPeriod || null,
      percentageBase: null,
      unitPrice: formatCents(unitPriceCents),
      lineSubtotalCents: unitPriceCents,
    };
  }

  if (pricingModel === 'PERCENTAGE') {
    const baseCents = toCents(item.percentageBase ?? 0);
    const rateBps = toBasisPoints(item.unitPrice ?? 0);
    const lineSubtotalCents = Math.round((baseCents * rateBps) / 10000);
    return {
      pricingModel,
      quantity: '1.000',
      durationValue: null,
      billingPeriod: item.billingPeriod || null,
      percentageBase: formatCents(baseCents),
      unitPrice: formatCents(unitPriceCents),
      lineSubtotalCents,
    };
  }

  if (pricingModel === 'PER_USER_PER_YEAR') {
    const usersMilli = toMilliUnits(item.quantity ?? 1);
    const yearsMilli = toMilliUnits(
      item.durationValue !== undefined && item.durationValue !== null && item.durationValue !== ''
        ? item.durationValue
        : 1
    );
    const lineSubtotalCents = Math.round((usersMilli * yearsMilli * unitPriceCents) / 1_000_000);
    return {
      pricingModel,
      quantity: formatQty(usersMilli),
      durationValue: formatQty(yearsMilli),
      billingPeriod: item.billingPeriod || 'year',
      percentageBase: null,
      unitPrice: formatCents(unitPriceCents),
      lineSubtotalCents,
    };
  }

  if (
    pricingModel === 'PER_HOUR' ||
    pricingModel === 'PER_DAY' ||
    pricingModel === 'PER_MONTH' ||
    pricingModel === 'PER_YEAR'
  ) {
    const rawUsage =
      item.durationValue !== undefined && item.durationValue !== null && item.durationValue !== ''
        ? item.durationValue
        : item.quantity ?? 1;
    const usageMilli = toMilliUnits(rawUsage);
    const defaultPeriodMap = {
      PER_HOUR: 'hour',
      PER_DAY: 'day',
      PER_MONTH: 'month',
      PER_YEAR: 'year',
    };
    return {
      pricingModel,
      quantity: formatQty(usageMilli),
      durationValue: formatQty(usageMilli),
      billingPeriod: item.billingPeriod || defaultPeriodMap[pricingModel],
      percentageBase: null,
      unitPrice: formatCents(unitPriceCents),
      lineSubtotalCents: Math.round((usageMilli * unitPriceCents) / 1000),
    };
  }

  // PER_UNIT, PER_USER, CUSTOM
  const qtyMilli = toMilliUnits(item.quantity ?? 1);
  return {
    pricingModel,
    quantity: formatQty(qtyMilli),
    durationValue: null,
    billingPeriod: item.billingPeriod || null,
    percentageBase: null,
    unitPrice: formatCents(unitPriceCents),
    lineSubtotalCents: Math.round((qtyMilli * unitPriceCents) / 1000),
  };
}

export const quotationCalculationService = {
  calculate({ items = [], discountType = 'NONE', discountValue = 0 }) {
    let subtotalCents = 0;
    let totalItemDiscountCents = 0;
    let rawItemTaxCents = 0;

    const calculatedItems = items.map((item, idx) => {
      const pricing = computeLinePricing(item);
      const lineSubtotalCents = pricing.lineSubtotalCents;

      const itemDiscountType = item.discountType || 'NONE';
      let itemDiscountValueNum = Number(item.discountValue ?? 0);
      let itemDiscountCents = 0;

      if (itemDiscountType === 'PERCENTAGE') {
        const bps = toBasisPoints(itemDiscountValueNum);
        itemDiscountCents = Math.round((lineSubtotalCents * bps) / 10000);
      } else if (itemDiscountType === 'FIXED') {
        itemDiscountCents = toCents(itemDiscountValueNum);
        if (itemDiscountCents > lineSubtotalCents) {
          throw new BadRequestError(
            `Item "${item.name}" fixed discount cannot exceed line subtotal`,
            undefined,
            'INVALID_DISCOUNT'
          );
        }
      } else {
        itemDiscountValueNum = 0;
      }

      const lineTaxableCents = lineSubtotalCents - itemDiscountCents;
      const taxRateBps = toBasisPoints(item.taxRate ?? 0);
      const lineTaxCents = Math.round((lineTaxableCents * taxRateBps) / 10000);
      const lineTotalCents = lineTaxableCents + lineTaxCents;

      subtotalCents += lineSubtotalCents;
      totalItemDiscountCents += itemDiscountCents;
      rawItemTaxCents += lineTaxCents;

      return {
        itemType: item.itemType || 'PRODUCT',
        name: item.name.trim(),
        description: item.description ? item.description.trim() : null,
        sku: item.sku ? item.sku.trim() : null,
        pricingModel: pricing.pricingModel,
        billingPeriod: pricing.billingPeriod,
        durationValue: pricing.durationValue,
        percentageBase: pricing.percentageBase,
        pricingMetadata: item.pricingMetadata || {},
        quantity: pricing.quantity,
        unit: (item.unit || 'unit').trim(),
        unitPrice: pricing.unitPrice,
        discountType: itemDiscountType,
        discountValue: formatCents(
          itemDiscountType === 'PERCENTAGE'
            ? Math.round(itemDiscountValueNum * 100)
            : itemDiscountCents
        ),
        discountAmount: formatCents(itemDiscountCents),
        taxRate: (taxRateBps / 100).toFixed(2),
        taxAmount: formatCents(lineTaxCents),
        lineSubtotal: formatCents(lineSubtotalCents),
        lineTotal: formatCents(lineTotalCents),
        sortOrder: item.sortOrder ?? idx,
      };
    });

    const netAfterItemDiscountsCents = subtotalCents - totalItemDiscountCents;
    let quoteDiscountCents = 0;
    let quoteDiscountValueCents = 0;

    if (discountType === 'PERCENTAGE') {
      const bps = toBasisPoints(discountValue ?? 0);
      quoteDiscountValueCents = bps;
      quoteDiscountCents = Math.round((netAfterItemDiscountsCents * bps) / 10000);
    } else if (discountType === 'FIXED') {
      quoteDiscountCents = toCents(discountValue ?? 0);
      quoteDiscountValueCents = quoteDiscountCents;
      if (quoteDiscountCents > netAfterItemDiscountsCents) {
        throw new BadRequestError(
          'Quotation discount cannot exceed net subtotal',
          undefined,
          'INVALID_DISCOUNT'
        );
      }
    }

    const totalDiscountCents = totalItemDiscountCents + quoteDiscountCents;
    const taxableAmountCents = netAfterItemDiscountsCents - quoteDiscountCents;

    let totalTaxCents = rawItemTaxCents;
    if (quoteDiscountCents > 0 && netAfterItemDiscountsCents > 0) {
      totalTaxCents = Math.round(
        (rawItemTaxCents * taxableAmountCents) / netAfterItemDiscountsCents
      );
    }

    const grandTotalCents = Math.max(0, taxableAmountCents + totalTaxCents);

    return {
      items: calculatedItems,
      totals: {
        subtotal: formatCents(subtotalCents),
        discountType,
        discountValue: formatCents(quoteDiscountValueCents),
        discountAmount: formatCents(totalDiscountCents),
        taxableAmount: formatCents(taxableAmountCents),
        taxAmount: formatCents(totalTaxCents),
        grandTotal: formatCents(grandTotalCents),
      },
    };
  },
};
