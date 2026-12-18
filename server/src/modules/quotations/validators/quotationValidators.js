import { z } from 'zod';
import { PRICING_MODELS } from '../../crmConfig/constants/industryProfiles.js';
import { LAYOUT_KEYS, TEMPLATE_CATEGORIES } from '../constants/builtInTemplates.js';
import {
  VISUAL_BINDING_SOURCES,
  VISUAL_ELEMENT_TYPES,
  VISUAL_FONT_FAMILIES,
} from '../constants/visualTemplateSchema.js';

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
  pricingModel: z.enum(PRICING_MODELS).default('PER_UNIT'),
  billingPeriod: z.string().trim().max(30).nullable().optional().or(z.literal('')),
  durationValue: z.coerce.number().positive('Duration must be greater than 0').max(100_000).nullable().optional(),
  percentageBase: z.coerce.number().min(0, 'Base amount cannot be negative').max(1_000_000_000).nullable().optional(),
  pricingMetadata: z.record(z.string(), z.any()).optional().default({}),
  quantity: z.coerce.number().positive('Quantity must be greater than 0').max(1_000_000).optional().default(1),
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

const hexOrTransparent = z
  .string()
  .trim()
  .refine(
    (v) => v === 'transparent' || /^#[0-9a-fA-F]{6}$/.test(v),
    'Must be a 6-digit hex color or transparent'
  );

const noHtmlTags = (val) => !/[<>]/.test(String(val || ''));

export const visualElementSchema = z.object({
  id: z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9_-]+$/),
  type: z.enum(VISUAL_ELEMENT_TYPES),
  flowMode: z.enum(['fixed', 'flow']).default('fixed'),
  repeatOnEveryPage: z.boolean().default(false),
  position: z.object({
    x: z.coerce.number().min(0).max(842),
    y: z.coerce.number().min(0).max(842),
  }),
  size: z.object({
    width: z.coerce.number().min(10).max(842),
    height: z.coerce.number().min(2).max(842),
  }),
  locked: z.boolean().default(false),
  visible: z.boolean().default(true),
  zIndex: z.coerce.number().int().min(0).max(200).default(1),
  label: z.string().trim().max(120).refine(noHtmlTags, 'HTML tags are not permitted').optional().nullable(),
  content: z.string().max(5000).refine(noHtmlTags, 'HTML tags are not permitted').optional().nullable(),
  imageUrl: safeLogoUrl.optional().nullable().or(z.literal('')),
  binding: z
    .object({
      source: z.enum(VISUAL_BINDING_SOURCES).nullable().optional(),
      customFieldKey: z.string().trim().max(80).regex(/^[a-zA-Z0-9_]+$/).optional().nullable(),
      dateFormat: z.enum(['DD MMM YYYY', 'YYYY-MM-DD', 'DD/MM/YYYY']).optional(),
      textTransform: z.enum(['none', 'uppercase', 'capitalize']).optional(),
      prefix: z.string().max(40).refine(noHtmlTags, 'HTML tags are not permitted').optional(),
      suffix: z.string().max(40).refine(noHtmlTags, 'HTML tags are not permitted').optional(),
    })
    .optional(),
  style: z
    .object({
      fontFamily: z.enum(VISUAL_FONT_FAMILIES).optional(),
      fontSize: z.coerce.number().min(6).max(48).optional(),
      fontWeight: z.enum(['normal', 'bold']).optional(),
      color: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).optional(),
      backgroundColor: hexOrTransparent.optional(),
      borderColor: hexOrTransparent.optional(),
      borderWidth: z.coerce.number().min(0).max(8).optional(),
      borderRadius: z.coerce.number().min(0).max(24).optional(),
      padding: z.coerce.number().min(0).max(32).optional(),
      align: z.enum(['left', 'center', 'right']).optional(),
      opacity: z.coerce.number().min(0.1).max(1).optional(),
    })
    .optional(),
  tableConfig: z
    .object({
      columns: z
        .array(
          z.object({
            key: z.enum(['index', 'name', 'pricingBasis', 'rate', 'discount', 'tax', 'total']),
            label: z.string().trim().min(1).max(40).refine(noHtmlTags, 'HTML tags are not permitted'),
            visible: z.boolean().default(true),
          })
        )
        .min(1)
        .max(10)
        .optional(),
      headerStyle: z.enum(['solid', 'outline', 'minimal']).optional(),
      stripedRows: z.boolean().optional(),
      showDescriptions: z.boolean().optional(),
      repeatHeader: z.boolean().optional(),
    })
    .optional(),
});

export const designDocumentSchema = z.object({
  schemaVersion: z.literal(1).default(1),
  page: z.object({
    size: z.literal('A4').default('A4'),
    orientation: z.enum(['portrait', 'landscape']).default('portrait'),
    margin: z
      .object({
        top: z.coerce.number().min(0).max(120).default(36),
        right: z.coerce.number().min(0).max(120).default(36),
        bottom: z.coerce.number().min(0).max(120).default(40),
        left: z.coerce.number().min(0).max(120).default(36),
      })
      .default({ top: 36, right: 36, bottom: 40, left: 36 }),
    backgroundColor: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).default('#ffffff'),
    repeatHeaderOnContinuation: z.boolean().default(true),
    showContinuationFooter: z.boolean().default(true),
  }),
  elements: z.array(visualElementSchema).max(60),
});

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
  designDocument: designDocumentSchema.nullable().optional(),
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
