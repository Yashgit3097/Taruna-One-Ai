export const WORKFLOW_STATUSES = Object.freeze(['DRAFT', 'ACTIVE', 'PAUSED', 'ARCHIVED']);

export const WORKFLOW_NODE_KINDS = Object.freeze([
  'TRIGGER',
  'CONDITION',
  'ACTION',
  'WAIT',
  'END',
]);

export const WORKFLOW_ACTION_SUBTYPES = Object.freeze([
  'CREATE_FOLLOW_UP_TASK',
  'ASSIGN_LEAD',
  'CHANGE_LEAD_PRIORITY',
  'CHANGE_LEAD_STAGE',
  'CREATE_INTERNAL_NOTIFICATION',
  'NOTIFY_LEAD_OWNER',
  'NOTIFY_MANAGER',
  'ADD_CRM_ACTIVITY',
  'GENERATE_RECOMMENDATION',
]);

export const CONDITION_OPERATORS = Object.freeze([
  'equals',
  'not_equals',
  'greater_than',
  'less_than',
  'contains',
  'not_contains',
  'is_empty',
  'is_not_empty',
  'before',
  'after',
  'has_open_follow_up',
  'no_open_follow_up',
  'has_customer_response',
  'no_customer_response',
]);

export const ALLOWLISTED_CONDITION_FIELDS = Object.freeze([
  'lead.status',
  'lead.priority',
  'lead.source',
  'lead.estimatedValue',
  'lead.assignedTo',
  'contact.contactType',
  'quotation.status',
  'quotation.grandTotal',
  'task.status',
  'task.priority',
]);

export const BUILT_IN_WORKFLOW_TEMPLATES = Object.freeze([
  {
    templateKey: 'wf_new_lead_follow_up',
    name: 'New Lead Follow-up',
    description: 'When a lead is created, check if an open follow-up exists; if not, create one for the lead owner.',
    triggerType: 'LEAD_CREATED',
    workflowDefinition: {
      schemaVersion: 1,
      nodes: [
        { id: 'n_trig', kind: 'TRIGGER', subtype: 'LEAD_CREATED', label: 'Lead Created', position: { x: 80, y: 120 }, config: {} },
        { id: 'n_cond', kind: 'CONDITION', subtype: 'IF_ELSE', label: 'Has Open Follow-up?', position: { x: 340, y: 120 }, config: { logic: 'AND', rules: [{ field: 'lead.status', operator: 'no_open_follow_up', value: '' }] } },
        { id: 'n_act', kind: 'ACTION', subtype: 'CREATE_FOLLOW_UP_TASK', label: 'Create First Follow-up', position: { x: 620, y: 60 }, config: { title: 'Initial follow-up call', taskType: 'FOLLOW_UP', priority: 'MEDIUM', dueInDays: 1, assignTo: 'OWNER' } },
        { id: 'n_end_yes', kind: 'END', subtype: 'END', label: 'End Workflow', position: { x: 900, y: 60 }, config: {} },
        { id: 'n_end_no', kind: 'END', subtype: 'END', label: 'Skip (Already Scheduled)', position: { x: 620, y: 200 }, config: {} },
      ],
      edges: [
        { id: 'e1', source: 'n_trig', target: 'n_cond', sourceHandle: 'next' },
        { id: 'e2', source: 'n_cond', target: 'n_act', sourceHandle: 'yes' },
        { id: 'e3', source: 'n_cond', target: 'n_end_no', sourceHandle: 'no' },
        { id: 'e4', source: 'n_act', target: 'n_end_yes', sourceHandle: 'next' },
      ],
    },
  },
  {
    templateKey: 'wf_proposal_wait_follow_up',
    name: 'Proposal Sent 3-Day Follow-up',
    description: 'After sending a quotation, wait 3 days, check for customer response, and create a follow-up task if unanswered.',
    triggerType: 'QUOTATION_SENT',
    workflowDefinition: {
      schemaVersion: 1,
      nodes: [
        { id: 'n_trig', kind: 'TRIGGER', subtype: 'QUOTATION_SENT', label: 'Quotation Sent', position: { x: 60, y: 120 }, config: {} },
        { id: 'n_wait', kind: 'WAIT', subtype: 'WAIT_DURATION', label: 'Wait 3 Days', position: { x: 290, y: 120 }, config: { waitMode: 'DURATION', days: 3, hours: 0 } },
        { id: 'n_cond', kind: 'CONDITION', subtype: 'IF_ELSE', label: 'No Customer Response?', position: { x: 520, y: 120 }, config: { logic: 'AND', rules: [{ field: 'quotation.status', operator: 'no_customer_response', value: '' }] } },
        { id: 'n_act', kind: 'ACTION', subtype: 'CREATE_FOLLOW_UP_TASK', label: 'Follow Up on Proposal', position: { x: 780, y: 60 }, config: { title: 'Follow up on sent quotation', taskType: 'FOLLOW_UP', priority: 'HIGH', dueInDays: 1, assignTo: 'OWNER' } },
        { id: 'n_end', kind: 'END', subtype: 'END', label: 'End Workflow', position: { x: 780, y: 200 }, config: {} },
      ],
      edges: [
        { id: 'e1', source: 'n_trig', target: 'n_wait', sourceHandle: 'next' },
        { id: 'e2', source: 'n_wait', target: 'n_cond', sourceHandle: 'next' },
        { id: 'e3', source: 'n_cond', target: 'n_act', sourceHandle: 'yes' },
        { id: 'e4', source: 'n_cond', target: 'n_end', sourceHandle: 'no' },
        { id: 'e5', source: 'n_act', target: 'n_end', sourceHandle: 'next' },
      ],
    },
  },
  {
    templateKey: 'wf_high_priority_lead_alert',
    name: 'High Priority Lead Alert',
    description: 'Notify the lead owner immediately when a High priority lead enters the pipeline.',
    triggerType: 'LEAD_CREATED',
    workflowDefinition: {
      schemaVersion: 1,
      nodes: [
        { id: 'n_trig', kind: 'TRIGGER', subtype: 'LEAD_CREATED', label: 'Lead Created', position: { x: 80, y: 120 }, config: {} },
        { id: 'n_cond', kind: 'CONDITION', subtype: 'IF_ELSE', label: 'Priority is HIGH?', position: { x: 340, y: 120 }, config: { logic: 'AND', rules: [{ field: 'lead.priority', operator: 'equals', value: 'HIGH' }] } },
        { id: 'n_act', kind: 'ACTION', subtype: 'NOTIFY_LEAD_OWNER', label: 'Notify Lead Owner', position: { x: 620, y: 60 }, config: { message: 'High-priority lead assigned — please review promptly.' } },
        { id: 'n_end', kind: 'END', subtype: 'END', label: 'End Workflow', position: { x: 880, y: 120 }, config: {} },
      ],
      edges: [
        { id: 'e1', source: 'n_trig', target: 'n_cond', sourceHandle: 'next' },
        { id: 'e2', source: 'n_cond', target: 'n_act', sourceHandle: 'yes' },
        { id: 'e3', source: 'n_cond', target: 'n_end', sourceHandle: 'no' },
        { id: 'e4', source: 'n_act', target: 'n_end', sourceHandle: 'next' },
      ],
    },
  },
  {
    templateKey: 'wf_stale_lead_reminder',
    name: 'Stale Lead Reminder',
    description: 'When a lead becomes inactive, notify the lead owner and schedule a re-engagement task.',
    triggerType: 'LEAD_INACTIVE',
    workflowDefinition: {
      schemaVersion: 1,
      nodes: [
        { id: 'n_trig', kind: 'TRIGGER', subtype: 'LEAD_INACTIVE', label: 'Lead Inactive', position: { x: 80, y: 120 }, config: {} },
        { id: 'n_act1', kind: 'ACTION', subtype: 'NOTIFY_LEAD_OWNER', label: 'Notify Owner', position: { x: 340, y: 120 }, config: { message: 'Lead has become inactive and needs follow-up.' } },
        { id: 'n_act2', kind: 'ACTION', subtype: 'CREATE_FOLLOW_UP_TASK', label: 'Re-engage Lead Task', position: { x: 600, y: 120 }, config: { title: 'Re-engage inactive lead', taskType: 'CALL', priority: 'HIGH', dueInDays: 1, assignTo: 'OWNER' } },
        { id: 'n_end', kind: 'END', subtype: 'END', label: 'End', position: { x: 860, y: 120 }, config: {} },
      ],
      edges: [
        { id: 'e1', source: 'n_trig', target: 'n_act1', sourceHandle: 'next' },
        { id: 'e2', source: 'n_act1', target: 'n_act2', sourceHandle: 'next' },
        { id: 'e3', source: 'n_act2', target: 'n_end', sourceHandle: 'next' },
      ],
    },
  },
]);
