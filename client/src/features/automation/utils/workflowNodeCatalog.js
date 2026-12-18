export const WORKFLOW_NODE_LIBRARY = [
  // Triggers
  { kind: 'TRIGGER', subtype: 'LEAD_CREATED', category: 'Triggers', label: 'Lead Created', description: 'When a new lead is added', config: {} },
  { kind: 'TRIGGER', subtype: 'LEAD_STAGE_CHANGED', category: 'Triggers', label: 'Lead Stage Changed', description: 'When lead moves pipeline stage', config: {} },
  { kind: 'TRIGGER', subtype: 'LEAD_INACTIVE', category: 'Triggers', label: 'Lead Becomes Inactive', description: 'No meaningful contact for N days', config: {} },
  { kind: 'TRIGGER', subtype: 'TASK_OVERDUE', category: 'Triggers', label: 'Follow-up Overdue', description: 'When a follow-up passes due date', config: {} },
  { kind: 'TRIGGER', subtype: 'QUOTATION_SENT', category: 'Triggers', label: 'Quotation Sent', description: 'After quotation email submission', config: {} },
  { kind: 'TRIGGER', subtype: 'QUOTATION_NO_RESPONSE', category: 'Triggers', label: 'Quotation No Response', description: 'Unanswered quotation after N days', config: {} },
  { kind: 'TRIGGER', subtype: 'CUSTOMER_RENEWAL_APPROACHING', category: 'Triggers', label: 'Renewal Approaching', description: 'Configured renewal date near', config: {} },

  // Conditions & Flow Control
  {
    kind: 'CONDITION',
    subtype: 'IF_ELSE',
    category: 'Flow Control',
    label: 'If / Else Branch',
    description: 'Branch YES or NO on CRM rules',
    config: { logic: 'AND', rules: [{ field: 'lead.priority', operator: 'equals', value: 'HIGH' }] },
  },
  {
    kind: 'WAIT',
    subtype: 'WAIT_DURATION',
    category: 'Flow Control',
    label: 'Wait / Delay',
    description: 'Pause workflow for days or hours',
    config: { waitMode: 'DURATION', days: 3, hours: 0 },
  },
  {
    kind: 'END',
    subtype: 'END',
    category: 'Flow Control',
    label: 'End Workflow',
    description: 'Terminate this workflow branch',
    config: {},
  },

  // Actions
  {
    kind: 'ACTION',
    subtype: 'CREATE_FOLLOW_UP_TASK',
    category: 'Actions',
    label: 'Create Follow-up Task',
    description: 'Schedule a task for an employee',
    config: { title: 'Follow up with customer', taskType: 'FOLLOW_UP', priority: 'MEDIUM', dueInDays: 1 },
  },
  {
    kind: 'ACTION',
    subtype: 'NOTIFY_LEAD_OWNER',
    category: 'Actions',
    label: 'Notify Lead Owner',
    description: 'Send internal alert to owner',
    config: { message: 'Lead requires your attention.' },
  },
  {
    kind: 'ACTION',
    subtype: 'NOTIFY_MANAGER',
    category: 'Actions',
    label: 'Notify Manager',
    description: 'Escalate alert to workspace manager',
    config: { message: 'Escalation: item needs manager review.' },
  },
  {
    kind: 'ACTION',
    subtype: 'ASSIGN_LEAD',
    category: 'Actions',
    label: 'Assign Lead',
    description: 'Reassign lead to a team member',
    config: { assignedUserId: '' },
  },
  {
    kind: 'ACTION',
    subtype: 'CHANGE_LEAD_PRIORITY',
    category: 'Actions',
    label: 'Change Lead Priority',
    description: 'Update priority (LOW/MEDIUM/HIGH)',
    config: { priority: 'HIGH' },
  },
  {
    kind: 'ACTION',
    subtype: 'CHANGE_LEAD_STAGE',
    category: 'Actions',
    label: 'Change Lead Stage',
    description: 'Move lead to target stage',
    config: { targetStage: 'QUALIFIED' },
  },
  {
    kind: 'ACTION',
    subtype: 'ADD_CRM_ACTIVITY',
    category: 'Actions',
    label: 'Add CRM Activity',
    description: 'Log timeline activity note',
    config: { summary: 'Automated workflow step executed.' },
  },
];

export const ALLOWLISTED_FIELD_OPTIONS = [
  { value: 'lead.status', label: 'Lead Stage' },
  { value: 'lead.priority', label: 'Lead Priority' },
  { value: 'lead.source', label: 'Lead Source' },
  { value: 'lead.estimatedValue', label: 'Lead Estimated Value' },
  { value: 'quotation.status', label: 'Quotation Status' },
  { value: 'quotation.grandTotal', label: 'Quotation Grand Total' },
  { value: 'contact.contactType', label: 'Contact Type' },
  { value: 'task.status', label: 'Task Status' },
  { value: 'task.priority', label: 'Task Priority' },
];

export const OPERATOR_OPTIONS = [
  { value: 'equals', label: 'Equals' },
  { value: 'not_equals', label: 'Not equals' },
  { value: 'greater_than', label: 'Greater than' },
  { value: 'less_than', label: 'Less than' },
  { value: 'contains', label: 'Contains' },
  { value: 'not_contains', label: 'Does not contain' },
  { value: 'is_empty', label: 'Is empty' },
  { value: 'is_not_empty', label: 'Is not empty' },
  { value: 'has_open_follow_up', label: 'Has open follow-up' },
  { value: 'no_open_follow_up', label: 'No open follow-up' },
  { value: 'has_customer_response', label: 'Has customer response' },
  { value: 'no_customer_response', label: 'No customer response' },
];

export function buildStarterWorkflowDefinition(triggerType = 'LEAD_CREATED') {
  return {
    schemaVersion: 1,
    nodes: [
      {
        id: 'n_trig',
        kind: 'TRIGGER',
        subtype: triggerType,
        label: triggerType.replace(/_/g, ' '),
        position: { x: 80, y: 140 },
        config: {},
      },
      {
        id: 'n_act',
        kind: 'ACTION',
        subtype: 'CREATE_FOLLOW_UP_TASK',
        label: 'Create Follow-up Task',
        position: { x: 380, y: 140 },
        config: { title: 'Follow up with customer', taskType: 'FOLLOW_UP', priority: 'MEDIUM', dueInDays: 1 },
      },
      {
        id: 'n_end',
        kind: 'END',
        subtype: 'END',
        label: 'End Workflow',
        position: { x: 680, y: 140 },
        config: {},
      },
    ],
    edges: [
      { id: 'e1', source: 'n_trig', target: 'n_act', sourceHandle: 'next' },
      { id: 'e2', source: 'n_act', target: 'n_end', sourceHandle: 'next' },
    ],
  };
}
