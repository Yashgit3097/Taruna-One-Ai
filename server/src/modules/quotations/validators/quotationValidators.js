import { z } from 'zod';
import { LAYOUT_KEYS, TEMPLATE_CATEGORIES } from '../constants/builtInTemplates.js';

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
  templateId: optionalUuid,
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
  customFields: z.record(z.string(), z.any()).optional(),
});

export const updateQuotationSchema = z
  .object({
    title: z.string().trim().min(2).max(200).optional(),
    contactId: optionalUuid,
    leadId: optionalUuid,
    templateId: optionalUuid,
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
    customFields: z.record(z.string(), z.any()).optional(),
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

export const templateLayoutConfigSchema = z
  .object({
    headerStyle: z.enum(['split', 'minimal', 'banner', 'technical', 'centered']).optional(),
    footerStyle: z.enum(['standard', 'minimal', 'detailed']).optional(),
    typography: z.enum(['clean', 'compact', 'editorial']).optional(),
    tableStyle: z.enum(['striped', 'clean', 'grid']).optional(),
    customerLayout: z.enum(['two_column', 'stacked', 'boxed']).optional(),
    totalsLayout: z.enum(['boxed', 'inline', 'minimal']).optional(),
    borderStyle: z.enum(['subtle', 'none', 'crisp']).optional(),
    logoPosition: z.enum(['left', 'right', 'center']).optional(),
    showPageNumbers: z.boolean().optional(),
  })
  .strict();

export const templateVisibilityConfigSchema = z
  .object({
    showLogo: z.boolean().optional(),
    showCompanyAddress: z.boolean().optional(),
    showCustomerAddress: z.boolean().optional(),
    showCustomerGstin: z.boolean().optional(),
    showQuotationNumber: z.boolean().optional(),
    showIssueDate: z.boolean().optional(),
    showValidUntil: z.boolean().optional(),
    showLeadReference: z.boolean().optional(),
    showItemDescriptions: z.boolean().optional(),
    showQuantityUnit: z.boolean().optional(),
    showUnitPrice: z.boolean().optional(),
    showDiscount: z.boolean().optional(),
    showTax: z.boolean().optional(),
    showSubtotal: z.boolean().optional(),
    showGrandTotal: z.boolean().optional(),
    showNotes: z.boolean().optional(),
    showTerms: z.boolean().optional(),
    showSignatureArea: z.boolean().optional(),
    signatoryName: z.string().trim().max(120).optional().or(z.literal('')),
    signatoryTitle: z.string().trim().max(120).optional().or(z.literal('')),
  })
  .strict();

const safeLogoUrl = z
  .string()
  .trim()
  .max(300_000)
  .refine(
    (v) =>
      v === '' ||
      /^https?:\/\/.+/i.test(v) ||
      /^data:image\/(png|jpeg|jpg);base64,[A-Za-z0-9+/=]+$/i.test(v),
    'Logo must be an http(s) URL or PNG/JPEG data URI'
  );

export const createQuotationTemplateSchema = z.object({
  workspaceId: z.string().uuid().optional(),
  name: z.string().trim().min(2, 'Template name must be at least 2 characters').max(150),
  description: z.string().trim().max(1000).optional().or(z.literal('')),
  category: z.enum(TEMPLATE_CATEGORIES).default('CUSTOM'),
  layoutKey: z.enum(LAYOUT_KEYS).default('classic'),
  isActive: z.boolean().default(true),
  isDefault: z.boolean().default(false),
  logoUrl: safeLogoUrl.optional().or(z.literal('')),
  primaryColor: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Primary color must be a 6-digit hex color')
    .default('#0f172a'),
  companyName: z.string().trim().max(200).optional().or(z.literal('')),
  companyAddress: z.string().trim().max(1000).optional().or(z.literal('')),
  companyEmail: z.string().trim().email().max(255).optional().or(z.literal('')),
  companyPhone: z.string().trim().max(40).optional().or(z.literal('')),
  companyWebsite: z.string().trim().max(255).optional().or(z.literal('')),
  gstin: z.string().trim().max(40).optional().or(z.literal('')),
  defaultCurrency: z.string().trim().min(3).max(10).default('INR'),
  defaultNotes: z.string().trim().max(3000).optional().or(z.literal('')),
  defaultTerms: z.string().trim().max(5000).optional().or(z.literal('')),
  layoutConfig: templateLayoutConfigSchema.optional(),
  visibilityConfig: templateVisibilityConfigSchema.optional(),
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
