import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ExternalLink, ShieldAlert, XCircle } from 'lucide-react';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import {
  useCancelAIActionMutation,
  useConfirmAIActionMutation,
} from '../hooks/useAI.js';
import { AIQuotationPreviewCard } from './AIQuotationPreviewCard.jsx';

const STATUS_BADGE = {
  PENDING: { label: 'Awaiting Confirmation', tone: 'warning' },
  EXECUTING: { label: 'Executing', tone: 'brand' },
  EXECUTED: { label: 'Executed', tone: 'success' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral' },
  EXPIRED: { label: 'Expired', tone: 'danger' },
  FAILED: { label: 'Failed', tone: 'danger' },
};

function getEntityLink(workspaceId, resultData) {
  if (!resultData?.entityId) return null;
  if (resultData.entityType === 'TASK') return `/w/${workspaceId}/tasks/${resultData.entityId}`;
  if (resultData.entityType === 'LEAD') return `/w/${workspaceId}/leads/${resultData.entityId}`;
  if (resultData.entityType === 'CONTACT') return `/w/${workspaceId}/contacts/${resultData.entityId}`;
  if (resultData.entityType === 'QUOTATION') return `/w/${workspaceId}/quotations/${resultData.entityId}`;
  return null;
}

export function AIActionCard({ workspaceId, userId, conversationId, action, onEditDraft }) {
  const confirmMutation = useConfirmAIActionMutation(workspaceId, userId, conversationId);
  const cancelMutation = useCancelAIActionMutation(workspaceId, userId, conversationId);

  if (action.actionType === 'create_quotation') {
    return (
      <AIQuotationPreviewCard
        workspaceId={workspaceId}
        userId={userId}
        conversationId={conversationId}
        action={action}
        onEditDraft={onEditDraft}
      />
    );
  }

  const badge = STATUS_BADGE[action.status] || STATUS_BADGE.PENDING;
  const fields = action.previewData?.fields || {};
  const entityLink = getEntityLink(workspaceId, action.resultData);

  return (
    <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-slate-700" />
          <span className="font-semibold text-slate-900">
            {action.previewData?.summary || action.actionType}
          </span>
        </div>
        <Badge tone={badge.tone}>{badge.label}</Badge>
      </div>

      {Object.keys(fields).length > 0 && (
        <dl className="mt-3 grid grid-cols-1 gap-1.5 rounded-lg border border-slate-200 bg-white p-3 text-xs sm:grid-cols-2">
          {Object.entries(fields).map(([k, v]) => (
            <div key={k} className="flex justify-between gap-2">
              <dt className="text-slate-500">{k}</dt>
              <dd className="truncate font-medium text-slate-900">{String(v)}</dd>
            </div>
          ))}
        </dl>
      )}

      {(confirmMutation.error || cancelMutation.error || action.errorMessage) && (
        <Alert variant="error" className="mt-3">
          {confirmMutation.error?.message || cancelMutation.error?.message || action.errorMessage}
        </Alert>
      )}

      {action.status === 'EXECUTED' && (
        <div className="mt-3 flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <CheckCircle2 className="h-4 w-4" />
            {action.resultData?.message || 'Action completed.'}
          </span>
          {entityLink && (
            <Link
              to={entityLink}
              className="inline-flex items-center gap-1 font-semibold underline"
            >
              Open <ExternalLink className="h-3 w-3" />
            </Link>
          )}
        </div>
      )}

      {action.status === 'CANCELLED' && (
        <p className="mt-2 inline-flex items-center gap-1 text-xs text-slate-500">
          <XCircle className="h-3.5 w-3.5" /> Cancelled by user. No changes were made.
        </p>
      )}

      {action.status === 'PENDING' && (
        <div className="mt-3 flex items-center justify-end gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={confirmMutation.isPending || cancelMutation.isPending}
            onClick={() => cancelMutation.mutate(action.id)}
          >
            Cancel
          </Button>
          <Button
            size="sm"
            loading={confirmMutation.isPending}
            disabled={cancelMutation.isPending}
            onClick={() => confirmMutation.mutate(action.id)}
          >
            Confirm
          </Button>
        </div>
      )}
    </div>
  );
}
