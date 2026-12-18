import React from 'react';
import { ArrowDown, ArrowUp, Copy, Trash2 } from 'lucide-react';
import { Button } from '../../../components/ui/Button.jsx';
import { BINDING_GROUPS, DEFAULT_TABLE_COLUMNS } from '../utils/visualTemplateCatalog.js';

export function TemplatePropertiesPanel({
  element,
  quotationFields = [],
  onChange,
  onDuplicate,
  onDelete,
}) {
  if (!element) {
    return (
      <aside className="flex h-full w-72 shrink-0 flex-col items-center justify-center border-l border-slate-200 bg-white p-6 text-center">
        <p className="text-xs font-semibold text-slate-700">No Element Selected</p>
        <p className="mt-1 text-xs text-slate-500">
          Click any element on the A4 canvas to customize its binding, typography, position, and style.
        </p>
      </aside>
    );
  }

  const style = element.style || {};
  const binding = element.binding || {};
  const tableConfig = element.tableConfig || {};
  const tableCols = tableConfig.columns?.length ? tableConfig.columns : DEFAULT_TABLE_COLUMNS;

  const updateProp = (patch) => onChange(element.id, patch);
  const updateStyle = (patch) => updateProp({ style: { ...style, ...patch } });
  const updateBinding = (patch) => updateProp({ binding: { ...binding, ...patch } });
  const updateTable = (patch) => updateProp({ tableConfig: { ...tableConfig, ...patch } });

  const moveTableColumn = (idx, dir) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= tableCols.length) return;
    const copy = [...tableCols];
    const [moved] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, moved);
    updateTable({ columns: copy });
  };

  return (
    <aside className="flex h-full w-72 shrink-0 flex-col border-l border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-200 px-3.5 py-2.5">
        <div>
          <p className="text-xs font-semibold text-slate-900 uppercase tracking-wide">
            {element.type}
          </p>
          <p className="text-[10px] text-slate-500">{element.id}</p>
        </div>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            title="Duplicate"
            onClick={() => onDuplicate(element.id)}
          >
            <Copy className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            title="Delete"
            onClick={() => onDelete(element.id)}
            className="text-red-600 hover:bg-red-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-4 text-xs">
        {/* Content & Label */}
        <div className="space-y-2">
          <h4 className="font-semibold uppercase tracking-wider text-[10px] text-slate-500">
            Content &amp; Binding
          </h4>
          <div>
            <label className="block text-[11px] font-medium text-slate-700">Label / Prefix</label>
            <input
              type="text"
              value={element.label || ''}
              onChange={(e) => updateProp({ label: e.target.value })}
              placeholder="Optional label"
              className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
            />
          </div>

          {!binding.source && element.type !== 'line-items-table' && element.type !== 'divider' && element.type !== 'shape-rect' && (
            <div>
              <label className="block text-[11px] font-medium text-slate-700">Static Text</label>
              <textarea
                rows={2}
                value={element.content || ''}
                onChange={(e) => updateProp({ content: e.target.value })}
                className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
              />
            </div>
          )}

          {element.type !== 'line-items-table' && element.type !== 'divider' && element.type !== 'shape-rect' && (
            <div>
              <label className="block text-[11px] font-medium text-slate-700">Data Binding</label>
              <select
                value={binding.source || ''}
                onChange={(e) =>
                  updateBinding({ source: e.target.value || null })
                }
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
              >
                <option value="">Static Text (None)</option>
                {BINDING_GROUPS.map((grp) => (
                  <optgroup key={grp.group} label={grp.group}>
                    {grp.options.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
                {quotationFields.length > 0 && (
                  <optgroup label="Quotation Custom Fields">
                    <option value="quotation.customField">Custom Quotation Field</option>
                  </optgroup>
                )}
              </select>
            </div>
          )}

          {binding.source === 'quotation.customField' && (
            <div>
              <label className="block text-[11px] font-medium text-slate-700">Custom Field</label>
              <select
                value={binding.customFieldKey || ''}
                onChange={(e) => updateBinding({ customFieldKey: e.target.value })}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
              >
                <option value="">Select field...</option>
                {quotationFields.map((f) => (
                  <option key={f.fieldKey} value={f.fieldKey}>
                    {f.label} ({f.fieldKey})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Layout & Flow */}
        <div className="space-y-2 border-t border-slate-100 pt-3">
          <h4 className="font-semibold uppercase tracking-wider text-[10px] text-slate-500">
            Position &amp; Flow
          </h4>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] text-slate-600">X (pt)</label>
              <input
                type="number"
                value={Math.round(element.position.x)}
                onChange={(e) =>
                  updateProp({ position: { ...element.position, x: Number(e.target.value) || 0 } })
                }
                className="mt-0.5 w-full rounded-md border border-slate-300 px-2 py-1 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-600">Y (pt)</label>
              <input
                type="number"
                value={Math.round(element.position.y)}
                onChange={(e) =>
                  updateProp({ position: { ...element.position, y: Number(e.target.value) || 0 } })
                }
                className="mt-0.5 w-full rounded-md border border-slate-300 px-2 py-1 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-600">Width</label>
              <input
                type="number"
                value={Math.round(element.size.width)}
                onChange={(e) =>
                  updateProp({ size: { ...element.size, width: Math.max(10, Number(e.target.value) || 10) } })
                }
                className="mt-0.5 w-full rounded-md border border-slate-300 px-2 py-1 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-600">Height</label>
              <input
                type="number"
                value={Math.round(element.size.height)}
                onChange={(e) =>
                  updateProp({ size: { ...element.size, height: Math.max(2, Number(e.target.value) || 2) } })
                }
                className="mt-0.5 w-full rounded-md border border-slate-300 px-2 py-1 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] text-slate-600">Layout Mode</label>
              <select
                value={element.flowMode || 'fixed'}
                onChange={(e) => updateProp({ flowMode: e.target.value })}
                className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
              >
                <option value="fixed">Fixed</option>
                <option value="flow">Flow (Multi-page)</option>
              </select>
            </div>
            <div className="flex items-end pb-1">
              <label className="flex items-center gap-1.5 text-[11px] text-slate-700">
                <input
                  type="checkbox"
                  checked={Boolean(element.repeatOnEveryPage)}
                  onChange={(e) => updateProp({ repeatOnEveryPage: e.target.checked })}
                />
                Repeat Header
              </label>
            </div>
          </div>
        </div>

        {/* Typography & Colors */}
        <div className="space-y-2 border-t border-slate-100 pt-3">
          <h4 className="font-semibold uppercase tracking-wider text-[10px] text-slate-500">
            Typography &amp; Style
          </h4>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] text-slate-600">Font</label>
              <select
                value={style.fontFamily || 'NotoRegular'}
                onChange={(e) => updateStyle({ fontFamily: e.target.value })}
                className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
              >
                <option value="NotoRegular">Noto Sans</option>
                <option value="Helvetica">Helvetica</option>
                <option value="Times-Roman">Times Serif</option>
                <option value="Courier">Courier Mono</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-600">Size (pt)</label>
              <input
                type="number"
                min={6}
                max={48}
                value={style.fontSize || 9.5}
                onChange={(e) => updateStyle({ fontSize: Number(e.target.value) || 9.5 })}
                className="mt-0.5 w-full rounded-md border border-slate-300 px-2 py-1 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-600">Weight</label>
              <select
                value={style.fontWeight || 'normal'}
                onChange={(e) => updateStyle({ fontWeight: e.target.value })}
                className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
              >
                <option value="normal">Normal</option>
                <option value="bold">Bold</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-600">Align</label>
              <select
                value={style.align || 'left'}
                onChange={(e) => updateStyle({ align: e.target.value })}
                className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
              >
                <option value="left">Left</option>
                <option value="center">Center</option>
                <option value="right">Right</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-600">Text Color</label>
              <input
                type="color"
                value={style.color || '#0f172a'}
                onChange={(e) => updateStyle({ color: e.target.value })}
                className="mt-0.5 h-7 w-full rounded border border-slate-300 p-0.5"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-600">Background</label>
              <div className="mt-0.5 flex items-center gap-1">
                <input
                  type="color"
                  value={
                    style.backgroundColor && style.backgroundColor !== 'transparent'
                      ? style.backgroundColor
                      : '#ffffff'
                  }
                  onChange={(e) => updateStyle({ backgroundColor: e.target.value })}
                  className="h-7 w-full rounded border border-slate-300 p-0.5"
                />
                <button
                  type="button"
                  onClick={() => updateStyle({ backgroundColor: 'transparent' })}
                  className="rounded border border-slate-200 px-1.5 py-1 text-[10px] text-slate-600 hover:bg-slate-50"
                >
                  Clear
                </button>
              </div>
            </div>
            <div>
              <label className="block text-[11px] text-slate-600">Padding</label>
              <input
                type="number"
                min={0}
                max={32}
                value={style.padding || 0}
                onChange={(e) => updateStyle({ padding: Number(e.target.value) || 0 })}
                className="mt-0.5 w-full rounded-md border border-slate-300 px-2 py-1 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-600">Border Width</label>
              <input
                type="number"
                min={0}
                max={8}
                value={style.borderWidth || 0}
                onChange={(e) => updateStyle({ borderWidth: Number(e.target.value) || 0 })}
                className="mt-0.5 w-full rounded-md border border-slate-300 px-2 py-1 text-xs"
              />
            </div>
          </div>
        </div>

        {/* Table Column Configuration */}
        {element.type === 'line-items-table' && (
          <div className="space-y-2 border-t border-slate-100 pt-3">
            <h4 className="font-semibold uppercase tracking-wider text-[10px] text-slate-500">
              Table Columns &amp; Style
            </h4>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-600">Header Style</label>
                <select
                  value={tableConfig.headerStyle || 'solid'}
                  onChange={(e) => updateTable({ headerStyle: e.target.value })}
                  className="mt-0.5 w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
                >
                  <option value="solid">Solid Fill</option>
                  <option value="outline">Outline</option>
                  <option value="minimal">Minimal Line</option>
                </select>
              </div>
              <div className="flex flex-col justify-end gap-1 pb-0.5">
                <label className="flex items-center gap-1.5 text-[11px]">
                  <input
                    type="checkbox"
                    checked={tableConfig.stripedRows !== false}
                    onChange={(e) => updateTable({ stripedRows: e.target.checked })}
                  />
                  Striped rows
                </label>
                <label className="flex items-center gap-1.5 text-[11px]">
                  <input
                    type="checkbox"
                    checked={tableConfig.repeatHeader !== false}
                    onChange={(e) => updateTable({ repeatHeader: e.target.checked })}
                  />
                  Repeat header
                </label>
              </div>
            </div>

            <div className="space-y-1 pt-1">
              {tableCols.map((col, idx) => (
                <div
                  key={col.key}
                  className="flex items-center gap-1.5 rounded border border-slate-200 px-2 py-1"
                >
                  <input
                    type="checkbox"
                    checked={col.visible !== false}
                    onChange={(e) => {
                      const next = tableCols.map((c, i) =>
                        i === idx ? { ...c, visible: e.target.checked } : c
                      );
                      updateTable({ columns: next });
                    }}
                  />
                  <input
                    type="text"
                    value={col.label}
                    onChange={(e) => {
                      const next = tableCols.map((c, i) =>
                        i === idx ? { ...c, label: e.target.value } : c
                      );
                      updateTable({ columns: next });
                    }}
                    className="min-w-0 flex-1 bg-transparent text-[11px] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveTableColumn(idx, -1)}
                    className="text-slate-400 hover:text-slate-800 disabled:opacity-30"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === tableCols.length - 1}
                    onClick={() => moveTableColumn(idx, 1)}
                    className="text-slate-400 hover:text-slate-800 disabled:opacity-30"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
