import React, { useMemo, useState } from 'react';
import { GripVertical, Plus, Search } from 'lucide-react';
import { WORKFLOW_NODE_LIBRARY } from '../utils/workflowNodeCatalog.js';

export function WorkflowNodesPanel({ onAddNode }) {
  const [search, setSearch] = useState('');

  const grouped = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = WORKFLOW_NODE_LIBRARY.filter(
      (n) =>
        !q ||
        n.label.toLowerCase().includes(q) ||
        n.category.toLowerCase().includes(q) ||
        n.description.toLowerCase().includes(q)
    );
    const map = new Map();
    filtered.forEach((n) => {
      if (!map.has(n.category)) map.set(n.category, []);
      map.get(n.category).push(n);
    });
    return Array.from(map.entries());
  }, [search]);

  const handleDragStart = (e, item) => {
    e.dataTransfer.setData('application/x-taruna-wf-node', JSON.stringify(item));
    e.dataTransfer.effectAllowed = 'copy';
  };

  return (
    <aside className="flex h-full w-72 shrink-0 flex-col border-r border-slate-200 bg-white">
      <div className="border-b border-slate-200 p-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Node Library
        </p>
        <div className="relative mt-2">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search triggers, actions..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-2.5 text-xs focus:border-slate-900 focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {grouped.map(([category, items]) => (
          <div key={category} className="space-y-1.5">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {category}
            </h3>
            <div className="space-y-1">
              {items.map((item) => (
                <div
                  key={`${item.kind}-${item.subtype}`}
                  draggable
                  onDragStart={(e) => handleDragStart(e, item)}
                  className="group flex cursor-grab items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 transition hover:border-slate-400 hover:bg-slate-50 active:cursor-grabbing"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <GripVertical className="h-3.5 w-3.5 shrink-0 text-slate-300 group-hover:text-slate-500" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-slate-900">{item.label}</p>
                      <p className="truncate text-[10px] text-slate-500">{item.description}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`Add ${item.label}`}
                    onClick={() => onAddNode(item)}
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
    </aside>
  );
}
