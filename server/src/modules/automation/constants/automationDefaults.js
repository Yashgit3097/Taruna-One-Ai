export const AUTOMATION_TRIGGERS = Object.freeze([
  'LEAD_CREATED',
  'LEAD_STAGE_CHANGED',
  'LEAD_INACTIVE',
  'TASK_DUE',
  'TASK_OVERDUE',
  'QUOTATION_SENT',
  'QUOTATION_VIEWED',
  'QUOTATION_EXPIRING',
  'QUOTATION_NO_RESPONSE',
  'CUSTOMER_RENEWAL_APPROACHING',
]);

export const AUTOMATION_ACTIONS = Object.freeze([
  'CREATE_FOLLOW_UP_TASK',
  'CREATE_INTERNAL_NOTIFICATION',
  'NOTIFY_ASSIGNED_EMPLOYEE',
  'NOTIFY_MANAGER',
  'SUGGEST_NEXT_ACTION',
  'ESCALATE_OVERDUE_FOLLOW_UP',
]);

export const MEANINGFUL_ACTIVITY_TYPES = new Set([
  'CALL',
  'MEETING',
  'EMAIL',
  'FOLLOW_UP',
  'NOTE',
  'NOTE_ADDED',
  'TASK_COMPLETED',
  'QUOTATION_SENT',
  'QUOTATION_VIEWED',
  'QUOTATION_NEGOTIATION',
  'QUOTATION_ACCEPTED',
  'CONTACTED',
]);

export const DEFAULT_AUTOMATION_CONFIG = Object.freeze({
  staleLeadDays: 7,
  newLeadGraceDays: 2,
  quotationNoResponseDays: 3,
  renewalLookaheadDays: 30,
  renewalDateFieldKey: null,
  allowOverdueEscalation: false,
  scoringWeights: {
    overdueTask: 18,
    staleInteraction: 22,
    awaitingQuote: 20,
    highPriority: 15,
    mediumPriority: 8,
    pendingTask: 5,
    highValueLead: 10,
  },
  priorityThresholds: {
    high: 45,
    medium: 20,
  },
});

export function mergeAutomationConfig(raw = {}) {
  return {
    ...DEFAULT_AUTOMATION_CONFIG,
    ...(raw || {}),
    scoringWeights: {
      ...DEFAULT_AUTOMATION_CONFIG.scoringWeights,
      ...(raw?.scoringWeights || {}),
    },
    priorityThresholds: {
      ...DEFAULT_AUTOMATION_CONFIG.priorityThresholds,
      ...(raw?.priorityThresholds || {}),
    },
  };
}

export const BUILT_IN_AUTOMATION_TEMPLATES = Object.freeze([
  {
    templateKey: 'new_lead_first_follow_up',
    name: 'New Lead First Follow-up',
    description: 'Automatically schedule a first follow-up task when a new lead is created without an open task.',
    triggerType: 'LEAD_CREATED',
    conditions: { requireNoOpenTask: true },
    actions: [{ type: 'CREATE_FOLLOW_UP_TASK', taskType: 'FOLLOW_UP', priority: 'MEDIUM', dueInDays: 1 }],
    configuration: { dueInDays: 1, taskType: 'FOLLOW_UP', priority: 'MEDIUM', assignTo: 'LEAD_OWNER' },
  },
  {
    templateKey: 'stale_lead_reminder',
    name: 'Stale Lead Reminder',
    description: 'Notify the lead owner when an active lead has no meaningful customer interaction for the configured inactivity period.',
    triggerType: 'LEAD_INACTIVE',
    conditions: { excludeClosedStages: true },
    actions: [{ type: 'NOTIFY_ASSIGNED_EMPLOYEE' }],
    configuration: { inactiveDays: 7, taskType: 'FOLLOW_UP', priority: 'HIGH' },
  },
  {
    templateKey: 'overdue_follow_up_alert',
    name: 'Overdue Follow-up Alert',
    description: 'Notify the assigned employee when a follow-up task becomes overdue.',
    triggerType: 'TASK_OVERDUE',
    conditions: {},
    actions: [{ type: 'NOTIFY_ASSIGNED_EMPLOYEE' }],
    configuration: { escalateToManager: false },
  },
  {
    templateKey: 'quotation_sent_follow_up',
    name: 'Quotation Sent Follow-up',
    description: 'Schedule a follow-up task after a quotation is successfully submitted via email.',
    triggerType: 'QUOTATION_SENT',
    conditions: { requireNoOpenTask: true },
    actions: [{ type: 'CREATE_FOLLOW_UP_TASK', taskType: 'FOLLOW_UP', priority: 'MEDIUM', dueInDays: 3 }],
    configuration: { dueInDays: 3, taskType: 'FOLLOW_UP', priority: 'MEDIUM' },
  },
  {
    templateKey: 'quotation_no_response_alert',
    name: 'Quotation Awaiting Response',
    description: 'Notify the quotation owner when a sent quotation has no customer response after the configured days.',
    triggerType: 'QUOTATION_NO_RESPONSE',
    conditions: {},
    actions: [{ type: 'NOTIFY_ASSIGNED_EMPLOYEE' }],
    configuration: { noResponseDays: 3 },
  },
  {
    templateKey: 'upcoming_renewal_follow_up',
    name: 'Upcoming Customer Renewal',
    description: 'Create a renewal follow-up task when a configured renewal date field is approaching.',
    triggerType: 'CUSTOMER_RENEWAL_APPROACHING',
    conditions: {},
    actions: [{ type: 'CREATE_FOLLOW_UP_TASK', taskType: 'FOLLOW_UP', priority: 'HIGH', dueInDays: 2 }],
    configuration: { lookaheadDays: 30, taskType: 'FOLLOW_UP', priority: 'HIGH' },
  },
  {
    templateKey: 'lead_stage_next_step',
    name: 'Lead Stage Changed Next Step',
    description: 'Create a follow-up task when a lead moves into a target stage (e.g. QUALIFIED or PROPOSAL).',
    triggerType: 'LEAD_STAGE_CHANGED',
    conditions: { targetStages: ['QUALIFIED', 'PROPOSAL'] },
    actions: [{ type: 'CREATE_FOLLOW_UP_TASK', taskType: 'CALL', priority: 'MEDIUM', dueInDays: 2 }],
    configuration: { targetStages: ['QUALIFIED', 'PROPOSAL'], dueInDays: 2, taskType: 'CALL', priority: 'MEDIUM' },
  },
]);
