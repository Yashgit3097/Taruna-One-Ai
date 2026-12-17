import React from 'react';
import { Input } from '../../../components/ui/Input.jsx';
import { Select } from '../../../components/ui/Select.jsx';

export function DynamicFieldValue({ field, value, currency = 'INR' }) {
  if (value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0)) {
    return <span className="text-slate-400">—</span>;
  }

  if (field.fieldType === 'BOOLEAN' || field.fieldType === 'CHECKBOX') {
    return <span>{value ? 'Yes' : 'No'}</span>;
  }

  if (Array.isArray(value)) {
    return <span>{value.join(', ')}</span>;
  }

  if (field.fieldType === 'CURRENCY') {
    const num = Number(value);
    if (Number.isFinite(num)) {
      let formatted = `${currency} ${num}`;
      try {
        formatted = new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
          style: 'currency',
          currency,
        }).format(num);
      } catch {
        formatted = `${currency} ${num}`;
      }
      return <span>{formatted}</span>;
    }
  }

  if (field.fieldType === 'URL') {
    return (
      <a
        href={String(value)}
        target="_blank"
        rel="noopener noreferrer"
        className="underline text-slate-900 hover:text-slate-600"
      >
        {String(value)}
      </a>
    );
  }

  return <span>{String(value)}</span>;
}

export function DynamicFieldForm({ fields = [], values = {}, onChange, errors = {}, disabled = false }) {
  const activeFields = fields.filter((f) => f.isActive !== false && f.visibleInForm !== false);
  if (activeFields.length === 0) return null;

  const setVal = (key, val) => {
    onChange({ ...values, [key]: val });
  };

  return (
    <div className="border-t border-slate-200 pt-4 space-y-4">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
        Custom Business Fields
      </h3>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {activeFields.map((field) => {
          const val = values?.[field.fieldKey];
          const err = errors?.[field.fieldKey];

          if (field.fieldType === 'TEXTAREA') {
            return (
              <div key={field.fieldKey} className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {field.label} {field.required ? '*' : ''}
                </label>
                <textarea
                  rows={2}
                  disabled={disabled}
                  required={field.required}
                  value={val ?? ''}
                  onChange={(e) => setVal(field.fieldKey, e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
                {err && <p className="mt-1 text-xs text-rose-600">{err}</p>}
              </div>
            );
          }

          if (field.fieldType === 'BOOLEAN' || field.fieldType === 'CHECKBOX') {
            return (
              <div key={field.fieldKey} className="flex items-center pt-5">
                <label className="inline-flex items-center gap-2 text-sm text-slate-800">
                  <input
                    type="checkbox"
                    disabled={disabled}
                    checked={Boolean(val)}
                    onChange={(e) => setVal(field.fieldKey, e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  {field.label}
                </label>
              </div>
            );
          }

          if (field.fieldType === 'SELECT' || field.fieldType === 'RADIO') {
            return (
              <Select
                key={field.fieldKey}
                label={`${field.label}${field.required ? ' *' : ''}`}
                disabled={disabled}
                required={field.required}
                value={val ?? ''}
                onChange={(e) => setVal(field.fieldKey, e.target.value)}
                error={err}
              >
                <option value="">Select...</option>
                {(field.options || []).map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            );
          }

          if (field.fieldType === 'MULTI_SELECT') {
            const selected = Array.isArray(val) ? val : [];
            return (
              <div key={field.fieldKey} className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  {field.label} {field.required ? '*' : ''}
                </label>
                <div className="flex flex-wrap gap-2">
                  {(field.options || []).map((opt) => {
                    const checked = selected.includes(opt.value);
                    return (
                      <label
                        key={opt.value}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs ${
                          checked
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white text-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          className="sr-only"
                          disabled={disabled}
                          checked={checked}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? [...selected, opt.value]
                              : selected.filter((v) => v !== opt.value);
                            setVal(field.fieldKey, next);
                          }}
                        />
                        {opt.label}
                      </label>
                    );
                  })}
                </div>
                {err && <p className="mt-1 text-xs text-rose-600">{err}</p>}
              </div>
            );
          }

          const inputType =
            field.fieldType === 'NUMBER' || field.fieldType === 'CURRENCY'
              ? 'number'
              : field.fieldType === 'DATE'
                ? 'date'
                : field.fieldType === 'DATETIME'
                  ? 'datetime-local'
                  : field.fieldType === 'EMAIL'
                    ? 'email'
                    : field.fieldType === 'URL'
                      ? 'url'
                      : 'text';

          return (
            <Input
              key={field.fieldKey}
              type={inputType}
              label={`${field.label}${field.required ? ' *' : ''}`}
              disabled={disabled}
              required={field.required}
              value={val ?? ''}
              onChange={(e) => setVal(field.fieldKey, e.target.value)}
              error={err}
            />
          );
        })}
      </div>
    </div>
  );
}
