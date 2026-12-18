import { z } from 'zod';
import {
  CUSTOM_FIELD_TYPES,
  DEFAULT_PRICING_CONFIG,
  INDUSTRY_KEYS,
  PRICING_MODELS,
} from '../constants/industryProfiles.js';

const SAFE_KEY_REGEX = /^[a-z][a-z0-9_]{1,79}$/;
const SAFE_STAGE_KEY_REGEX = /^[A-Z][A-Z0-9_]{1,49}$/;
const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

function noHtmlOrScript(val) {
  return !/[<>]/.test(String(val || ''));
}

const safeText = (max = 200) =>
  z.string().trim().max(max).refine(noHtmlOrScript, 'HTML tags are not permitted');

export const fieldOptionSchema = z.object({
  value: safeText(120).refine((v) => v.length >= 1, 'Option value required'),
  label: safeText(120).refine((v) => v.length >= 1, 'Option label required'),
});

export const crmFieldInputSchema = z.object({
  entityType: z.enum(['CONTACT', 'LEAD', 'QUOTATION']),
  fieldKey: z
    .string()
    .trim()
    .regex(SAFE_KEY_REGEX, 'Field key must be snake_case (lowercase letters, numbers, underscores)'),
  label: safeText(120).refine((v) => v.length >= 1, 'Label is required'),
  description: safeText(500).optional().default(''),
  fieldType: z.enum(CUSTOM_FIELD_TYPES),
  options: z.array(fieldOptionSchema).max(40).default([]),
  validationRules: z
    .object({
      min: z.number().optional(),
      max: z.number().optional(),
      minLength: z.number().int().min(0).optional(),
      maxLength: z.number().int().min(1).max(5000).optional(),
    })
    .default({}),
  required: z.boolean().default(false),
  searchable: z.boolean().default(true),
  filterable: z.boolean().default(false),
  visibleInList: z.boolean().default(false),
  visibleInDetails: z.boolean().default(true),
  visibleInForm: z.boolean().default(true),
  defaultValue: z.any().optional().nullable(),
  displayOrder: z.coerce.number().int().min(0).max(500).default(0),
  isActive: z.boolean().default(true),
});

export const updateCrmFieldSchema = crmFieldInputSchema
  .omit({ entityType: true, fieldKey: true })
  .partial()
  .refine((d) => Object.keys(d).length > 0, 'At least one field property is required');

export const leadStageInputSchema = z.object({
  stageKey: z
    .string()
    .trim()
    .toUpperCase()
    .regex(SAFE_STAGE_KEY_REGEX, 'Stage key must be UPPER_SNAKE_CASE'),
  label: safeText(100).refine((v) => v.length >= 1, 'Stage label is required'),
  description: safeText(300).optional().default(''),
  displayOrder: z.coerce.number().int().min(0).max(100).default(0),
  colour: z.string().trim().regex(HEX_COLOR_REGEX).default('#334155'),
  isDefault: z.boolean().default(false),
  isClosed: z.boolean().default(false),
  outcome: z.enum(['OPEN', 'WON', 'LOST']).default('OPEN'),
  isActive: z.boolean().default(true),
});

export const updateLeadStageSchema = leadStageInputSchema
  .omit({ stageKey: true })
  .partial()
  .refine((d) => Object.keys(d).length > 0, 'At least one stage property is required');

export const activityTypeInputSchema = z.object({
  activityKey: z
    .string()
    .trim()
    .toUpperCase()
    .regex(SAFE_STAGE_KEY_REGEX, 'Activity key must be UPPER_SNAKE_CASE'),
  label: safeText(100).refine((v) => v.length >= 1, 'Activity label is required'),
  description: safeText(300).optional().default(''),
  defaultDuration: z.coerce.number().int().min(5).max(480).nullable().optional(),
  icon: safeText(40).optional().default('Calendar'),
  colour: z.string().trim().regex(HEX_COLOR_REGEX).default('#0f172a'),
  isActive: z.boolean().default(true),
  displayOrder: z.coerce.number().int().min(0).max(100).default(0),
});

export const updateActivityTypeSchema = activityTypeInputSchema
  .omit({ activityKey: true })
  .partial()
  .refine((d) => Object.keys(d).length > 0, 'At least one property is required');

export const terminologySchema = z.object({
  contactLabel: safeText(40).default('Contact'),
  contactsLabel: safeText(40).default('Contacts'),
  leadLabel: safeText(40).default('Lead'),
  leadsLabel: safeText(40).default('Leads'),
  followUpLabel: safeText(40).default('Follow-up'),
  followUpsLabel: safeText(40).default('Follow-ups'),
});

export const pricingConfigSchema = z.object({
  enabledModels: z.array(z.enum(PRICING_MODELS)).min(1).max(15).default(DEFAULT_PRICING_CONFIG.enabledModels),
  defaultModel: z.enum(PRICING_MODELS).default(DEFAULT_PRICING_CONFIG.defaultModel),
  customUnits: z.array(safeText(40)).max(20).default([]),
  allowCustomModel: z.boolean().default(true),
});

export const automationConfigSchema = z.object({
  staleLeadDays: z.coerce.number().int().min(1).max(180).optional(),
  newLeadGraceDays: z.coerce.number().int().min(0).max(60).optional(),
  quotationNoResponseDays: z.coerce.number().int().min(1).max(60).optional(),
  renewalLookaheadDays: z.coerce.number().int().min(1).max(180).optional(),
  renewalDateFieldKey: z.string().trim().max(80).nullable().optional(),
  allowOverdueEscalation: z.boolean().optional(),
  scoringWeights: z
    .object({
      overdueTask: z.coerce.number().int().min(0).max(50).optional(),
      staleInteraction: z.coerce.number().int().min(0).max(50).optional(),
      awaitingQuote: z.coerce.number().int().min(0).max(50).optional(),
      highPriority: z.coerce.number().int().min(0).max(50).optional(),
      mediumPriority: z.coerce.number().int().min(0).max(50).optional(),
      pendingTask: z.coerce.number().int().min(0).max(50).optional(),
      highValueLead: z.coerce.number().int().min(0).max(50).optional(),
    })
    .optional(),
  priorityThresholds: z
    .object({
      high: z.coerce.number().int().min(10).max(200).optional(),
      medium: z.coerce.number().int().min(5).max(150).optional(),
    })
    .optional(),
});

export const updateCrmProfileSchema = z
  .object({
    industryKey: z.enum(INDUSTRY_KEYS).optional(),
    businessType: safeText(150).optional().nullable(),
    businessDescription: safeText(2000).optional().nullable(),
    productsOrServices: safeText(2000).optional().nullable(),
    terminology: terminologySchema.partial().optional(),
    pricingConfig: pricingConfigSchema.partial().optional(),
    automationConfig: automationConfigSchema.optional(),
    aiContext: safeText(3000).optional().nullable(),
  })
  .refine((d) => Object.keys(d).length > 0, 'At least one profile field is required');

export const generateCrmSetupSchema = z.object({
  businessName: safeText(150).optional(),
  industryKey: z.enum(INDUSTRY_KEYS).default('OTHER'),
  businessType: safeText(150).optional().default(''),
  businessDescription: safeText(2500).optional().default(''),
  productsOrServices: safeText(2000).optional().default(''),
  customerType: safeText(500).optional().default(''),
  leadWorkflowNotes: safeText(1000).optional().default(''),
});

export const approveCrmSetupSchema = z.object({
  industryKey: z.enum(INDUSTRY_KEYS).default('OTHER'),
  businessType: safeText(150).optional().nullable(),
  businessDescription: safeText(2000).optional().nullable(),
  productsOrServices: safeText(2000).optional().nullable(),
  terminology: terminologySchema.default({}),
  pricingConfig: pricingConfigSchema.default(DEFAULT_PRICING_CONFIG),
  aiContext: safeText(3000).optional().nullable(),
  contactFields: z.array(crmFieldInputSchema.omit({ entityType: true })).max(30).default([]),
  leadFields: z.array(crmFieldInputSchema.omit({ entityType: true })).max(30).default([]),
  quotationFields: z.array(crmFieldInputSchema.omit({ entityType: true })).max(30).default([]),
  leadStages: z.array(leadStageInputSchema).min(3).max(15),
  activityTypes: z.array(activityTypeInputSchema).max(20).default([]),
});
