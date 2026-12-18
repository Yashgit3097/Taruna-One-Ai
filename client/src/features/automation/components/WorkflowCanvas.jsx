import React, { useMemo, useRef, useState } from 'react';
import { Clock, GitBranch, Play, Square, Trash2, Zap } from 'lucide-react';

const NODE_W = 210;
const NODE_H = 74;

const KIND_STYLE = {
  TRIGGER: { badge: 'bg-slate-900 text-white', icon: Zap },
  CONDITION: { badge: 'bg-amber-100 text-amber-900', icon: GitBranch },
  WAIT: { badge: 'bg-blue-100 text-blue-900', icon: Clock },
  ACTION: { badge: 'bg-emerald-100 text-emerald-900', icon: Play },
  END: { badge: 'bg-slate-200 text-slate-700', icon: Square },
};

export function WorkflowCanvas({
  definition,
  selectedNodeId,
  zoom = 1,
  onSelectNode,
  onDropNewNode,
  onMoveNode,
  onConnectNodes,
  onDeleteEdge,
}) {
  const nodes = useMemo(() => definition?.nodes || [], [definition?.nodes]);
  const edges = useMemo(() => definition?.edges || [], [definition?.edges]);
  const canvasRef = useRef(null);
  const [connectingFrom, setConnectingFrom] = useState(null);

  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  const handleDragOver = (e) => {
    if (e.dataTransfer.types.includes('application/x-taruna-wf-node')) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    }
  };

  const handleDrop = (e) => {
    const raw = e.dataTransfer.getData('application/x-taruna-wf-node');
    if (!raw || !canvasRef.current) return;
    e.preventDefault();
    try {
      const item = JSON.parse(raw);
      const rect = canvasRef.current.getBoundingClientRect();
      const x = Math.max(20, Math.round((e.clientX - rect.left) / zoom - NODE_W / 2));
      const y = Math.max(20, Math.round((e.clientY - rect.top) / zoom - NODE_H / 2));
      onDropNewNode(item, { x, y });
    } catch {
      // Ignore invalid drag payload
    }
  };

  const startMove = (e, node) => {
    if (e.target.closest('[data-port]')) return;
    e.stopPropagation();
    onSelectNode(node.id);
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = node.position.x;
    const origY = node.position.y;

    const onMove = (me) => {
      const nextX = Math.max(12, Math.round(origX + (me.clientX - startX) / zoom));
      const nextY = Math.max(12, Math.round(origY + (me.clientY - startY) / zoom));
      onMoveNode(node.id, { x: nextX, y: nextY });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handlePortClick = (e, nodeId, handle) => {
    e.stopPropagation();
    if (connectingFrom) {
      if (connectingFrom.nodeId !== nodeId) {
        onConnectNodes(connectingFrom.nodeId, nodeId, connectingFrom.handle);
      }
      setConnectingFrom(null);
    } else {
      setConnectingFrom({ nodeId, handle });
    }
  };

  return (
    <div
      className="relative flex-1 overflow-auto bg-slate-100"
      onClick={() => {
        onSelectNode(null);
        setConnectingFrom(null);
      }}
    >
      {connectingFrom && (
        <div className="sticky top-3 z-20 mx-auto w-fit rounded-full bg-slate-900 px-3 py-1 text-xs font-medium text-white shadow">
          Click a target node to connect ({connectingFrom.handle.toUpperCase()}) — or click background to cancel
        </div>
      )}

      <div
        ref={canvasRef}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        className="relative min-h-[760px] min-w-[1200px] select-none"
        style={{
          transform: `scale(${zoom})`,
          transformOrigin: 'top left',
          backgroundImage:
            'radial-gradient(circle, rgba(148, 163, 184, 0.35) 1px, transparent 1px)',
          backgroundSize: '20px 20px',
        }}
      >
        {/* SVG Edges */}
        <svg className="pointer-events-none absolute inset-0 h-full w-full">
          {edges.map((edge) => {
            const src = nodeMap.get(edge.source);
            const tgt = nodeMap.get(edge.target);
            if (!src || !tgt) return null;

            const yOffset =
              edge.sourceHandle === 'yes' ? 24 : edge.sourceHandle === 'no' ? 54 : NODE_H / 2;
            const x1 = src.position.x + NODE_W;
            const y1 = src.position.y + yOffset;
            const x2 = tgt.position.x;
            const y2 = tgt.position.y + NODE_H / 2;
            const cx = Math.abs(x2 - x1) * 0.5;
            const d = `M ${x1} ${y1} C ${x1 + cx} ${y1}, ${x2 - cx} ${y2}, ${x2} ${y2}`;
            const stroke =
              edge.sourceHandle === 'yes'
                ? '#15803d'
                : edge.sourceHandle === 'no'
                  ? '#b91c1c'
                  : '#334155';

            return (
              <g key={edge.id} className="pointer-events-auto cursor-pointer" onClick={(e) => { e.stopPropagation(); onDeleteEdge(edge.id); }}>
                <path d={d} fill="none" stroke="transparent" strokeWidth="14" />
                <path d={d} fill="none" stroke={stroke} strokeWidth="2" />
                {edge.sourceHandle !== 'next' && (
                  <text
                    x={(x1 + x2) / 2}
                    y={(y1 + y2) / 2 - 6}
                    fontSize="10"
                    fontWeight="bold"
                    fill={stroke}
                    textAnchor="middle"
                  >
                    {edge.sourceHandle.toUpperCase()}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {/* Nodes */}
        {nodes.map((node) => {
          const meta = KIND_STYLE[node.kind] || KIND_STYLE.ACTION;
          const Icon = meta.icon;
          const isSelected = node.id === selectedNodeId;
          const isConnectTarget = connectingFrom && connectingFrom.nodeId !== node.id;

          return (
            <div
              key={node.id}
              onPointerDown={(e) => startMove(e, node)}
              onClick={(e) => {
                e.stopPropagation();
                if (connectingFrom && connectingFrom.nodeId !== node.id) {
                  onConnectNodes(connectingFrom.nodeId, node.id, connectingFrom.handle);
                  setConnectingFrom(null);
                } else {
                  onSelectNode(node.id);
                }
              }}
              className={`absolute rounded-xl border bg-white p-3 shadow-sm transition-shadow ${
                isSelected
                  ? 'border-slate-900 ring-2 ring-slate-900'
                  : isConnectTarget
                    ? 'border-blue-500 ring-2 ring-blue-300 cursor-crosshair'
                    : 'border-slate-200 hover:border-slate-400 cursor-move'
              }`}
              style={{
                left: node.position.x,
                top: node.position.y,
                width: NODE_W,
                minHeight: NODE_H,
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ${meta.badge}`}
                >
                  <Icon className="h-3 w-3" />
                  {node.kind}
                </span>
                <span className="truncate text-[10px] font-mono text-slate-400">
                  {node.subtype}
                </span>
              </div>
              <p className="mt-1.5 truncate text-xs font-semibold text-slate-900">
                {node.label || node.subtype}
              </p>

              {/* Output ports */}
              {node.kind === 'CONDITION' ? (
                <div className="mt-2 flex justify-end gap-1.5">
                  <button
                    type="button"
                    data-port="yes"
                    onClick={(e) => handlePortClick(e, node.id, 'yes')}
                    className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-300 hover:bg-emerald-100"
                  >
                    YES →
                  </button>
                  <button
                    type="button"
                    data-port="no"
                    onClick={(e) => handlePortClick(e, node.id, 'no')}
                    className="rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-semibold text-red-700 ring-1 ring-red-300 hover:bg-red-100"
                  >
                    NO →
                  </button>
                </div>
              ) : (
                node.kind !== 'END' && (
                  <div className="mt-2 flex justify-end">
                    <button
                      type="button"
                      data-port="next"
                      onClick={(e) => handlePortClick(e, node.id, 'next')}
                      className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-200"
                    >
                      Connect →
                    </button>
                  </div>
                )
              )}

              {edges.some((ed) => ed.source === node.id) && (
                <span className="mt-1 inline-flex items-center gap-0.5 text-[9px] text-slate-400">
                  <Trash2 className="h-2.5 w-2.5" /> Click line to disconnect
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
