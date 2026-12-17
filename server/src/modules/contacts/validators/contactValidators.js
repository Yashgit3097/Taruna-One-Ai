import { z } from 'zod';

export const CONTACT_TYPES = Object.freeze(['PERSON', 'COMPANY']);

const optionalEmail = z
  .string()
  .trim()
  .email('Please enter a valid email address')
  .max(255)
  .optional()
  .or(z.literal(''));

const optionalUrl = z
  .string()
  .trim()
  .url('Website must be a valid URL (e.g. https://example.com)')
  .max(300)
  .optional()
  .or(z.literal(''));

const optionalUuid = z.string().uuid('Invalid user ID').nullable().optional().or(z.literal(''));

export const createContactSchema = z.object({
  workspaceId: z.string().uuid().optional(),
  firstName: z.string().trim().min(1, 'First name is required').max(100),
  lastName: z.string().trim().max(100).optional().default(''),
  companyName: z.string().trim().max(150).optional().or(z.literal('')),
  email: optionalEmail,
  phone: z.string().trim().max(40).optional().or(z.literal('')),
  alternatePhone: z.string().trim().max(40).optional().or(z.literal('')),
  jobTitle: z.string().trim().max(120).optional().or(z.literal('')),
  contactType: z.enum(CONTACT_TYPES).default('PERSON'),
  website: optionalUrl,
  address: z.string().trim().max(500).optional().or(z.literal('')),
  city: z.string().trim().max(100).optional().or(z.literal('')),
  state: z.string().trim().max(100).optional().or(z.literal('')),
  country: z.string().trim().max(100).optional().or(z.literal('')),
  postalCode: z.string().trim().max(30).optional().or(z.literal('')),
  description: z.string().trim().max(2000).optional().or(z.literal('')),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).optional().default([]),
  customFields: z.record(z.string(), z.any()).optional(),
  assignedTo: optionalUuid,
});

export const updateContactSchema = createContactSchema
  .partial()
  .omit({ workspaceId: true })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update',
  });

export const contactIdParamSchema = z.object({
  contactId: z.string().uuid('Invalid contact ID'),
});

export const listContactsQuerySchema = z.object({
  workspaceId: z.string().uuid().optional(),
  q: z.string().trim().max(120).optional(),
  contactType: z.enum(CONTACT_TYPES).optional(),
  assignedTo: z.string().uuid().optional(),
  createdFrom: z.string().datetime({ offset: true }).optional().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()),
  createdTo: z.string().datetime({ offset: true }).optional().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()),
  sortBy: z.enum(['createdAt', 'firstName', 'companyName', 'contactType']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  cfKey: z.string().trim().max(80).optional(),
  cfValue: z.string().trim().max(200).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const createContactNoteSchema = z.object({
  note: z.string().trim().min(1, 'Note cannot be empty').max(2000),
});
