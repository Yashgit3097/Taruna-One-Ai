import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FlaskConical,
  Loader2,
  Pause,
  Play,
  Redo2,
  Save,
  ShieldCheck,
  Undo2,
  X,
} from 'lucide-react';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { Spinner } from '../../../components/feedback/Spinner.jsx';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { WorkflowCanvas } from '../components/WorkflowCanvas.jsx';
import { WorkflowNodeInspector } from '../components/WorkflowNodeInspector.jsx';
import { WorkflowNodesPanel } from '../components/WorkflowNodesPanel.jsx';
import {
  useDryRunWorkflow,
  usePauseWorkflow,
  usePublishWorkflow,
  useUpdateAutomationRule,
  useValidateWorkflow,
  useWorkflowRule,
} from '../hooks/useAutomation.js';
import { buildStarterWorkflowDefinition } from '../utils/workflowNodeCatalog.js';

function createNodeId(kind) {
  return `n_${kind.toLowerCase()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function WorkflowBuilderPage() {
  const { workspaceId, ruleId } = useParams();
  const { workspace } = useOutletContext() || {};
  const canManage = (workspace?.membership?.permissions || []).includes('automation.manage');

  const { data: rule, isLoading, error } = useWorkflowRule(workspaceId, ruleId);
  const updateMutation = useUpdateAutomationRule(workspaceId);
  const validateMutation = useValidateWorkflow(workspaceId, ruleId);
  const dryRunMutation = useDryRunWorkflow(workspaceId, ruleId);
  const publishMutation = usePublishWorkflow(workspaceId);
  const pauseMutation = usePauseWorkflow(workspaceId);

  const [name, setName] = useState('');
  const [definition, setDefinition] = useState(null);
  const [history, setHistory] = useState([]);
  const [future, setFuture] = useState([]);
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [zoom, setZoom] = useState(0.95);
  const [dirty, setDirty] = useState(false);
  const [validationReport, setValidationReport] = useState(null);
  const [dryRunResult, setDryRunResult] = useState(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const initRef = useRef(null);

  useEffect(() => {
    if (!rule || initRef.current === rule.id) return;
    initRef.current = rule.id;
    setName(rule.name || 'CRM Workflow');
    setDefinition(
      rule.workflowDefinition?.nodes?.length
        ? rule.workflowDefinition
        : buildStarterWorkflowDefinition(rule.triggerType || 'LEAD_CREATED')
    );
    setHistory([]);
    setFuture([]);
    setDirty(false);
  }, [rule]);

  const commitDef = useCallback((nextDef) => {
    setDefinition((prev) => {
      if (prev) {
        setHistory((h) => [...h.slice(-39), prev]);
        setFuture([]);
      }
      return nextDef;
    });
    setDirty(true);
  }, []);

  const handleUndo = useCallback(() => {
    setHistory((h) => {
      if (h.length === 0) return h;
      const prev = h[h.length - 1];
      setDefinition((curr) => {
        if (curr) setFuture((f) => [curr, ...f.slice(0, 39)]);
        return prev;
      });
      setDirty(true);
      return h.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const next = f[0];
      setDefinition((curr) => {
        if (curr) setHistory((h) => [...h.slice(-39), curr]);
        return next;
      });
      setDirty(true);
      return f.slice(1);
    });
  }, []);

  const handleAddNode = (item, position = { x: 260, y: 180 }) => {
    if (!definition) return;
    const newNode = {
      id: createNodeId(item.kind),
      kind: item.kind,
      subtype: item.subtype,
      label: item.label,
      position,
      config: { ...(item.config || {}) },
    };
    commitDef({
      ...definition,
      nodes: [...definition.nodes, newNode],
    });
    setSelectedNodeId(newNode.id);
  };

  const handleMoveNode = (nodeId, position) => {
    setDefinition((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        nodes: prev.nodes.map((n) => (n.id === nodeId ? { ...n, position } : n)),
      };
    });
    setDirty(true);
  };

  const handleUpdateNode = (nodeId, patch) => {
    if (!definition) return;
    commitDef({
      ...definition,
      nodes: definition.nodes.map((n) => (n.id === nodeId ? { ...n, ...patch } : n)),
    });
  };

  const handleDeleteNode = (nodeId) => {
    if (!definition) return;
    commitDef({
      ...definition,
      nodes: definition.nodes.filter((n) => n.id !== nodeId),
      edges: definition.edges.filter((e) => e.source !== nodeId && e.target !== nodeId),
    });
    if (selectedNodeId === nodeId) setSelectedNodeId(null);
  };

  const handleConnectNodes = (source, target, sourceHandle = 'next') => {
    if (!definition) return;
    const filtered = definition.edges.filter(
      (e) => !(e.source === source && (e.sourceHandle || 'next') === sourceHandle)
    );
    commitDef({
      ...definition,
      edges: [
        ...filtered,
        { id: `e_${Date.now().toString(36)}`, source, target, sourceHandle },
      ],
    });
  };

  const handleDeleteEdge = (edgeId) => {
    if (!definition) return;
    commitDef({
      ...definition,
      edges: definition.edges.filter((e) => e.id !== edgeId),
    });
  };

  const handleSave = async () => {
    if (!rule || !definition) return;
    setErrorMsg('');
    setStatusMsg('');
    try {
      await updateMutation.mutateAsync({
        ruleId: rule.id,
        payload: { name: name.trim() || rule.name, workflowDefinition: definition },
      });
      setDirty(false);
      setStatusMsg('Workflow saved.');
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to save workflow');
    }
  };

  const handleValidate = async () => {
    if (!definition) return;
    setErrorMsg('');
    const res = await validateMutation.mutateAsync(definition);
    setValidationReport(res);
  };

  const handleDryRun = async () => {
    if (!definition) return;
    setErrorMsg('');
    const res = await dryRunMutation.mutateAsync({
      workflowDefinition: definition,
      entityType: 'LEAD',
    });
    setDryRunResult(res);
    setValidationReport(res.validation);
  };

  const handlePublish = async () => {
    if (!rule || !definition) return;
    setErrorMsg('');
    setStatusMsg('');
    try {
      if (dirty) {
        await updateMutation.mutateAsync({
          ruleId: rule.id,
          payload: { name: name.trim() || rule.name, workflowDefinition: definition },
        });
        setDirty(false);
      }
      const updated = await publishMutation.mutateAsync(rule.id);
      setStatusMsg(`Published v${updated.version} (ACTIVE).`);
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to publish workflow');
    }
  };

  if (isLoading || !definition) {
    return (
      <div className="flex h-[70vh] items-center justify-center">
        <Spinner />
      </div>
    );
  }

  if (error || !rule) {
    return (
      <div className="mx-auto max-w-2xl p-6">
        <Alert variant="error">Workflow not found in this workspace.</Alert>
      </div>
    );
  }

  const selectedNode = definition.nodes.find((n) => n.id === selectedNodeId) || null;

  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col overflow-hidden bg-slate-50">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <Link
            to={`/w/${workspaceId}/automation`}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Workflows
          </Link>
          <input
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setDirty(true);
            }}
            className="w-52 rounded-lg border border-slate-200 px-2.5 py-1 text-sm font-semibold text-slate-900"
          />
          <Badge tone={rule.workflowStatus === 'ACTIVE' ? 'success' : 'neutral'}>
            {rule.workflowStatus || 'ACTIVE'} · v{rule.version || 1}
          </Badge>
          {dirty && <Badge tone="warning">Unsaved</Badge>}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button type="button" size="sm" variant="ghost" disabled={history.length === 0} onClick={handleUndo}>
            <Undo2 className="h-3.5 w-3.5" />
          </Button>
          <Button type="button" size="sm" variant="ghost" disabled={future.length === 0} onClick={handleRedo}>
            <Redo2 className="h-3.5 w-3.5" />
          </Button>
          <select
            value={String(zoom)}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
          >
            <option value="0.75">75%</option>
            <option value="0.95">95%</option>
            <option value="1.15">115%</option>
          </select>

          <Button type="button" size="sm" variant="secondary" onClick={handleValidate}>
            <ShieldCheck className="h-3.5 w-3.5" />
            Validate
          </Button>
          <Button type="button" size="sm" variant="secondary" onClick={handleDryRun}>
            <FlaskConical className="h-3.5 w-3.5" />
            Test (Dry Run)
          </Button>

          {canManage && (
            <>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={updateMutation.isPending}
                onClick={handleSave}
              >
                <Save className="h-3.5 w-3.5" />
                Save
              </Button>
              {rule.workflowStatus === 'ACTIVE' && (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => pauseMutation.mutate(rule.id)}
                >
                  <Pause className="h-3.5 w-3.5" />
                  Pause
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                disabled={publishMutation.isPending}
                onClick={handlePublish}
              >
                {publishMutation.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
                Publish
              </Button>
            </>
          )}
        </div>
      </header>

      {(statusMsg || errorMsg || validationReport) && (
        <div className="border-b border-slate-200 bg-white px-4 py-2 space-y-1">
          {errorMsg && <p className="text-xs text-red-600">{errorMsg}</p>}
          {statusMsg && (
            <p className="flex items-center gap-1 text-xs text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {statusMsg}
            </p>
          )}
          {validationReport && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                {validationReport.valid ? (
                  <span className="flex items-center gap-1 font-medium text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Workflow graph is valid.
                  </span>
                ) : (
                  <span className="flex items-center gap-1 font-medium text-red-600">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {validationReport.errors.join(' · ')}
                  </span>
                )}
                {validationReport.warnings?.length > 0 && (
                  <span className="text-amber-700">
                    Warnings: {validationReport.warnings.join(' · ')}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setValidationReport(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {dryRunResult && (
        <div className="border-b border-slate-200 bg-slate-900 px-4 py-2.5 text-xs text-white">
          <div className="flex items-center justify-between">
            <span className="font-semibold">Dry Run Simulation Trace (Read-Only)</span>
            <button type="button" onClick={() => setDryRunResult(null)} className="text-slate-300 hover:text-white">
              Close
            </button>
          </div>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {(dryRunResult.steps || []).map((s, idx) => (
              <span key={idx} className="rounded bg-white/10 px-2 py-1">
                {idx + 1}. {s.label || s.kind} → <strong>{s.outcome}</strong>
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        <WorkflowNodesPanel onAddNode={(item) => handleAddNode(item)} />
        <WorkflowCanvas
          definition={definition}
          selectedNodeId={selectedNodeId}
          zoom={zoom}
          onSelectNode={setSelectedNodeId}
          onDropNewNode={handleAddNode}
          onMoveNode={handleMoveNode}
          onConnectNodes={handleConnectNodes}
          onDeleteEdge={handleDeleteEdge}
        />
        <WorkflowNodeInspector
          workspaceId={workspaceId}
          node={selectedNode}
          onChange={handleUpdateNode}
          onDelete={handleDeleteNode}
        />
      </div>
    </div>
  );
}
