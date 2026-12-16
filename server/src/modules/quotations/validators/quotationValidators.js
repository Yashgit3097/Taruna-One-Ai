import { z } from 'zod';

export const QUOTATION_STATUSES = Object.freeze([
  'DRAFT',
  'SENT',
  'VIEWED',
  'NEGOTIATION',
  'ACCEPTED',
  'REJECTED',
  'EXPIRED',
  'CANCELLED',
  'CONVERTED',
]);

export const DISCOUNT_TYPES = Object.freeze(['NONE', 'PERCENTAGE', 'FIXED']);
export const ITEM_TYPES = Object.freeze(['PRODUCT', 'SERVICE']);

const optionalUuid = z.string().uuid('Invalid ID').nullable().optional().or(z.literal(''));
const dateInput = z
  .string()
  .datetime({ offset: true })
  .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/));

export const quotationItemInputSchema = z.object({
  itemType: z.enum(ITEM_TYPES).default('PRODUCT'),
  name: z.string().trim().min(1, 'Item name is required').max(200),
  description: z.string().trim().max(1000).optional().or(z.literal('')),
  sku: z.string().trim().max(80).optional().or(z.literal('')),
  quantity: z.coerce.number().positive('Quantity must be greater than 0').max(1_000_000),
  unit: z.string().trim().min(1).max(30).default('unit'),
  unitPrice: z.coerce.number().min(0, 'Unit price cannot be negative').max(1_000_000_000),
  discountType: z.enum(DISCOUNT_TYPES).default('NONE'),
  discountValue: z.coerce.number().min(0, 'Discount cannot be negative').default(0),
  taxRate: z.coerce.number().min(0).max(100).default(0),
  sortOrder: z.coerce.number().int().min(0).optional(),
});

export const createQuotationSchema = z.object({
  workspaceId: z.string().uuid().optional(),
  title: z.string().trim().min(2, 'Title must be at least 2 characters').max(200),
  contactId: optionalUuid,
  leadId: optionalUuid,
  assignedTo: optionalUuid,
  issueDate: dateInput,
  validUntil: dateInput,
  currency: z.string().trim().min(3).max(10).default('INR'),
  discountType: z.enum(DISCOUNT_TYPES).default('NONE'),
  discountValue: z.coerce.number().min(0, 'Discount cannot be negative').default(0),
  customerNameSnapshot: z.string().trim().max(200).optional().or(z.literal('')),
  customerEmailSnapshot: z.string().trim().email().max(255).optional().or(z.literal('')),
  customerPhoneSnapshot: z.string().trim().max(40).optional().or(z.literal('')),
  customerAddressSnapshot: z.string().trim().max(500).optional().or(z.literal('')),
  items: z.array(quotationItemInputSchema).min(1, 'At least one line item is required').max(100),
  notes: z.string().trim().max(3000).optional().or(z.literal('')),
  termsAndConditions: z.string().trim().max(5000).optional().or(z.literal('')),
  internalRemarks: z.string().trim().max(2000).optional().or(z.literal('')),
});

export const updateQuotationSchema = z
  .object({
    title: z.string().trim().min(2).max(200).optional(),
    contactId: optionalUuid,
    leadId: optionalUuid,
    assignedTo: optionalUuid,
    issueDate: dateInput.optional(),
    validUntil: dateInput.optional(),
    currency: z.string().trim().min(3).max(10).optional(),
    discountType: z.enum(DISCOUNT_TYPES).optional(),
    discountValue: z.coerce.number().min(0).optional(),
    items: z.array(quotationItemInputSchema).min(1, 'At least one line item is required').max(100).optional(),
    notes: z.string().trim().max(3000).nullable().optional().or(z.literal('')),
    termsAndConditions: z.string().trim().max(5000).nullable().optional().or(z.literal('')),
    internalRemarks: z.string().trim().max(2000).nullable().optional().or(z.literal('')),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update',
  });

export const quotationIdParamSchema = z.object({
  quotationId: z.string().uuid('Invalid quotation ID'),
});

export const listQuotationsQuerySchema = z.object({
  workspaceId: z.string().uuid().optional(),
  q: z.string().trim().max(120).optional(),
  status: z.enum(QUOTATION_STATUSES).optional(),
  contactId: z.string().uuid().optional(),
  leadId: z.string().uuid().optional(),
  assignedTo: z.string().uuid().optional(),
  createdBy: z.string().uuid().optional(),
  startDate: dateInput.optional(),
  endDate: dateInput.optional(),
  validUntil: dateInput.optional(),
  sortBy: z.enum(['createdAt', 'issueDate', 'validUntil', 'grandTotal', 'quotationNumber', 'status']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const createQuotationTemplateSchema = z.object({
  workspaceId: z.string().uuid().optional(),
  name: z.string().trim().min(2, 'Template name must be at least 2 characters').max(150),
  description: z.string().trim().max(1000).optional().or(z.literal('')),
  isDefault: z.boolean().default(false),
  logoUrl: z.string().trim().url().max(500).optional().or(z.literal('')),
  primaryColor: z.string().trim().max(20).default('#0f172a'),
  companyName: z.string().trim().max(200).optional().or(z.literal('')),
  companyAddress: z.string().trim().max(1000).optional().or(z.literal('')),
  companyEmail: z.string().trim().email().max(255).optional().or(z.literal('')),
  companyPhone: z.string().trim().max(40).optional().or(z.literal('')),
  gstin: z.string().trim().max(40).optional().or(z.literal('')),
  defaultCurrency: z.string().trim().min(3).max(10).default('INR'),
  defaultNotes: z.string().trim().max(3000).optional().or(z.literal('')),
  defaultTerms: z.string().trim().max(5000).optional().or(z.literal('')),
});

export const updateQuotationTemplateSchema = createQuotationTemplateSchema
  .partial()
  .omit({ workspaceId: true })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update',
  });

export const templateIdParamSchema = z.object({
  templateId: z.string().uuid('Invalid template ID'),
});
