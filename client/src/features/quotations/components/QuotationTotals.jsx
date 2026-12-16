import React from 'react';
import { Button } from '../../../components/ui/Button.jsx';
import { Card } from '../../../components/ui/Card.jsx';
import { formatMoney } from '../utils/quotationFormatters.js';

export function QuotationTotals({
  currency = 'INR',
  totals,
  discountType,
  discountValue,
  onDiscountTypeChange,
  onDiscountValueChange,
  editableDiscount = false,
  discountError,
  onSaveDraft,
  saving = false,
  saveLabel = 'Save Draft',
}) {
  return (
    <Card className="p-5 space-y-4">
      <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
        Financial Summary
      </h2>

      {editableDiscount && (
        <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
          <p className="text-xs font-medium text-slate-700">Quotation-level Discount</p>
          <div className="grid grid-cols-2 gap-2">
            <select
              aria-label="Quotation discount type"
              value={discountType}
              onChange={(e) => onDiscountTypeChange(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
            >
              <option value="NONE">None</option>
              <option value="PERCENTAGE">Percentage (%)</option>
              <option value="FIXED">Fixed ({currency})</option>
            </select>
            <input
              type="number"
              min="0"
              step="0.01"
              aria-label="Quotation discount value"
              disabled={discountType === 'NONE'}
              value={discountType === 'NONE' ? '0' : discountValue}
              onChange={(e) => onDiscountValueChange(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
            />
          </div>
          {discountError && <p className="text-xs text-red-600">{discountError}</p>}
        </div>
      )}

      <dl className="space-y-2.5 text-sm">
        <div className="flex justify-between text-slate-600">
          <dt>Subtotal</dt>
          <dd className="font-medium text-slate-900">{formatMoney(totals.subtotal, currency)}</dd>
        </div>

        {totals.itemDiscounts > 0 && (
          <div className="flex justify-between text-slate-600">
            <dt>Item Discounts</dt>
            <dd className="text-slate-700">-{formatMoney(totals.itemDiscounts, currency)}</dd>
          </div>
        )}

        {totals.quotationDiscount > 0 && (
          <div className="flex justify-between text-slate-600">
            <dt>Quotation Discount</dt>
            <dd className="text-slate-700">-{formatMoney(totals.quotationDiscount, currency)}</dd>
          </div>
        )}

        {totals.discountAmount > 0 && (
          <div className="flex justify-between text-slate-600">
            <dt>Total Discount</dt>
            <dd className="font-medium text-slate-900">
              -{formatMoney(totals.discountAmount, currency)}
            </dd>
          </div>
        )}

        <div className="flex justify-between text-slate-600">
          <dt>Taxable Amount</dt>
          <dd className="font-medium text-slate-900">
            {formatMoney(totals.taxableAmount, currency)}
          </dd>
        </div>

        <div className="flex justify-between text-slate-600">
          <dt>Tax</dt>
          <dd className="font-medium text-slate-900">{formatMoney(totals.taxAmount, currency)}</dd>
        </div>

        <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-semibold text-slate-900">
          <dt>Grand Total</dt>
          <dd>{formatMoney(totals.grandTotal, currency)}</dd>
        </div>
      </dl>

      {onSaveDraft && (
        <Button type="button" className="w-full" loading={saving} onClick={onSaveDraft}>
          {saveLabel}
        </Button>
      )}

      <p className="text-[11px] text-slate-400">
        All totals are recalculated and verified by the server on save.
      </p>
    </Card>
  );
}
