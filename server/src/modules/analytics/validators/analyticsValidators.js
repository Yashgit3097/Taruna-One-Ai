import { z } from 'zod';
import { ANALYTICS_PERIODS } from '../utils/periodUtils.js';

const noHtml = (v) => !/[<>]/.test(String(v || ''));

export const analyticsQuerySchema = z.object({
  period: z.enum(ANALYTICS_PERIODS).default('last_30_days'),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  granularity: z.enum(['day', 'week', 'month']).default('day'),
  employeeId: z.string().uuid().optional(),
});

export const customReportConfigSchema = z.object({
  dataSource: z.enum([
    'CONTACTS',
    'LEADS',
    'TASKS',
    'CRM_ACTIVITIES',
    'QUOTATIONS',
    'AUTOMATION_EXECUTIONS',
  ]),
  aggregation: z.enum(['COUNT', 'SUM', 'AVG']).default('COUNT'),
  metricField: z.string().trim().max(60).nullable().optional(),
  groupBy: z.string().trim().min(1).max(80).default('status'),
  period: z.enum(ANALYTICS_PERIODS).default('last_30_days'),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
  filters: z.record(z.string(), z.any()).default({}),
});

export const createSavedReportSchema = z.object({
  name: z.string().trim().min(2).max(150).refine(noHtml, 'HTML tags are not permitted'),
  description: z.string().trim().max(500).refine(noHtml, 'HTML tags are not permitted').optional().nullable(),
  dataSource: customReportConfigSchema.shape.dataSource,
  chartType: z.enum(['BAR', 'LINE', 'PIE', 'KPI', 'TABLE']).default('BAR'),
  config: customReportConfigSchema,
});

export const updateSavedReportSchema = createSavedReportSchema
  .partial()
  .extend({ isArchived: z.boolean().optional() })
  .refine((d) => Object.keys(d).length > 0, 'At least one field is required');

export const reportIdParamSchema = z.object({
  reportId: z.string().uuid('Invalid report ID'),
});
