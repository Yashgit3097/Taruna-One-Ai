import React from 'react';
import { Package, Plus, Trash2 } from 'lucide-react';
import { EmptyState } from '../../../components/feedback/EmptyState.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Card } from '../../../components/ui/Card.jsx';
import {
  calculateQuotationPreview,
  createEmptyLineItem,
  PRICING_MODEL_OPTIONS,
} from '../utils/quotationCalculations.js';
import { formatMoney } from '../utils/quotationFormatters.js';

export function QuotationItemEditor({
  items = [],
  currency = 'INR',
  pricingConfig = null,
  itemErrors = {},
  onChange,
  disabled = false,
}) {
  const preview = calculateQuotationPreview({ items });
  const defaultModel = pricingConfig?.defaultModel || 'PER_UNIT';
  const enabledSet = pricingConfig?.enabledModels?.length
    ? new Set(pricingConfig.enabledModels)
    : null;

  const handleAdd = () => {
    onChange([...items, createEmptyLineItem(defaultModel)]);
  };

  const handleRemove = (index) => {
    onChange(items.filter((_, idx) => idx !== index));
  };

  const handleFieldChange = (index, key, value) => {
    const next = items.map((item, idx) =>
      idx === index ? { ...item, [key]: value } : item
    );
    onChange(next);
  };

  return (
    <Card className="p-5 space-y-4">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
            Line Items ({items.length})
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Add products or services with quantities, unit prices, discounts, and taxes.
          </p>
        </div>

        {!disabled && (
          <Button type="button" size="sm" variant="secondary" onClick={handleAdd}>
            <Plus className="h-4 w-4" />
            Add Item
          </Button>
        )}
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No items added yet"
          description="No items added yet. Add your first product or service."
          action={
            !disabled && (
              <Button type="button" size="sm" onClick={handleAdd}>
                <Plus className="h-4 w-4" />
                Add Item
              </Button>
            )
          }
        />
      ) : (
        <div className="space-y-4">
          {items.map((item, idx) => {
            const calc = preview.items[idx] || { lineSubtotal: 0, lineTotal: 0, taxAmount: 0 };
            const rowErr = itemErrors[idx] || {};

            return (
              <div
                key={idx}
                className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Item #{idx + 1}
                  </span>
                  {!disabled && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label={`Remove item ${idx + 1}`}
                      onClick={() => handleRemove(idx)}
                      className="text-red-600 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-6">
                  <div className="sm:col-span-1">
                    <label className="block text-xs font-medium text-slate-700">Type</label>
                    <select
                      disabled={disabled}
                      value={item.itemType}
                      onChange={(e) => handleFieldChange(idx, 'itemType', e.target.value)}
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    >
                      <option value="PRODUCT">Product</option>
                      <option value="SERVICE">Service</option>
                    </select>
                  </div>

                  <div className="sm:col-span-3">
                    <label className="block text-xs font-medium text-slate-700">
                      Item name <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      disabled={disabled}
                      placeholder="e.g. Industrial Controller Unit"
                      value={item.name}
                      onChange={(e) => handleFieldChange(idx, 'name', e.target.value)}
                      className={`mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none ${
                        rowErr.name ? 'border-red-400' : 'border-slate-300 focus:border-slate-900'
                      }`}
                    />
                    {rowErr.name && <p className="mt-1 text-xs text-red-600">{rowErr.name}</p>}
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700">
                      SKU (optional)
                    </label>
                    <input
                      type="text"
                      disabled={disabled}
                      placeholder="SKU-001"
                      value={item.sku}
                      onChange={(e) => handleFieldChange(idx, 'sku', e.target.value)}
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Description (optional)
                  </label>
                  <input
                    type="text"
                    disabled={disabled}
                    placeholder="Specifications or scope of service..."
                    value={item.description}
                    onChange={(e) => handleFieldChange(idx, 'description', e.target.value)}
                    className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
                  <div className="col-span-2 sm:col-span-1">
                    <label className="block text-xs font-medium text-slate-700">
                      Pricing Model
                    </label>
                    <select
                      disabled={disabled}
                      value={item.pricingModel || 'PER_UNIT'}
                      onChange={(e) => handleFieldChange(idx, 'pricingModel', e.target.value)}
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    >
                      {PRICING_MODEL_OPTIONS.filter(
                        (opt) =>
                          !enabledSet ||
                          enabledSet.has(opt.value) ||
                          opt.value === (item.pricingModel || 'PER_UNIT')
                      ).map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {(() => {
                    const model = item.pricingModel || 'PER_UNIT';
                    const isFixed = model === 'FIXED' || model === 'PER_MILESTONE';
                    const isTime = ['PER_HOUR', 'PER_DAY', 'PER_MONTH', 'PER_YEAR'].includes(model);
                    const isPercentage = model === 'PERCENTAGE';
                    const isUserYear = model === 'PER_USER_PER_YEAR';
                    const isUser = model === 'PER_USER';

                    const priceLabel = isFixed
                      ? model === 'PER_MILESTONE'
                        ? 'Milestone Amount'
                        : 'Fixed Amount'
                      : isPercentage
                        ? 'Rate (%)'
                        : isUserYear
                          ? 'Rate / User / Yr'
                          : isUser
                            ? 'Rate / User'
                            : isTime
                              ? `Rate / ${model.replace('PER_', '').toLowerCase()}`
                              : 'Unit Price';

                    return (
                      <>
                        {(model === 'PER_UNIT' || model === 'CUSTOM' || isUser || isUserYear) && (
                          <div>
                            <label className="block text-xs font-medium text-slate-700">
                              {isUser || isUserYear ? 'Users' : 'Qty'}{' '}
                              <span className="text-red-600">*</span>
                            </label>
                            <input
                              type="number"
                              min="0.001"
                              step="any"
                              disabled={disabled}
                              value={item.quantity}
                              onChange={(e) => handleFieldChange(idx, 'quantity', e.target.value)}
                              className={`mt-1 block w-full rounded-lg border bg-white px-2.5 py-2 text-sm text-slate-900 focus:outline-none ${
                                rowErr.quantity
                                  ? 'border-red-400'
                                  : 'border-slate-300 focus:border-slate-900'
                              }`}
                            />
                            {rowErr.quantity && (
                              <p className="mt-1 text-xs text-red-600">{rowErr.quantity}</p>
                            )}
                          </div>
                        )}

                        {(model === 'PER_UNIT' || model === 'CUSTOM') && (
                          <div>
                            <label className="block text-xs font-medium text-slate-700">Unit</label>
                            <input
                              type="text"
                              disabled={disabled}
                              placeholder="pcs / hr"
                              value={item.unit}
                              onChange={(e) => handleFieldChange(idx, 'unit', e.target.value)}
                              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                            />
                          </div>
                        )}

                        {(isTime || isUserYear) && (
                          <div>
                            <label className="block text-xs font-medium text-slate-700">
                              {isUserYear
                                ? 'Years'
                                : `Duration (${model.replace('PER_', '').toLowerCase()}s)`}
                            </label>
                            <input
                              type="number"
                              min="0.001"
                              step="any"
                              disabled={disabled}
                              value={item.durationValue ?? '1'}
                              onChange={(e) =>
                                handleFieldChange(idx, 'durationValue', e.target.value)
                              }
                              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                            />
                          </div>
                        )}

                        {isPercentage && (
                          <div>
                            <label className="block text-xs font-medium text-slate-700">
                              Base Amount
                            </label>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              disabled={disabled}
                              value={item.percentageBase ?? '0'}
                              onChange={(e) =>
                                handleFieldChange(idx, 'percentageBase', e.target.value)
                              }
                              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                            />
                          </div>
                        )}

                        <div>
                          <label className="block text-xs font-medium text-slate-700">
                            {priceLabel} <span className="text-red-600">*</span>
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            disabled={disabled}
                            value={item.unitPrice}
                            onChange={(e) => handleFieldChange(idx, 'unitPrice', e.target.value)}
                            className={`mt-1 block w-full rounded-lg border bg-white px-2.5 py-2 text-sm text-slate-900 focus:outline-none ${
                              rowErr.unitPrice
                                ? 'border-red-400'
                                : 'border-slate-300 focus:border-slate-900'
                            }`}
                          />
                          {rowErr.unitPrice && (
                            <p className="mt-1 text-xs text-red-600">{rowErr.unitPrice}</p>
                          )}
                        </div>
                      </>
                    );
                  })()}

                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Discount Type
                    </label>
                    <select
                      disabled={disabled}
                      value={item.discountType}
                      onChange={(e) => handleFieldChange(idx, 'discountType', e.target.value)}
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    >
                      <option value="NONE">None</option>
                      <option value="PERCENTAGE">% Percent</option>
                      <option value="FIXED">Fixed</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Discount Val
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      disabled={disabled || item.discountType === 'NONE'}
                      value={item.discountType === 'NONE' ? '0' : item.discountValue}
                      onChange={(e) => handleFieldChange(idx, 'discountValue', e.target.value)}
                      className={`mt-1 block w-full rounded-lg border bg-white px-2.5 py-2 text-sm text-slate-900 focus:outline-none disabled:bg-slate-100 ${
                        rowErr.discountValue
                          ? 'border-red-400'
                          : 'border-slate-300 focus:border-slate-900'
                      }`}
                    />
                    {rowErr.discountValue && (
                      <p className="mt-1 text-xs text-red-600">{rowErr.discountValue}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700">Tax %</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      disabled={disabled}
                      value={item.taxRate}
                      onChange={(e) => handleFieldChange(idx, 'taxRate', e.target.value)}
                      className={`mt-1 block w-full rounded-lg border bg-white px-2.5 py-2 text-sm text-slate-900 focus:outline-none ${
                        rowErr.taxRate
                          ? 'border-red-400'
                          : 'border-slate-300 focus:border-slate-900'
                      }`}
                    />
                    {rowErr.taxRate && (
                      <p className="mt-1 text-xs text-red-600">{rowErr.taxRate}</p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-4 border-t border-slate-200/80 pt-2 text-xs text-slate-600">
                  <span>Subtotal: {formatMoney(calc.lineSubtotal, currency)}</span>
                  <span>Tax: {formatMoney(calc.taxAmount, currency)}</span>
                  <span className="font-semibold text-slate-900">
                    Line Total: {formatMoney(calc.lineTotal, currency)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
