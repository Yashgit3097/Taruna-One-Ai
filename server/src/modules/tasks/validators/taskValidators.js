import { z } from 'zod';

export const TASK_TYPES = Object.freeze([
  'GENERAL',
  'CALL',
  'EMAIL',
  'MEETING',
  'FOLLOW_UP',
  'OTHER',
]);

export const TASK_STATUSES = Object.freeze([
  'TODO',
  'IN_PROGRESS',
  'WAITING',
  'COMPLETED',
  'CANCELLED',
]);

export const TASK_PRIORITIES = Object.freeze(['LOW', 'MEDIUM', 'HIGH', 'URGENT']);

export const RELATED_ENTITY_TYPES = Object.freeze(['NONE', 'CONTACT', 'LEAD']);

const optionalUuid = z.string().uuid('Invalid ID').nullable().optional().or(z.literal(''));
const optionalDateTime = z
  .string()
  .datetime({ offset: true })
  .nullable()
  .optional()
  .or(z.string().regex(/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2})?)?$/).nullable().optional())
  .or(z.literal(''));

export const createTaskSchema = z.object({
  workspaceId: z.string().uuid().optional(),
  title: z.string().trim().min(2, 'Task title must be at least 2 characters').max(200),
  description: z.string().trim().max(3000).optional().or(z.literal('')),
  taskType: z.enum(TASK_TYPES).default('GENERAL'),
  status: z.enum(TASK_STATUSES).default('TODO'),
  priority: z.enum(TASK_PRIORITIES).default('MEDIUM'),
  assignedTo: optionalUuid,
  relatedEntityType: z.enum(RELATED_ENTITY_TYPES).default('NONE'),
  relatedContactId: optionalUuid,
  relatedLeadId: optionalUuid,
  dueAt: optionalDateTime,
  reminderAt: optionalDateTime,
  note: z.string().trim().max(2000).optional().or(z.literal('')),
});

export const updateTaskSchema = createTaskSchema
  .partial()
  .omit({ workspaceId: true, note: true })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update',
  });

export const updateTaskStatusSchema = z.object({
  status: z.enum(TASK_STATUSES, { error: 'Invalid task status' }),
  completionNote: z.string().trim().max(2000).optional().or(z.literal('')),
});

export const completeTaskSchema = z.object({
  completionNote: z.string().trim().max(2000).optional().or(z.literal('')),
});

export const rescheduleTaskSchema = z.object({
  dueAt: optionalDateTime,
  reminderAt: optionalDateTime,
});

export const createTaskNoteSchema = z.object({
  note: z.string().trim().min(1, 'Note cannot be empty').max(2000),
});

export const taskIdParamSchema = z.object({
  taskId: z.string().uuid('Invalid task ID'),
});

export const listTasksQuerySchema = z.object({
  workspaceId: z.string().uuid().optional(),
  q: z.string().trim().max(120).optional(),
  status: z.enum(TASK_STATUSES).optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  taskType: z.enum(TASK_TYPES).optional(),
  assignedTo: z.string().uuid().optional(),
  relatedEntityType: z.enum(RELATED_ENTITY_TYPES).optional(),
  relatedContactId: z.string().uuid().optional(),
  relatedLeadId: z.string().uuid().optional(),
  dueFrom: optionalDateTime,
  dueTo: optionalDateTime,
  overdue: z.enum(['true', 'false']).optional(),
  includeSummary: z.enum(['true', 'false']).optional(),
  sortBy: z.enum(['createdAt', 'dueAt', 'priority', 'status', 'title']).default('dueAt'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(20),
});
