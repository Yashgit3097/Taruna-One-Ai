export const TASK_TYPES = ['GENERAL', 'CALL', 'EMAIL', 'MEETING', 'FOLLOW_UP', 'OTHER'];

export const TASK_STATUSES = ['TODO', 'IN_PROGRESS', 'WAITING', 'COMPLETED', 'CANCELLED'];

export const KANBAN_STATUSES = ['TODO', 'IN_PROGRESS', 'WAITING', 'COMPLETED'];

export const TASK_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

export const STATUS_META = {
  TODO: { label: 'To Do', tone: 'neutral' },
  IN_PROGRESS: { label: 'In Progress', tone: 'brand' },
  WAITING: { label: 'Waiting', tone: 'warning' },
  COMPLETED: { label: 'Completed', tone: 'success' },
  CANCELLED: { label: 'Cancelled', tone: 'danger' },
};

export const PRIORITY_TONE = {
  LOW: 'neutral',
  MEDIUM: 'warning',
  HIGH: 'danger',
  URGENT: 'danger',
};
