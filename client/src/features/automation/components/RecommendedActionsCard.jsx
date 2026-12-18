import React, { useState } from 'react';
import { Check, CheckSquare, Sparkles, X } from 'lucide-react';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Card } from '../../../components/ui/Card.jsx';
import {
  useContactIntelligence,
  useConvertRecommendation,
  useDismissRecommendation,
  useLeadIntelligence,
} from '../hooks/useAutomation.js';

const BADGE_TONE = {
  HIGH: 'danger',
  AT_RISK: 'danger',
  MEDIUM: 'warning',
  NEEDS_ATTENTION: 'warning',
  LOW: 'neutral',
  HEALTHY: 'success',
};

export function RecommendedActionsCard({ workspaceId, entityType, entityId, canCreateTask = true }) {
  const isLead = entityType === 'LEAD';
  const leadQuery = useLeadIntelligence(workspaceId, isLead ? entityId : null);
  const contactQuery = useContactIntelligence(workspaceId, !isLead ? entityId : null);
  const dismissMutation = useDismissRecommendation(workspaceId, entityType, entityId);
  const convertMutation = useConvertRecommendation(workspaceId, entityType, entityId);

  const [reviewingKey, setReviewingKey] = useState(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [feedback, setFeedback] = useState('');

  const data = isLead ? leadQuery.data : contactQuery.data;
  const isLoading = isLead ? leadQuery.isLoading : contactQuery.isLoading;

  if (isLoading || !data) return null;

  const badgeObj = isLead ? data.priority : data.health;
  const badgeLabel = isLead
    ? `Priority: ${badgeObj.category} (${badgeObj.score})`
    : `Health: ${badgeObj.status.replace(/_/g, ' ')}`;
  const badgeTone = BADGE_TONE[isLead ? badgeObj.category : badgeObj.status] || 'neutral';
  const recommendations = data.recommendations || [];

  const handleStartReview = (rec) => {
    setReviewingKey(rec.recommendationKey);
    setDraftTitle(rec.suggestedAction);
    setFeedback('');
  };

  const handleConfirmCreate = async (rec) => {
    await convertMutation.mutateAsync({
      recommendationKey: rec.recommendationKey,
      title: draftTitle.trim() || rec.suggestedAction,
      reason: rec.reason,
      taskType: rec.activityType || 'FOLLOW_UP',
      priority: rec.priority || 'MEDIUM',
      dueAt: rec.suggestedDueAt,
    });
    setReviewingKey(null);
    setFeedback('Follow-up task created.');
  };

  return (
    <Card className="p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-slate-700" />
          <h2 className="text-sm font-semibold text-slate-900">
            AI Recommended Next Actions
          </h2>
        </div>
        <Badge tone={badgeTone}>{badgeLabel}</Badge>
      </div>

      {badgeObj.reasons?.length > 0 && (
        <ul className="space-y-1 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
          {badgeObj.reasons.map((r, i) => (
            <li key={i}>• {r}</li>
          ))}
        </ul>
      )}

      {feedback && (
        <p className="flex items-center gap-1 text-xs font-medium text-emerald-700">
          <Check className="h-3.5 w-3.5" />
          {feedback}
        </p>
      )}

      {recommendations.length === 0 ? (
        <p className="text-xs text-slate-500">
          No pending recommendations right now.
        </p>
      ) : (
        <div className="space-y-2.5">
          {recommendations.map((rec) => {
            const isReviewing = reviewingKey === rec.recommendationKey;
            return (
              <div
                key={rec.recommendationKey}
                className="rounded-lg border border-slate-200 p-3 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-900">{rec.suggestedAction}</p>
                    <p className="mt-0.5 text-xs text-slate-500">{rec.reason}</p>
                  </div>
                  <Badge tone={BADGE_TONE[rec.priority] || 'neutral'}>{rec.priority}</Badge>
                </div>

                {isReviewing ? (
                  <div className="space-y-2 rounded-md bg-slate-50 p-2.5">
                    <input
                      type="text"
                      value={draftTitle}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
                    />
                    <div className="flex justify-end gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setReviewingKey(null)}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        disabled={convertMutation.isPending}
                        onClick={() => handleConfirmCreate(rec)}
                      >
                        Confirm Task
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-end gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={dismissMutation.isPending}
                      onClick={() => dismissMutation.mutate(rec.recommendationKey)}
                    >
                      <X className="h-3.5 w-3.5" />
                      Dismiss
                    </Button>
                    {canCreateTask && (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => handleStartReview(rec)}
                      >
                        <CheckSquare className="h-3.5 w-3.5" />
                        Create Task
                      </Button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
