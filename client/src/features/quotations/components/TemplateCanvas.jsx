import React, { useMemo, useRef, useState } from 'react';
import { AlertTriangle, Lock } from 'lucide-react';
import {
  A4_DIMENSIONS,
  DEFAULT_TABLE_COLUMNS,
  formatCanvasCell,
  resolvePreviewElementValue,
  SAMPLE_QUOTATION_DATA,
} from '../utils/visualTemplateCatalog.js';

const GRID_SIZE = 8;

function snap(val, enabled) {
  return enabled ? Math.round(val / GRID_SIZE) * GRID_SIZE : Math.round(val);
}

function rectsOverlap(a, b) {
  return !(
    a.position.x + a.size.width <= b.position.x + 2 ||
    b.position.x + b.size.width <= a.position.x + 2 ||
    a.position.y + a.size.height <= b.position.y + 2 ||
    b.position.y + b.size.height <= a.position.y + 2
  );
}

export function TemplateCanvas({
  designDocument,
  template,
  workspaceName,
  quotationFields = [],
  previewQuotation = null,
  selectedId,
  zoom = 1,
  showGrid = true,
  showRulers = true,
  snapToGrid = true,
  previewMode = false,
  onSelectElement,
  onDropNewElement,
  onUpdateElementPosition,
  onUpdateElementSize,
}) {
  const pageCfg = designDocument?.page || {};
  const orientation = pageCfg.orientation === 'landscape' ? 'landscape' : 'portrait';
  const dims = A4_DIMENSIONS[orientation];
  const elements = useMemo(() => designDocument?.elements || [], [designDocument?.elements]);
  const canvasRef = useRef(null);
  const [guides, setGuides] = useState({ x: null, y: null });

  const previewCtx = useMemo(
    () => ({
      quotation: previewQuotation?.quotation || SAMPLE_QUOTATION_DATA.quotation,
      items: previewQuotation?.items || SAMPLE_QUOTATION_DATA.items,
      template,
      workspaceName,
      quotationFields,
    }),
    [previewQuotation, template, workspaceName, quotationFields]
  );

  const overlappingIds = useMemo(() => {
    const visible = elements.filter((el) => el.visible !== false && el.type !== 'shape-rect');
    const set = new Set();
    for (let i = 0; i < visible.length; i += 1) {
      for (let j = i + 1; j < visible.length; j += 1) {
        if (rectsOverlap(visible[i], visible[j])) {
          set.add(visible[i].id);
          set.add(visible[j].id);
        }
      }
    }
    return set;
  }, [elements]);

  const handleDragOver = (e) => {
    if (previewMode) return;
    if (e.dataTransfer.types.includes('application/x-taruna-element')) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    }
  };

  const handleDrop = (e) => {
    if (previewMode) return;
    const raw = e.dataTransfer.getData('application/x-taruna-element');
    if (!raw || !canvasRef.current) return;
    e.preventDefault();
    try {
      const item = JSON.parse(raw);
      const rect = canvasRef.current.getBoundingClientRect();
      const rawX = (e.clientX - rect.left) / zoom - (item.size?.width || 120) / 2;
      const rawY = (e.clientY - rect.top) / zoom - (item.size?.height || 24) / 2;
      const x = Math.max(0, Math.min(dims.width - (item.size?.width || 40), snap(rawX, snapToGrid)));
      const y = Math.max(0, Math.min(dims.height - (item.size?.height || 20), snap(rawY, snapToGrid)));
      onDropNewElement(item, { x, y });
    } catch {
      // Ignore malformed drag payload
    }
  };

  const startMove = (e, el) => {
    if (previewMode || el.locked) return;
    e.stopPropagation();
    onSelectElement(el.id);

    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const origX = el.position.x;
    const origY = el.position.y;
    const others = elements.filter((o) => o.id !== el.id && o.visible !== false);

    const onPointerMove = (moveEvent) => {
      const dx = (moveEvent.clientX - startClientX) / zoom;
      const dy = (moveEvent.clientY - startClientY) / zoom;
      let nextX = Math.max(0, Math.min(dims.width - el.size.width, snap(origX + dx, snapToGrid)));
      let nextY = Math.max(0, Math.min(dims.height - el.size.height, snap(origY + dy, snapToGrid)));

      let guideX = null;
      let guideY = null;
      for (const other of others) {
        if (Math.abs(other.position.x - nextX) <= 4) {
          nextX = other.position.x;
          guideX = other.position.x;
        }
        if (Math.abs(other.position.y - nextY) <= 4) {
          nextY = other.position.y;
          guideY = other.position.y;
        }
      }
      setGuides({ x: guideX, y: guideY });
      onUpdateElementPosition(el.id, { x: nextX, y: nextY });
    };

    const onPointerUp = () => {
      setGuides({ x: null, y: null });
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  };

  const startResize = (e, el) => {
    if (previewMode || el.locked) return;
    e.stopPropagation();
    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const origW = el.size.width;
    const origH = el.size.height;

    const onPointerMove = (moveEvent) => {
      const dx = (moveEvent.clientX - startClientX) / zoom;
      const dy = (moveEvent.clientY - startClientY) / zoom;
      const nextW = Math.max(20, Math.min(dims.width - el.position.x, snap(origW + dx, snapToGrid)));
      const nextH = Math.max(4, Math.min(dims.height - el.position.y, snap(origH + dy, snapToGrid)));
      onUpdateElementSize(el.id, { width: nextW, height: nextH });
    };

    const onPointerUp = () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  };

  return (
    <div
      className="relative flex-1 overflow-auto bg-slate-100 p-8"
      onClick={() => onSelectElement(null)}
    >
      {!previewMode && overlappingIds.size > 0 && (
        <div className="mb-3 mx-auto flex max-w-xl items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs text-amber-900">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
          <span>
            Warning: {overlappingIds.size} elements overlap on the canvas. Adjust positions or sizes to avoid clipped PDF text.
          </span>
        </div>
      )}

      <div
        className="mx-auto flex justify-center"
        style={{
          width: dims.width * zoom + (showRulers ? 24 : 0),
        }}
      >
        <div>
          {showRulers && (
            <div
              className="mb-1 ml-6 flex justify-between border-b border-slate-300 px-1 text-[9px] text-slate-400 select-none"
              style={{ width: dims.width * zoom }}
            >
              <span>0</span>
              <span>{Math.round(dims.width / 2)} pt</span>
              <span>{dims.width} pt (A4)</span>
            </div>
          )}

          <div className="flex">
            {showRulers && (
              <div
                className="mr-1 flex w-5 flex-col justify-between border-r border-slate-300 py-1 pr-1 text-right text-[9px] text-slate-400 select-none"
                style={{ height: dims.height * zoom }}
              >
                <span>0</span>
                <span>{Math.round(dims.height / 2)}</span>
                <span>{dims.height}</span>
              </div>
            )}

            <div
              ref={canvasRef}
              onDragOver={handleDragOver}
              onDrop={handleDrop}
              onClick={(e) => {
                e.stopPropagation();
                onSelectElement(null);
              }}
              className="relative select-none shadow-lg ring-1 ring-slate-300"
              style={{
                width: dims.width,
                height: dims.height,
                transform: `scale(${zoom})`,
                transformOrigin: 'top left',
                backgroundColor: pageCfg.backgroundColor || '#ffffff',
                backgroundImage:
                  showGrid && !previewMode
                    ? 'linear-gradient(to right, rgba(148, 163, 184, 0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.14) 1px, transparent 1px)'
                    : 'none',
                backgroundSize: `${GRID_SIZE}px ${GRID_SIZE}px`,
              }}
            >
              {/* Margin guide */}
              {!previewMode && (
                <div
                  className="pointer-events-none absolute border border-dashed border-slate-200"
                  style={{
                    top: pageCfg.margin?.top ?? 36,
                    right: pageCfg.margin?.right ?? 36,
                    bottom: pageCfg.margin?.bottom ?? 40,
                    left: pageCfg.margin?.left ?? 36,
                  }}
                />
              )}

              {/* Alignment guides */}
              {guides.x !== null && (
                <div
                  className="pointer-events-none absolute top-0 bottom-0 w-px bg-blue-500"
                  style={{ left: guides.x }}
                />
              )}
              {guides.y !== null && (
                <div
                  className="pointer-events-none absolute left-0 right-0 h-px bg-blue-500"
                  style={{ top: guides.y }}
                />
              )}

              {elements.map((el) => {
                if (el.visible === false) return null;
                const isSelected = !previewMode && el.id === selectedId;
                const isOverlapping = !previewMode && overlappingIds.has(el.id);
                const style = el.style || {};
                const brandColor = template?.primaryColor || '#0f172a';
                const currency = (previewCtx.quotation.currency || 'INR').toUpperCase();

                return (
                  <div
                    key={el.id}
                    onPointerDown={(e) => startMove(e, el)}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!previewMode) onSelectElement(el.id);
                    }}
                    className={`absolute overflow-hidden transition-shadow ${
                      previewMode
                        ? ''
                        : el.locked
                          ? 'cursor-not-allowed'
                          : 'cursor-move'
                    } ${
                      isSelected
                        ? 'ring-2 ring-slate-900'
                        : isOverlapping
                          ? 'ring-1 ring-amber-500'
                          : !previewMode
                            ? 'hover:ring-1 hover:ring-slate-400'
                            : ''
                    }`}
                    style={{
                      left: el.position.x,
                      top: el.position.y,
                      width: el.size.width,
                      height: el.size.height,
                      zIndex: el.zIndex ?? 1,
                      backgroundColor:
                        style.backgroundColor && style.backgroundColor !== 'transparent'
                          ? style.backgroundColor
                          : 'transparent',
                      borderColor:
                        style.borderColor && style.borderColor !== 'transparent'
                          ? style.borderColor
                          : undefined,
                      borderWidth: el.type !== 'divider' && style.borderWidth ? style.borderWidth : 0,
                      borderStyle: el.type !== 'divider' && style.borderWidth ? 'solid' : 'none',
                      borderRadius: style.borderRadius || 0,
                      padding: style.padding || 0,
                    }}
                  >
                    {el.type === 'divider' ? (
                      <div
                        className="w-full"
                        style={{
                          marginTop: el.size.height / 2,
                          borderTopWidth: style.borderWidth || 1,
                          borderTopStyle: 'solid',
                          borderTopColor: style.color || brandColor,
                        }}
                      />
                    ) : el.type === 'shape-rect' ? (
                      <div className="h-full w-full" />
                    ) : el.type === 'spacer' ? (
                      !previewMode ? (
                        <div className="flex h-full items-center justify-center border border-dashed border-slate-300 text-[9px] text-slate-400">
                          Spacer
                        </div>
                      ) : null
                    ) : el.type === 'company-logo' || el.type === 'image' ? (
                      el.imageUrl || (el.type === 'company-logo' && template?.logoUrl) ? (
                        <img
                          src={el.imageUrl || template?.logoUrl}
                          alt="Brand"
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center border border-dashed border-slate-300 text-[10px] text-slate-400">
                          Logo
                        </div>
                      )
                    ) : el.type === 'signature-area' ? (
                      <div className="flex h-full flex-col justify-end text-right">
                        <div className="border-t border-slate-300 pt-1 text-[9px] text-slate-800">
                          {el.content || el.label || 'Authorized Signatory'}
                        </div>
                      </div>
                    ) : el.type === 'line-items-table' ? (
                      <div className="w-full text-[8px]">
                        {(() => {
                          const cfg = el.tableConfig || {};
                          const cols = (
                            cfg.columns?.length ? cfg.columns : DEFAULT_TABLE_COLUMNS
                          ).filter((c) => c.visible !== false);
                          return (
                            <table className="w-full border-collapse">
                              <thead>
                                <tr
                                  style={{
                                    backgroundColor:
                                      cfg.headerStyle === 'solid' || !cfg.headerStyle
                                        ? brandColor
                                        : 'transparent',
                                    color:
                                      cfg.headerStyle === 'solid' || !cfg.headerStyle
                                        ? '#ffffff'
                                        : brandColor,
                                    borderBottom: `1px solid ${brandColor}`,
                                  }}
                                >
                                  {cols.map((col) => (
                                    <th
                                      key={col.key}
                                      className={`px-1 py-1 font-semibold ${
                                        col.key === 'index' || col.key === 'name'
                                          ? 'text-left'
                                          : 'text-right'
                                      }`}
                                    >
                                      {col.label}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {previewCtx.items.slice(0, 4).map((item, idx) => (
                                  <tr
                                    key={idx}
                                    className="border-b border-slate-200"
                                    style={{
                                      backgroundColor:
                                        cfg.stripedRows !== false && idx % 2 === 1
                                          ? '#f8fafc'
                                          : 'transparent',
                                    }}
                                  >
                                    {cols.map((col) => (
                                      <td
                                        key={col.key}
                                        className={`px-1 py-1 align-top ${
                                          col.key === 'index' || col.key === 'name'
                                            ? 'text-left'
                                            : 'text-right'
                                        }`}
                                      >
                                        <div>{formatCanvasCell(col.key, item, idx, currency)}</div>
                                        {col.key === 'name' &&
                                          cfg.showDescriptions !== false &&
                                          item.description && (
                                            <div className="text-[7px] text-slate-500">
                                              {item.description}
                                            </div>
                                          )}
                                      </td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          );
                        })()}
                      </div>
                    ) : (
                      <div
                        className="whitespace-pre-wrap break-words leading-snug"
                        style={{
                          fontFamily: style.fontFamily === 'Times-Roman' ? 'serif' : style.fontFamily === 'Courier' ? 'monospace' : 'sans-serif',
                          fontSize: style.fontSize || 9.5,
                          fontWeight: style.fontWeight || 'normal',
                          color: style.color || '#0f172a',
                          textAlign: style.align || 'left',
                        }}
                      >
                        {resolvePreviewElementValue(el, previewCtx) || el.type}
                      </div>
                    )}

                    {isSelected && el.locked && (
                      <Lock className="absolute right-1 top-1 h-3 w-3 text-slate-500" />
                    )}

                    {isSelected && !el.locked && (
                      <div
                        onPointerDown={(e) => startResize(e, el)}
                        title="Drag to resize"
                        className="absolute bottom-0 right-0 h-2.5 w-2.5 cursor-nwse-resize bg-slate-900"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
