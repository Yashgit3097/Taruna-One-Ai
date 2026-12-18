import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  GripVertical,
  Layers,
  Lock,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Unlock,
} from 'lucide-react';
import { ELEMENT_LIBRARY } from '../utils/visualTemplateCatalog.js';

export function TemplateElementsPanel({
  elements = [],
  selectedId,
  quotationFields = [],
  onAddElement,
  onSelectElement,
  onToggleLock,
  onToggleVisible,
  onMoveLayer,
  onDuplicateElement,
  onDeleteElement,
}) {
  const [tab, setTab] = useState('elements');
  const [search, setSearch] = useState('');

  const customFieldItems = useMemo(
    () =>
      (quotationFields || [])
        .filter((f) => f.isActive !== false)
        .map((f) => ({
          type: 'custom-field',
          category: 'Custom Fields',
          name: f.label,
          description: `Custom field (${f.fieldKey})`,
          size: { width: 240, height: 22 },
          flowMode: 'flow',
          label: `${f.label}:`,
          binding: { source: 'quotation.customField', customFieldKey: f.fieldKey },
          style: { fontSize: 9, color: '#0f172a' },
        })),
    [quotationFields]
  );

  const grouped = useMemo(() => {
    const q = search.trim().toLowerCase();
    const all = [...ELEMENT_LIBRARY, ...customFieldItems].filter(
      (item) =>
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
    );
    const map = new Map();
    all.forEach((item) => {
      if (!map.has(item.category)) map.set(item.category, []);
      map.get(item.category).push(item);
    });
    return Array.from(map.entries());
  }, [search, customFieldItems]);

  const handleDragStart = (e, templateItem) => {
    e.dataTransfer.setData('application/x-taruna-element', JSON.stringify(templateItem));
    e.dataTransfer.effectAllowed = 'copy';
  };

  return (
    <aside className="flex h-full w-72 shrink-0 flex-col border-r border-slate-200 bg-white">
      <div className="flex border-b border-slate-200">
        <button
          type="button"
          onClick={() => setTab('elements')}
          className={`flex-1 py-2.5 text-xs font-semibold transition-colors ${
            tab === 'elements'
              ? 'border-b-2 border-slate-900 text-slate-900'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          Elements
        </button>
        <button
          type="button"
          onClick={() => setTab('layers')}
          className={`flex flex-1 items-center justify-center gap-1.5 py-2.5 text-xs font-semibold transition-colors ${
            tab === 'layers'
              ? 'border-b-2 border-slate-900 text-slate-900'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <Layers className="h-3.5 w-3.5" />
          Layers ({elements.length})
        </button>
      </div>

      {tab === 'elements' ? (
        <>
          <div className="border-b border-slate-100 p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search elements..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-2.5 text-xs text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
              />
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500">
              Drag onto the A4 canvas or click + to insert.
            </p>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-4">
            {grouped.map(([category, items]) => (
              <div key={category} className="space-y-1.5">
                <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {category === 'Custom Fields' && <Sparkles className="h-3 w-3" />}
                  {category}
                </h3>
                <div className="space-y-1">
                  {items.map((item, idx) => (
                    <div
                      key={`${item.type}-${item.binding?.customFieldKey || idx}`}
                      draggable
                      onDragStart={(e) => handleDragStart(e, item)}
                      className="group flex cursor-grab items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 transition hover:border-slate-400 hover:bg-slate-50 active:cursor-grabbing"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <GripVertical className="h-3.5 w-3.5 shrink-0 text-slate-300 group-hover:text-slate-500" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium text-slate-900">
                            {item.name}
                          </p>
                          <p className="truncate text-[10px] text-slate-500">
                            {item.description}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label={`Add ${item.name}`}
                        onClick={() => onAddElement(item)}
                        className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-900"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
          {elements.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              No elements on canvas yet.
            </p>
          ) : (
            elements.map((el, idx) => {
              const isSelected = el.id === selectedId;
              return (
                <div
                  key={el.id}
                  onClick={() => onSelectElement(el.id)}
                  className={`flex cursor-pointer items-center justify-between gap-1.5 rounded-lg border px-2.5 py-2 text-xs transition ${
                    isSelected
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{el.label || el.type}</p>
                    <p
                      className={`truncate text-[10px] ${
                        isSelected ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {el.flowMode === 'flow' ? 'Flow' : 'Fixed'} • {Math.round(el.position.x)},
                      {Math.round(el.position.y)}
                    </p>
                  </div>

                  <div
                    className="flex items-center gap-0.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      title="Move up"
                      disabled={idx === 0}
                      onClick={() => onMoveLayer(el.id, -1)}
                      className="rounded p-1 opacity-80 hover:opacity-100 disabled:opacity-30"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      title="Move down"
                      disabled={idx === elements.length - 1}
                      onClick={() => onMoveLayer(el.id, 1)}
                      className="rounded p-1 opacity-80 hover:opacity-100 disabled:opacity-30"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      title={el.locked ? 'Unlock' : 'Lock'}
                      onClick={() => onToggleLock(el.id)}
                      className="rounded p-1 opacity-80 hover:opacity-100"
                    >
                      {el.locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                    </button>
                    <button
                      type="button"
                      title={el.visible === false ? 'Show' : 'Hide'}
                      onClick={() => onToggleVisible(el.id)}
                      className="rounded p-1 opacity-80 hover:opacity-100"
                    >
                      {el.visible === false ? (
                        <EyeOff className="h-3 w-3" />
                      ) : (
                        <Eye className="h-3 w-3" />
                      )}
                    </button>
                    <button
                      type="button"
                      title="Duplicate"
                      onClick={() => onDuplicateElement(el.id)}
                      className="rounded p-1 opacity-80 hover:opacity-100"
                    >
                      <Copy className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      title="Delete"
                      onClick={() => onDeleteElement(el.id)}
                      className="rounded p-1 opacity-80 hover:text-red-400 hover:opacity-100"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </aside>
  );
}
