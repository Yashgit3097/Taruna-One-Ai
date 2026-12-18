import { z } from 'zod';
import {
  AUTOMATION_ACTIONS,
  AUTOMATION_TRIGGERS,
} from '../constants/automationDefaults.js';

const noHtml = (v) => !/[<>]/.test(String(v || ''));

export const createAutomationRuleSchema = z.object({
  templateKey: z.string().trim().max(60).optional().nullable(),
  name: z.string().trim().min(2).max(150).refine(noHtml, 'HTML tags are not permitted'),
  description: z.string().trim().max(1000).refine(noHtml, 'HTML tags are not permitted').optional().nullable(),
  triggerType: z.enum(AUTOMATION_TRIGGERS),
  conditions: z
    .object({
      requireNoOpenTask: z.boolean().optional(),
      excludeClosedStages: z.boolean().optional(),
      targetStages: z.array(z.string().trim().max(50)).max(20).optional(),
    })
    .default({}),
  actions: z
    .array(
      z.object({
        type: z.enum(AUTOMATION_ACTIONS),
        taskType: z.enum(['GENERAL', 'CALL', 'EMAIL', 'MEETING', 'FOLLOW_UP', 'OTHER']).optional(),
        priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
        dueInDays: z.coerce.number().int().min(0).max(90).optional(),
      })
    )
    .min(1, 'At least one action is required')
    .max(5),
  configuration: z.record(z.string(), z.any()).default({}),
  isActive: z.boolean().default(true),
});

export const updateAutomationRuleSchema = createAutomationRuleSchema
  .partial()
  .refine((d) => Object.keys(d).length > 0, 'At least one field is required');

export const convertRecommendationSchema = z.object({
  recommendationKey: z.string().trim().min(1).max(120),
  title: z.string().trim().min(2).max(200).refine(noHtml, 'HTML tags are not permitted'),
  reason: z.string().trim().max(1000).refine(noHtml, 'HTML tags are not permitted').optional(),
  taskType: z.enum(['GENERAL', 'CALL', 'EMAIL', 'MEETING', 'FOLLOW_UP', 'OTHER']).default('FOLLOW_UP'),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).default('MEDIUM'),
  dueAt: z.string().optional(),
});

export const dismissRecommendationSchema = z.object({
  recommendationKey: z.string().trim().min(1).max(120),
});

export const ruleIdParamSchema = z.object({
  ruleId: z.string().uuid('Invalid rule ID'),
});

export const entityIdParamSchema = z.object({
  entityType: z.enum(['LEAD', 'CONTACT']),
  entityId: z.string().uuid('Invalid entity ID'),
});
