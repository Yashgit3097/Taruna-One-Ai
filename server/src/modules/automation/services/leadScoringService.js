import { mergeAutomationConfig } from '../constants/automationDefaults.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export const leadScoringService = {
  scoreLead({
    lead,
    lastMeaningfulAt = null,
    overdueTasks = 0,
    pendingTasks = 0,
    awaitingQuotations = 0,
    config = {},
    now = new Date(),
  }) {
    const cfg = mergeAutomationConfig(config);
    const w = cfg.scoringWeights;
    const reasons = [];
    let score = 0;

    if (overdueTasks > 0) {
      const pts = Math.min(overdueTasks, 3) * w.overdueTask;
      score += pts;
      reasons.push(
        `${overdueTasks} overdue follow-up ${overdueTasks === 1 ? 'task' : 'tasks'}`
      );
    }

    const refDate = lastMeaningfulAt ? new Date(lastMeaningfulAt) : new Date(lead.createdAt);
    const daysSinceInteraction = Math.max(
      0,
      Math.floor((now.getTime() - refDate.getTime()) / MS_PER_DAY)
    );
    const leadAgeDays = Math.max(
      0,
      Math.floor((now.getTime() - new Date(lead.createdAt).getTime()) / MS_PER_DAY)
    );

    if (daysSinceInteraction >= cfg.staleLeadDays && leadAgeDays >= cfg.newLeadGraceDays) {
      score += w.staleInteraction;
      reasons.push(`No meaningful contact for ${daysSinceInteraction} days`);
    }

    if (awaitingQuotations > 0) {
      score += w.awaitingQuote;
      reasons.push(
        awaitingQuotations === 1
          ? 'Quotation awaiting customer response'
          : `${awaitingQuotations} quotations awaiting customer response`
      );
    }

    if (lead.priority === 'HIGH') {
      score += w.highPriority;
      reasons.push('Marked as High priority lead');
    } else if (lead.priority === 'MEDIUM') {
      score += w.mediumPriority;
    }

    if (pendingTasks === 0 && overdueTasks === 0) {
      score += w.pendingTask;
      reasons.push('No upcoming follow-up task scheduled');
    }

    const estVal = Number(lead.estimatedValue || 0);
    if (Number.isFinite(estVal) && estVal >= 100000) {
      score += w.highValueLead;
      reasons.push('High estimated deal value');
    }

    if (lead.expectedCloseDate) {
      const closeDays = Math.ceil(
        (new Date(lead.expectedCloseDate).getTime() - now.getTime()) / MS_PER_DAY
      );
      if (closeDays >= 0 && closeDays <= 7) {
        score += 12;
        reasons.push(`Expected closing within ${closeDays} days`);
      }
    }

    let category = 'LOW';
    if (score >= cfg.priorityThresholds.high) category = 'HIGH';
    else if (score >= cfg.priorityThresholds.medium) category = 'MEDIUM';

    if (reasons.length === 0) {
      reasons.push('Active lead with recent activity');
    }

    return {
      score,
      category,
      reasons,
      daysSinceInteraction,
      lastMeaningfulAt: lastMeaningfulAt || null,
      calculatedAt: now.toISOString(),
    };
  },
};
