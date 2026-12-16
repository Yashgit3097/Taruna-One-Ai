import { BadRequestError } from '../../../common/errors/AppError.js';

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
export const quotationCalculationService = {
  calculate({ items = [], discountType = 'NONE', discountValue = 0 }) {
    let subtotalCents = 0;
    let totalItemDiscountCents = 0;
    let rawItemTaxCents = 0;

    const calculatedItems = items.map((item, idx) => {
      const qtyMilli = toMilliUnits(item.quantity);
      const unitPriceCents = toCents(item.unitPrice);
      const lineSubtotalCents = Math.round((qtyMilli * unitPriceCents) / 1000);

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
        quantity: formatQty(qtyMilli),
        unit: (item.unit || 'unit').trim(),
        unitPrice: formatCents(unitPriceCents),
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
