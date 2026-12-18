import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Eye,
  FileText,
  Grid,
  Loader2,
  Redo2,
  Ruler,
  Save,
  Star,
  Undo2,
} from 'lucide-react';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { Spinner } from '../../../components/feedback/Spinner.jsx';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { useWorkspaceCrmConfig } from '../../crmConfig/hooks/useCrmConfig.js';
import { TemplateCanvas } from '../components/TemplateCanvas.jsx';
import { TemplateElementsPanel } from '../components/TemplateElementsPanel.jsx';
import { TemplatePropertiesPanel } from '../components/TemplatePropertiesPanel.jsx';
import {
  useDuplicateQuotationTemplate,
  usePreviewTemplatePdf,
  useQuotationDetails,
  useQuotations,
  useQuotationTemplates,
  useUpdateQuotationTemplate,
} from '../hooks/useQuotations.js';
import { buildStarterDesignDocument } from '../utils/visualTemplateCatalog.js';

function createElementId(type) {
  const rand = Math.random().toString(36).slice(2, 7);
  return `el_${type.replace(/[^a-z0-9]/gi, '_')}_${rand}`;
}

export function QuotationTemplateBuilderPage() {
  const { workspaceId, templateId } = useParams();
  const navigate = useNavigate();
  const { workspace } = useOutletContext() || {};

  const { data: templates = [], isLoading } = useQuotationTemplates(workspaceId);
  const { data: crmConfig } = useWorkspaceCrmConfig(workspaceId);
  const { data: quotesData } = useQuotations(workspaceId, { page: 1, limit: 20 });

  const updateMutation = useUpdateQuotationTemplate(workspaceId);
  const duplicateMutation = useDuplicateQuotationTemplate(workspaceId);
  const previewPdfMutation = usePreviewTemplatePdf(workspaceId);

  const template = useMemo(
    () => templates.find((t) => t.id === templateId) || null,
    [templates, templateId]
  );

  const [name, setName] = useState('');
  const [primaryColor, setPrimaryColor] = useState('#0f172a');
  const [isActive, setIsActive] = useState(true);
  const [designDocument, setDesignDocument] = useState(null);
  const [history, setHistory] = useState([]);
  const [future, setFuture] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [zoom, setZoom] = useState(0.95);
  const [showGrid, setShowGrid] = useState(true);
  const [showRulers, setShowRulers] = useState(true);
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [previewMode, setPreviewMode] = useState(false);
  const [sampleQuotationId, setSampleQuotationId] = useState('');
  const [dirty, setDirty] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const initializedRef = useRef(null);

  const { data: selectedQuoteDetails } = useQuotationDetails(
    workspaceId,
    sampleQuotationId || undefined
  );

  useEffect(() => {
    if (!template || initializedRef.current === template.id) return;
    initializedRef.current = template.id;
    setName(template.name || 'Custom Template');
    setPrimaryColor(template.primaryColor || '#0f172a');
    setIsActive(template.isActive !== false);
    const initialDoc = template.designDocument?.elements?.length
      ? template.designDocument
      : buildStarterDesignDocument(template);
    setDesignDocument(initialDoc);
    setHistory([]);
    setFuture([]);
    setDirty(false);
  }, [template]);

  const commitDoc = useCallback((nextDoc, recordHistory = true) => {
    setDesignDocument((prev) => {
      if (recordHistory && prev) {
        setHistory((h) => [...h.slice(-39), prev]);
        setFuture([]);
      }
      return nextDoc;
    });
    setDirty(true);
  }, []);

  const handleUndo = useCallback(() => {
    setHistory((h) => {
      if (h.length === 0) return h;
      const previous = h[h.length - 1];
      setDesignDocument((curr) => {
        if (curr) setFuture((f) => [curr, ...f.slice(0, 39)]);
        return previous;
      });
      setDirty(true);
      return h.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const next = f[0];
      setDesignDocument((curr) => {
        if (curr) setHistory((h) => [...h.slice(-39), curr]);
        return next;
      });
      setDirty(true);
      return f.slice(1);
    });
  }, []);

  const handleDeleteElement = useCallback(
    (id) => {
      if (!designDocument) return;
      commitDoc({
        ...designDocument,
        elements: designDocument.elements.filter((el) => el.id !== id),
      });
      if (selectedId === id) setSelectedId(null);
    },
    [designDocument, commitDoc, selectedId]
  );

  useEffect(() => {
    const onKeyDown = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId && !previewMode) {
        e.preventDefault();
        handleDeleteElement(selectedId);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, handleDeleteElement, selectedId, previewMode]);

  const handleAddElement = (item, position = { x: 48, y: 120 }) => {
    if (!designDocument) return;
    const newEl = {
      id: createElementId(item.type),
      type: item.type,
      flowMode: item.flowMode || 'fixed',
      repeatOnEveryPage: Boolean(item.repeatOnEveryPage),
      position,
      size: { ...(item.size || { width: 200, height: 24 }) },
      locked: false,
      visible: true,
      zIndex: designDocument.elements.length + 1,
      label: item.label || '',
      content: item.content || '',
      binding: item.binding ? { ...item.binding } : undefined,
      style: { fontFamily: 'NotoRegular', ...(item.style || {}) },
      tableConfig: item.tableConfig ? { ...item.tableConfig } : undefined,
    };
    commitDoc({
      ...designDocument,
      elements: [...designDocument.elements, newEl],
    });
    setSelectedId(newEl.id);
  };

  const handleUpdatePosition = (id, position) => {
    setDesignDocument((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        elements: prev.elements.map((el) => (el.id === id ? { ...el, position } : el)),
      };
    });
    setDirty(true);
  };

  const handleUpdateSize = (id, size) => {
    setDesignDocument((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        elements: prev.elements.map((el) => (el.id === id ? { ...el, size } : el)),
      };
    });
    setDirty(true);
  };

  const handleUpdateProps = (id, patch) => {
    if (!designDocument) return;
    commitDoc({
      ...designDocument,
      elements: designDocument.elements.map((el) => (el.id === id ? { ...el, ...patch } : el)),
    });
  };

  const handleDuplicateElement = (id) => {
    if (!designDocument) return;
    const orig = designDocument.elements.find((el) => el.id === id);
    if (!orig) return;
    const copy = {
      ...orig,
      id: createElementId(orig.type),
      position: { x: orig.position.x + 16, y: orig.position.y + 16 },
      zIndex: designDocument.elements.length + 1,
    };
    commitDoc({
      ...designDocument,
      elements: [...designDocument.elements, copy],
    });
    setSelectedId(copy.id);
  };

  const handleMoveLayer = (id, dir) => {
    if (!designDocument) return;
    const idx = designDocument.elements.findIndex((el) => el.id === id);
    const nextIdx = idx + dir;
    if (idx < 0 || nextIdx < 0 || nextIdx >= designDocument.elements.length) return;
    const copy = [...designDocument.elements];
    const [moved] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, moved);
    commitDoc({
      ...designDocument,
      elements: copy.map((el, i) => ({ ...el, zIndex: i + 1 })),
    });
  };

  const handleSave = async (overrides = {}) => {
    if (!template || !designDocument) return;
    setErrorMsg('');
    setStatusMsg('');
    try {
      let targetId = template.id;
      if (template.isBuiltIn) {
        const duplicated = await duplicateMutation.mutateAsync(template.id);
        targetId = duplicated.id;
      }
      await updateMutation.mutateAsync({
        templateId: targetId,
        payload: {
          name: name.trim() || template.name,
          primaryColor,
          isActive: overrides.isActive ?? isActive,
          isDefault: overrides.isDefault,
          designDocument,
        },
      });
      setDirty(false);
      setStatusMsg(template.isBuiltIn ? 'Saved as a new custom workspace template.' : 'Template design saved.');
      if (targetId !== template.id) {
        navigate(`/w/${workspaceId}/quotations/templates/${targetId}/design`, { replace: true });
      }
    } catch (err) {
      setErrorMsg(err?.response?.data?.message || err.message || 'Failed to save template');
    }
  };

  const handlePreviewRealPdf = async () => {
    if (!template || !designDocument) return;
    setErrorMsg('');
    try {
      const blob = await previewPdfMutation.mutateAsync({
        templateId: template.id,
        quotationId: sampleQuotationId || undefined,
        overrideConfig: {
          name: name.trim() || template.name,
          primaryColor,
          designDocument,
        },
      });
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      setErrorMsg(err?.response?.data?.message || err.message || 'Failed to generate PDF preview');
    }
  };

  if (isLoading || !designDocument) {
    return (
      <div className="flex h-[70vh] items-center justify-center">
        <Spinner />
      </div>
    );
  }

  if (!template) {
    return (
      <div className="mx-auto max-w-2xl p-6">
        <Alert variant="error" title="Template not found">
          The requested quotation template could not be found in this workspace.
        </Alert>
      </div>
    );
  }

  const selectedElement = designDocument.elements.find((el) => el.id === selectedId) || null;
  const quotationFields = crmConfig?.quotationFields || [];
  const quotationsList = quotesData?.items || [];

  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col overflow-hidden bg-slate-50">
      {/* Top Toolbar */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2.5">
        <div className="flex items-center gap-3">
          <Link
            to={`/w/${workspaceId}/quotations/templates`}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Templates
          </Link>

          <input
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setDirty(true);
            }}
            className="w-48 rounded-lg border border-slate-200 px-2.5 py-1 text-sm font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
          />

          {template.isBuiltIn && (
            <Badge variant="neutral">Built-in (saves as custom copy)</Badge>
          )}
          {dirty && <Badge variant="warning">Unsaved changes</Badge>}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <select
            value={designDocument.page?.orientation || 'portrait'}
            onChange={(e) =>
              commitDoc({
                ...designDocument,
                page: { ...designDocument.page, orientation: e.target.value },
              })
            }
            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700"
          >
            <option value="portrait">A4 Portrait</option>
            <option value="landscape">A4 Landscape</option>
          </select>

          <input
            type="color"
            title="Brand Accent Color"
            value={primaryColor}
            onChange={(e) => {
              setPrimaryColor(e.target.value);
              setDirty(true);
            }}
            className="h-7 w-7 cursor-pointer rounded border border-slate-200 p-0.5"
          />

          <Button type="button" size="sm" variant="ghost" disabled={history.length === 0} onClick={handleUndo} title="Undo (Ctrl+Z)">
            <Undo2 className="h-3.5 w-3.5" />
          </Button>
          <Button type="button" size="sm" variant="ghost" disabled={future.length === 0} onClick={handleRedo} title="Redo (Ctrl+Y)">
            <Redo2 className="h-3.5 w-3.5" />
          </Button>

          <Button
            type="button"
            size="sm"
            variant={showGrid ? 'secondary' : 'ghost'}
            onClick={() => {
              setShowGrid((v) => !v);
              setSnapToGrid((v) => !v);
            }}
            title="Toggle Grid & Snap"
          >
            <Grid className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant={showRulers ? 'secondary' : 'ghost'}
            onClick={() => setShowRulers((v) => !v)}
            title="Toggle Rulers"
          >
            <Ruler className="h-3.5 w-3.5" />
          </Button>

          <select
            value={String(zoom)}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700"
          >
            <option value="0.7">70%</option>
            <option value="0.85">85%</option>
            <option value="0.95">Fit (95%)</option>
            <option value="1.15">115%</option>
          </select>

          <select
            value={sampleQuotationId}
            onChange={(e) => setSampleQuotationId(e.target.value)}
            className="max-w-44 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700"
          >
            <option value="">Sample Quotation Data</option>
            {quotationsList.map((q) => (
              <option key={q.id} value={q.id}>
                {q.quotationNumber} — {q.title}
              </option>
            ))}
          </select>

          <Button
            type="button"
            size="sm"
            variant={previewMode ? 'primary' : 'secondary'}
            onClick={() => setPreviewMode((v) => !v)}
          >
            <Eye className="h-3.5 w-3.5" />
            {previewMode ? 'Edit Canvas' : 'Preview'}
          </Button>

          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={previewPdfMutation.isPending}
            onClick={handlePreviewRealPdf}
          >
            {previewPdfMutation.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileText className="h-3.5 w-3.5" />
            )}
            Preview PDF
          </Button>

          {!template.isBuiltIn && !template.isDefault && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => handleSave({ isDefault: true, isActive: true })}
            >
              <Star className="h-3.5 w-3.5" />
              Set Default
            </Button>
          )}

          <Button
            type="button"
            size="sm"
            disabled={updateMutation.isPending || duplicateMutation.isPending}
            onClick={() => handleSave({ isActive: true })}
          >
            {updateMutation.isPending || duplicateMutation.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            Save
          </Button>
        </div>
      </header>

      {(statusMsg || errorMsg) && (
        <div className="border-b border-slate-200 bg-white px-4 py-1.5">
          {errorMsg && <p className="text-xs text-red-600">{errorMsg}</p>}
          {statusMsg && (
            <p className="flex items-center gap-1 text-xs text-emerald-700">
              <Check className="h-3.5 w-3.5" />
              {statusMsg}
            </p>
          )}
        </div>
      )}

      {/* Three-panel Workspace */}
      <div className="flex min-h-0 flex-1">
        {!previewMode && (
          <TemplateElementsPanel
            elements={designDocument.elements}
            selectedId={selectedId}
            quotationFields={quotationFields}
            onAddElement={(item) => handleAddElement(item)}
            onSelectElement={setSelectedId}
            onToggleLock={(id) => {
              const el = designDocument.elements.find((x) => x.id === id);
              if (el) handleUpdateProps(id, { locked: !el.locked });
            }}
            onToggleVisible={(id) => {
              const el = designDocument.elements.find((x) => x.id === id);
              if (el) handleUpdateProps(id, { visible: el.visible === false });
            }}
            onMoveLayer={handleMoveLayer}
            onDuplicateElement={handleDuplicateElement}
            onDeleteElement={handleDeleteElement}
          />
        )}

        <TemplateCanvas
          designDocument={designDocument}
          template={{ ...template, name, primaryColor }}
          workspaceName={workspace?.name}
          quotationFields={quotationFields}
          previewQuotation={selectedQuoteDetails || null}
          selectedId={selectedId}
          zoom={zoom}
          showGrid={showGrid}
          showRulers={showRulers}
          snapToGrid={snapToGrid}
          previewMode={previewMode}
          onSelectElement={setSelectedId}
          onDropNewElement={handleAddElement}
          onUpdateElementPosition={handleUpdatePosition}
          onUpdateElementSize={handleUpdateSize}
        />

        {!previewMode && (
          <TemplatePropertiesPanel
            element={selectedElement}
            quotationFields={quotationFields}
            onChange={handleUpdateProps}
            onDuplicate={handleDuplicateElement}
            onDelete={handleDeleteElement}
          />
        )}
      </div>
    </div>
  );
}
