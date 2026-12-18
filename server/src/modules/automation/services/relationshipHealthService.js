import { mergeAutomationConfig } from '../constants/automationDefaults.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export const relationshipHealthService = {
  evaluateContact({
    contact,
    lastMeaningfulAt = null,
    overdueTasks = 0,
    unansweredQuotations = 0,
    upcomingRenewalDays = null,
    config = {},
    now = new Date(),
  }) {
    const cfg = mergeAutomationConfig(config);
    const reasons = [];
    let riskPoints = 0;

    if (overdueTasks > 0) {
      riskPoints += overdueTasks >= 2 ? 40 : 25;
      reasons.push(`${overdueTasks} overdue follow-up ${overdueTasks === 1 ? 'task' : 'tasks'}`);
    }

    if (unansweredQuotations > 0) {
      riskPoints += 20;
      reasons.push(
        `${unansweredQuotations} sent ${unansweredQuotations === 1 ? 'quotation' : 'quotations'} awaiting response`
      );
    }

    const refDate = lastMeaningfulAt ? new Date(lastMeaningfulAt) : new Date(contact.createdAt);
    const daysSinceInteraction = Math.max(
      0,
      Math.floor((now.getTime() - refDate.getTime()) / MS_PER_DAY)
    );
    const inactiveWindow = Math.max(cfg.staleLeadDays * 2, 14);
    if (daysSinceInteraction >= inactiveWindow) {
      riskPoints += 25;
      reasons.push(`No recorded interaction in ${daysSinceInteraction} days`);
    }

    if (upcomingRenewalDays !== null && upcomingRenewalDays <= cfg.renewalLookaheadDays) {
      riskPoints += 15;
      reasons.push(
        upcomingRenewalDays < 0
          ? `Renewal date passed ${Math.abs(upcomingRenewalDays)} days ago`
          : `Renewal approaching in ${upcomingRenewalDays} days`
      );
    }

    let status = 'HEALTHY';
    if (riskPoints >= 45) status = 'AT_RISK';
    else if (riskPoints >= 20) status = 'NEEDS_ATTENTION';

    if (reasons.length === 0) {
      reasons.push('Recent engagement and no overdue commitments');
    }

    return {
      status,
      reasons,
      daysSinceInteraction,
      overdueTasks,
      unansweredQuotations,
      lastMeaningfulAt: lastMeaningfulAt || null,
      evaluatedAt: now.toISOString(),
    };
  },
};
