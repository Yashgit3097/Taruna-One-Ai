import React, { useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { Copy, GitBranch, History, Play, Plus, Power, RotateCcw, Trash2, Zap } from 'lucide-react';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { EmptyState } from '../../../components/feedback/EmptyState.jsx';
import { Spinner } from '../../../components/feedback/Spinner.jsx';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Card } from '../../../components/ui/Card.jsx';
import { formatDateTime } from '../../../utils/formatters.js';
import {
  useAutomationRules,
  useAutomationRuleTemplates,
  useCreateAutomationRule,
  useDeleteAutomationRule,
  useDuplicateWorkflow,
  useRetryExecution,
  useRuleExecutions,
  useRunAutomationNow,
  useUpdateAutomationRule,
  useWorkflowTemplates,
} from '../hooks/useAutomation.js';
import { buildStarterWorkflowDefinition } from '../utils/workflowNodeCatalog.js';

export function AutomationRulesPage() {
  const { workspaceId } = useParams();
  const navigate = useNavigate();
  const { workspace } = useOutletContext() || {};
  const permissions = workspace?.membership?.permissions || [];
  const canManage = permissions.includes('automation.manage');

  const { data: templates = [], isLoading: loadingTpls } = useAutomationRuleTemplates(workspaceId);
  const { data: wfTemplates = [] } = useWorkflowTemplates(workspaceId);
  const { data: rules = [], isLoading: loadingRules } = useAutomationRules(workspaceId);
  const createMutation = useCreateAutomationRule(workspaceId);
  const updateMutation = useUpdateAutomationRule(workspaceId);
  const deleteMutation = useDeleteAutomationRule(workspaceId);
  const duplicateMutation = useDuplicateWorkflow(workspaceId);
  const retryMutation = useRetryExecution(workspaceId);
  const runNowMutation = useRunAutomationNow(workspaceId);

  const [selectedRuleId, setSelectedRuleId] = useState(null);
  const { data: executions = [], isLoading: loadingExecs } = useRuleExecutions(
    workspaceId,
    selectedRuleId
  );
  const [feedback, setFeedback] = useState('');

  const handleCreateBlankWorkflow = async () => {
    const created = await createMutation.mutateAsync({
      name: 'New CRM Workflow',
      triggerType: 'LEAD_CREATED',
      workflowStatus: 'DRAFT',
      workflowDefinition: buildStarterWorkflowDefinition('LEAD_CREATED'),
    });
    navigate(`/w/${workspaceId}/automation/${created.id}/builder`);
  };

  const handleUseWorkflowTemplate = async (tpl) => {
    const created = await createMutation.mutateAsync({
      templateKey: tpl.templateKey,
      name: tpl.name,
      description: tpl.description,
      triggerType: tpl.triggerType,
      workflowStatus: 'DRAFT',
      workflowDefinition: tpl.workflowDefinition,
    });
    navigate(`/w/${workspaceId}/automation/${created.id}/builder`);
  };

  const handleEnableTemplate = async (tpl) => {
    setFeedback('');
    await createMutation.mutateAsync({
      templateKey: tpl.templateKey,
      name: tpl.name,
      description: tpl.description,
      triggerType: tpl.triggerType,
      conditions: tpl.conditions || {},
      actions: tpl.actions || [],
      configuration: tpl.configuration || {},
      isActive: true,
    });
    setFeedback(`Enabled rule "${tpl.name}".`);
  };

  const handleRunNow = async () => {
    setFeedback('');
    const res = await runNowMutation.mutateAsync();
    setFeedback(`Scheduled automation check completed (${res.executions || 0} rule evaluations).`);
  };

  if (loadingTpls || loadingRules) {
    return (
      <div className="flex justify-center py-12">
        <Spinner />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            CRM Automation Rules
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Configure safe, idempotent follow-up reminders and lead/quotation triggers.
          </p>
        </div>

        {canManage && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              disabled={runNowMutation.isPending}
              onClick={handleRunNow}
            >
              <Play className="h-4 w-4" />
              Run Scheduled Check
            </Button>
            <Button
              disabled={createMutation.isPending}
              onClick={handleCreateBlankWorkflow}
            >
              <GitBranch className="h-4 w-4" />
              New Visual Workflow
            </Button>
          </div>
        )}
      </div>

      {feedback && <Alert variant="success">{feedback}</Alert>}

      {/* Active Workspace Rules */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
          Workspace Rules ({rules.length})
        </h2>

        {rules.length === 0 ? (
          <EmptyState
            icon={Zap}
            title="No automation rules configured yet"
            description="Enable one of the built-in templates below to automate follow-up tasks and alerts."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {rules.map((rule) => (
              <Card key={rule.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-slate-900">{rule.name}</h3>
                      <Badge tone={rule.workflowStatus === 'ACTIVE' && rule.isActive ? 'success' : 'neutral'}>
                        {rule.workflowStatus || (rule.isActive ? 'ACTIVE' : 'PAUSED')} · v{rule.version || 1}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{rule.description}</p>
                  </div>
                  <Badge tone="neutral">{rule.triggerType}</Badge>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      setSelectedRuleId((cur) => (cur === rule.id ? null : rule.id))
                    }
                  >
                    <History className="h-3.5 w-3.5" />
                    {selectedRuleId === rule.id ? 'Hide History' : 'Execution History'}
                  </Button>

                  {canManage && (
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/w/${workspaceId}/automation/${rule.id}/builder`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-900 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                      >
                        <GitBranch className="h-3.5 w-3.5" />
                        Visual Builder
                      </Link>
                      <Button
                        size="sm"
                        variant="ghost"
                        title="Duplicate"
                        onClick={() => duplicateMutation.mutate(rule.id)}
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={updateMutation.isPending}
                        onClick={() =>
                          updateMutation.mutate({
                            ruleId: rule.id,
                            payload: { isActive: !rule.isActive },
                          })
                        }
                      >
                        <Power className="h-3.5 w-3.5" />
                        {rule.isActive ? 'Disable' : 'Enable'}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-red-600 hover:bg-red-50"
                        disabled={deleteMutation.isPending}
                        onClick={() => deleteMutation.mutate(rule.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  )}
                </div>

                {selectedRuleId === rule.id && (
                  <div className="rounded-lg bg-slate-50 p-3 space-y-2">
                    <p className="text-xs font-semibold text-slate-700">Recent Executions</p>
                    {loadingExecs ? (
                      <p className="text-xs text-slate-500">Loading...</p>
                    ) : executions.length === 0 ? (
                      <p className="text-xs text-slate-500">No executions recorded yet.</p>
                    ) : (
                      <div className="space-y-1.5 max-h-48 overflow-y-auto">
                        {executions.map((ex) => (
                          <div
                            key={ex.id}
                            className="flex items-center justify-between gap-2 rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                          >
                            <span className="font-medium text-slate-800">
                              {ex.entityType} · {ex.status} (v{ex.workflowVersion || 1})
                            </span>
                            <div className="flex items-center gap-2">
                              <span className="text-slate-500">{formatDateTime(ex.executedAt)}</span>
                              {canManage && ex.status === 'FAILED' && (
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => retryMutation.mutate(ex.id)}
                                >
                                  <RotateCcw className="h-3 w-3" />
                                  Retry
                                </Button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Visual Workflow Templates */}
      {canManage && wfTemplates.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
            Visual Workflow Templates
          </h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
            {wfTemplates.map((tpl) => (
              <Card key={tpl.templateKey} className="p-4 flex flex-col justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">{tpl.name}</h3>
                  <p className="mt-1 text-xs text-slate-600">{tpl.description}</p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={createMutation.isPending}
                  onClick={() => handleUseWorkflowTemplate(tpl)}
                >
                  <GitBranch className="h-3.5 w-3.5" />
                  Open in Builder
                </Button>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Built-in Templates */}
      {canManage && (
        <div className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
            Built-in Automation Templates
          </h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {templates.map((tpl) => {
              const alreadyAdded = rules.some((r) => r.templateKey === tpl.templateKey);
              return (
                <Card key={tpl.templateKey} className="p-4 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-slate-900">{tpl.name}</h3>
                      <Badge tone="neutral">{tpl.triggerType}</Badge>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-600">{tpl.description}</p>
                  </div>
                  <Button
                    size="sm"
                    variant={alreadyAdded ? 'secondary' : 'primary'}
                    disabled={createMutation.isPending}
                    onClick={() => handleEnableTemplate(tpl)}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {alreadyAdded ? 'Add Another Copy' : 'Enable Rule'}
                  </Button>
                </Card>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
