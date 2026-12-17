import { z } from 'zod';

export const LEAD_STATUSES = Object.freeze([
  'NEW',
  'CONTACTED',
  'QUALIFIED',
  'PROPOSAL',
  'NEGOTIATION',
  'WON',
  'LOST',
]);

export const LEAD_SOURCES = Object.freeze([
  'Website',
  'Referral',
  'Social Media',
  'Advertisement',
  'Cold Call',
  'Email',
  'Other',
]);

export const LEAD_PRIORITIES = Object.freeze(['LOW', 'MEDIUM', 'HIGH']);

const optionalEmail = z
  .string()
  .trim()
  .email('Please enter a valid email address')
  .max(255)
  .optional()
  .or(z.literal(''));

const optionalUuid = z.string().uuid('Invalid ID').nullable().optional().or(z.literal(''));

const stageKeySchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z][A-Z0-9_]{1,49}$/, 'Invalid lead stage');

export const createLeadSchema = z.object({
  workspaceId: z.string().uuid().optional(),
  title: z.string().trim().min(2, 'Lead title must be at least 2 characters').max(180),
  contactId: optionalUuid,
  companyName: z.string().trim().max(150).optional().or(z.literal('')),
  email: optionalEmail,
  phone: z.string().trim().max(40).optional().or(z.literal('')),
  source: z.enum(LEAD_SOURCES).default('Website'),
  status: stageKeySchema.default('NEW'),
  estimatedValue: z.coerce.number().min(0, 'Estimated value cannot be negative').max(999999999999).default(0),
  priority: z.enum(LEAD_PRIORITIES).default('MEDIUM'),
  assignedTo: optionalUuid,
  expectedClosingDate: z.string().datetime({ offset: true }).nullable().optional().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional()).or(z.literal('')),
  description: z.string().trim().max(2000).optional().or(z.literal('')),
  customFields: z.record(z.string(), z.any()).optional(),
});

export const updateLeadSchema = createLeadSchema
  .partial()
  .omit({ workspaceId: true })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update',
  });

export const updateLeadStatusSchema = z.object({
  status: stageKeySchema,
});

export const leadIdParamSchema = z.object({
  leadId: z.string().uuid('Invalid lead ID'),
});

export const listLeadsQuerySchema = z.object({
  workspaceId: z.string().uuid().optional(),
  q: z.string().trim().max(120).optional(),
  status: stageKeySchema.optional(),
  priority: z.enum(LEAD_PRIORITIES).optional(),
  source: z.enum(LEAD_SOURCES).optional(),
  assignedTo: z.string().uuid().optional(),
  cfKey: z.string().trim().max(80).optional(),
  cfValue: z.string().trim().max(200).optional(),
  sortBy: z.enum(['createdAt', 'updatedAt', 'estimatedValue', 'expectedClosingDate', 'title']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(20),
});

export const createLeadNoteSchema = z.object({
  note: z.string().trim().min(1, 'Note cannot be empty').max(2000),
});
