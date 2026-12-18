import { Type } from '@google/genai';
import { z } from 'zod';
import { hasPermission, PERMISSIONS } from '../../../common/auth/permissions.js';
import { ForbiddenError } from '../../../common/errors/AppError.js';
import { contactService } from '../../contacts/services/contactService.js';
import { analyticsService } from '../../analytics/services/analyticsService.js';
import { customReportService } from '../../analytics/services/customReportService.js';
import { ANALYTICS_PERIODS } from '../../analytics/utils/periodUtils.js';
import { followUpIntelligenceService } from '../../automation/services/followUpIntelligenceService.js';
import { recommendationService } from '../../automation/services/recommendationService.js';
import { crmActivityRepository } from '../../crm/repositories/crmActivityRepository.js';
import { crmConfigService } from '../../crmConfig/services/crmConfigService.js';
import { leadService } from '../../leads/services/leadService.js';
import { notificationService } from '../../notifications/services/notificationService.js';
import { quotationDocumentService } from '../../quotations/services/quotationDocumentService.js';
import { quotationService } from '../../quotations/services/quotationService.js';
import { quotationTemplateService } from '../../quotations/services/quotationTemplateService.js';
import { taskService } from '../../tasks/services/taskService.js';

function assertPerm(role, perm) {
  if (!hasPermission(role, perm)) {
    throw new ForbiddenError(`Missing permission: ${perm}`);
  }
}

const limitSchema = z.coerce.number().int().min(1).max(25).default(10);

export const readOnlyToolDefinitions = [
  {
    name: 'search_contacts',
    permission: PERMISSIONS.CONTACTS_READ,
    declaration: {
      name: 'search_contacts',
      description: 'Search contacts in the active workspace by name, company, email, or phone.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          query: { type: Type.STRING, description: 'Search text (optional)' },
          contactType: { type: Type.STRING, enum: ['PERSON', 'COMPANY'] },
          limit: { type: Type.INTEGER, description: 'Max results (1-25)' },
        },
      },
    },
    schema: z.object({
      query: z.string().trim().max(100).optional(),
      contactType: z.enum(['PERSON', 'COMPANY']).optional(),
      limit: limitSchema,
    }),
    async execute(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.CONTACTS_READ);
      const res = await contactService.listContacts({
        workspaceId: ctx.workspace.id,
        query: {
          q: args.query || undefined,
          contactType: args.contactType || undefined,
          sortBy: 'createdAt',
          sortOrder: 'desc',
          page: 1,
          limit: args.limit,
        },
      });
      return { total: res.pagination.total, contacts: res.items };
    },
  },

  {
    name: 'get_contact_details',
    permission: PERMISSIONS.CONTACTS_READ,
    declaration: {
      name: 'get_contact_details',
      description: 'Get full details, related leads, follow-ups, and recent activities for a contact ID.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          contactId: { type: Type.STRING, description: 'Contact UUID' },
        },
        required: ['contactId'],
      },
    },
    schema: z.object({ contactId: z.string().uuid() }),
    async execute(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.CONTACTS_READ);
      return contactService.getContact({
        contactId: args.contactId,
        actorUser: ctx.user,
        headerWorkspaceId: ctx.workspace.id,
      });
    },
  },

  {
    name: 'search_leads',
    permission: PERMISSIONS.LEADS_READ,
    declaration: {
      name: 'search_leads',
      description: 'Search or filter sales leads in the active workspace.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          query: { type: Type.STRING, description: 'Search text' },
          status: {
            type: Type.STRING,
            enum: ['NEW', 'CONTACTED', 'QUALIFIED', 'PROPOSAL', 'NEGOTIATION', 'WON', 'LOST'],
          },
          priority: { type: Type.STRING, enum: ['LOW', 'MEDIUM', 'HIGH'] },
          sortBy: {
            type: Type.STRING,
            enum: ['createdAt', 'estimatedValue', 'expectedClosingDate'],
          },
          limit: { type: Type.INTEGER },
        },
      },
    },
    schema: z.object({
      query: z.string().trim().max(100).optional(),
      status: z.enum(['NEW', 'CONTACTED', 'QUALIFIED', 'PROPOSAL', 'NEGOTIATION', 'WON', 'LOST']).optional(),
      priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).optional(),
      sortBy: z.enum(['createdAt', 'estimatedValue', 'expectedClosingDate']).default('createdAt'),
      limit: limitSchema,
    }),
    async execute(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.LEADS_READ);
      const res = await leadService.listLeads({
        workspaceId: ctx.workspace.id,
        query: {
          q: args.query || undefined,
          status: args.status || undefined,
          priority: args.priority || undefined,
          sortBy: args.sortBy,
          sortOrder: 'desc',
          page: 1,
          limit: args.limit,
        },
      });
      return { total: res.pagination.total, leads: res.items };
    },
  },

  {
    name: 'get_lead_details',
    permission: PERMISSIONS.LEADS_READ,
    declaration: {
      name: 'get_lead_details',
      description: 'Get full details, linked tasks, and activity history for a lead ID.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          leadId: { type: Type.STRING, description: 'Lead UUID' },
        },
        required: ['leadId'],
      },
    },
    schema: z.object({ leadId: z.string().uuid() }),
    async execute(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.LEADS_READ);
      return leadService.getLead({
        leadId: args.leadId,
        actorUser: ctx.user,
        headerWorkspaceId: ctx.workspace.id,
      });
    },
  },

  {
    name: 'get_lead_pipeline_summary',
    permission: PERMISSIONS.LEADS_READ,
    declaration: {
      name: 'get_lead_pipeline_summary',
      description: 'Get counts and total estimated deal value grouped by lead stage.',
      parameters: { type: Type.OBJECT, properties: {} },
    },
    schema: z.object({}),
    async execute(_args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.LEADS_READ);
      const res = await leadService.listLeads({
        workspaceId: ctx.workspace.id,
        query: { sortBy: 'createdAt', sortOrder: 'desc', page: 1, limit: 200 },
      });
      const summary = {};
      for (const l of res.items) {
        if (!summary[l.status]) summary[l.status] = { count: 0, totalValue: 0 };
        summary[l.status].count += 1;
        summary[l.status].totalValue += Number(l.estimatedValue || 0);
      }
      return {
        currency: ctx.workspace.currency,
        totalLeads: res.pagination.total,
        byStage: summary,
      };
    },
  },

  {
    name: 'get_high_value_leads',
    permission: PERMISSIONS.LEADS_READ,
    declaration: {
      name: 'get_high_value_leads',
      description: 'Get top active leads ordered by estimated deal value.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          limit: { type: Type.INTEGER },
        },
      },
    },
    schema: z.object({ limit: limitSchema }),
    async execute(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.LEADS_READ);
      const res = await leadService.listLeads({
        workspaceId: ctx.workspace.id,
        query: { sortBy: 'estimatedValue', sortOrder: 'desc', page: 1, limit: args.limit },
      });
      return {
        currency: ctx.workspace.currency,
        leads: res.items.filter((l) => l.status !== 'LOST'),
      };
    },
  },

  {
    name: 'search_tasks',
    permission: PERMISSIONS.TASKS_READ,
    declaration: {
      name: 'search_tasks',
      description: 'Search or filter tasks and follow-ups in the active workspace.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          query: { type: Type.STRING },
          status: {
            type: Type.STRING,
            enum: ['TODO', 'IN_PROGRESS', 'WAITING', 'COMPLETED', 'CANCELLED'],
          },
          priority: { type: Type.STRING, enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] },
          taskType: {
            type: Type.STRING,
            enum: ['GENERAL', 'CALL', 'EMAIL', 'MEETING', 'FOLLOW_UP', 'OTHER'],
          },
          onlyMine: { type: Type.BOOLEAN, description: 'Filter tasks assigned to current user' },
          overdue: { type: Type.BOOLEAN, description: 'Only overdue tasks' },
          limit: { type: Type.INTEGER },
        },
      },
    },
    schema: z.object({
      query: z.string().trim().max(100).optional(),
      status: z.enum(['TODO', 'IN_PROGRESS', 'WAITING', 'COMPLETED', 'CANCELLED']).optional(),
      priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
      taskType: z.enum(['GENERAL', 'CALL', 'EMAIL', 'MEETING', 'FOLLOW_UP', 'OTHER']).optional(),
      onlyMine: z.boolean().optional(),
      overdue: z.boolean().optional(),
      limit: limitSchema,
    }),
    async execute(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.TASKS_READ);
      const res = await taskService.listTasks({
        workspaceId: ctx.workspace.id,
        actorUser: ctx.user,
        query: {
          q: args.query || undefined,
          status: args.status || undefined,
          priority: args.priority || undefined,
          taskType: args.taskType || undefined,
          assignedTo: args.onlyMine ? ctx.user.id : undefined,
          overdue: args.overdue ? 'true' : undefined,
          includeSummary: 'true',
          sortBy: 'dueAt',
          sortOrder: 'asc',
          page: 1,
          limit: args.limit,
        },
      });
      return {
        total: res.pagination.total,
        summary: res.summary,
        tasks: res.items,
      };
    },
  },

  {
    name: 'get_tasks_in_date_range',
    permission: PERMISSIONS.TASKS_READ,
    declaration: {
      name: 'get_tasks_in_date_range',
      description: 'Get scheduled tasks and follow-ups due within a date range (ISO dates).',
      parameters: {
        type: Type.OBJECT,
        properties: {
          dueFrom: { type: Type.STRING, description: 'Start date (YYYY-MM-DD or ISO)' },
          dueTo: { type: Type.STRING, description: 'End date (YYYY-MM-DD or ISO)' },
          limit: { type: Type.INTEGER },
        },
        required: ['dueFrom', 'dueTo'],
      },
    },
    schema: z.object({
      dueFrom: z.string().min(8),
      dueTo: z.string().min(8),
      limit: limitSchema,
    }),
    async execute(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.TASKS_READ);
      const res = await taskService.listTasks({
        workspaceId: ctx.workspace.id,
        actorUser: ctx.user,
        query: {
          dueFrom: args.dueFrom,
          dueTo: args.dueTo,
          sortBy: 'dueAt',
          sortOrder: 'asc',
          page: 1,
          limit: args.limit,
        },
      });
      return { total: res.pagination.total, tasks: res.items };
    },
  },

  {
    name: 'get_task_details',
    permission: PERMISSIONS.TASKS_READ,
    declaration: {
      name: 'get_task_details',
      description: 'Get full details and activity history for a task ID.',
      parameters: {
        type: Type.OBJECT,
        properties: { taskId: { type: Type.STRING } },
        required: ['taskId'],
      },
    },
    schema: z.object({ taskId: z.string().uuid() }),
    async execute(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.TASKS_READ);
      return taskService.getTask({
        taskId: args.taskId,
        actorUser: ctx.user,
        headerWorkspaceId: ctx.workspace.id,
      });
    },
  },

  {
    name: 'get_my_notifications',
    permission: PERMISSIONS.NOTIFICATIONS_READ,
    declaration: {
      name: 'get_my_notifications',
      description: 'Get recent in-app notifications and unread count for the current user.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          unreadOnly: { type: Type.BOOLEAN },
          limit: { type: Type.INTEGER },
        },
      },
    },
    schema: z.object({
      unreadOnly: z.boolean().default(false),
      limit: limitSchema,
    }),
    async execute(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.NOTIFICATIONS_READ);
      const [list, unread] = await Promise.all([
        notificationService.list({
          workspaceId: ctx.workspace.id,
          userId: ctx.user.id,
          query: { unreadOnly: args.unreadOnly ? 'true' : 'false', page: 1, limit: args.limit },
        }),
        notificationService.unreadCount({
          workspaceId: ctx.workspace.id,
          userId: ctx.user.id,
        }),
      ]);
      return { unreadCount: unread.unreadCount, notifications: list.items };
    },
  },

  {
    name: 'get_quotation_creation_defaults',
    permission: PERMISSIONS.QUOTATIONS_READ,
    declaration: {
      name: 'get_quotation_creation_defaults',
      description:
        'Get active workspace currency, today date, default 15-day validity date, and any saved quotation templates.',
      parameters: { type: Type.OBJECT, properties: {} },
    },
    schema: z.object({}),
    async execute(_args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.QUOTATIONS_READ);
      const templates = await quotationTemplateService.list({
        workspaceId: ctx.workspace.id,
        workspace: ctx.workspace,
        actorUserId: ctx.user.id,
        activeOnly: true,
      });
      const now = new Date();
      const valid = new Date(now);
      valid.setDate(valid.getDate() + 15);
      return {
        currency: ctx.workspace.currency || 'INR',
        timezone: ctx.workspace.timezone || 'Asia/Kolkata',
        suggestedIssueDate: now.toISOString().slice(0, 10),
        suggestedValidUntil: valid.toISOString().slice(0, 10),
        templates: templates.map((t) => ({
          id: t.id,
          name: t.name,
          category: t.category,
          layoutKey: t.layoutKey,
          isDefault: t.isDefault,
          defaultCurrency: t.defaultCurrency,
          defaultNotes: t.defaultNotes,
          defaultTerms: t.defaultTerms,
        })),
      };
    },
  },
  {
    name: 'search_quotations',
    permission: PERMISSIONS.QUOTATIONS_READ,
    declaration: {
      name: 'search_quotations',
      description: 'Search saved quotations in the active workspace by quotation number, title, customer name, or status.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          q: { type: Type.STRING, description: 'Search text (quotation number, title, customer name)' },
          status: {
            type: Type.STRING,
            description: 'Filter by status: DRAFT, SENT, VIEWED, NEGOTIATION, ACCEPTED, REJECTED, EXPIRED, CANCELLED, CONVERTED',
          },
          limit: { type: Type.INTEGER, description: 'Max quotations to return (1-25)' },
        },
      },
    },
    async execute(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.QUOTATIONS_READ);
      const parsed = z
        .object({
          q: z.string().trim().max(120).optional(),
          status: z.string().trim().optional(),
          limit: limitSchema,
        })
        .parse(args || {});

      const result = await quotationService.listQuotations({
        workspaceId: ctx.workspace.id,
        query: {
          q: parsed.q || undefined,
          status: parsed.status || undefined,
          sortBy: 'createdAt',
          sortOrder: 'desc',
          page: 1,
          limit: parsed.limit,
        },
      });

      return {
        total: result.pagination.total,
        quotations: result.items.map((q) => ({
          id: q.id,
          quotationNumber: q.quotationNumber,
          title: q.title,
          status: q.status,
          customerName: q.customerNameSnapshot,
          currency: q.currency,
          grandTotal: q.grandTotal,
          issueDate: q.issueDate,
          validUntil: q.validUntil,
        })),
      };
    },
  },
  {
    name: 'list_quotation_documents',
    permission: PERMISSIONS.QUOTATIONS_READ,
    declaration: {
      name: 'list_quotation_documents',
      description: 'List previously generated PDF documents for a specific quotation.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          quotationId: { type: Type.STRING, description: 'Quotation UUID' },
        },
        required: ['quotationId'],
      },
    },
    async execute(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.QUOTATIONS_READ);
      const parsed = z.object({ quotationId: z.string().uuid() }).parse(args || {});
      const docs = await quotationDocumentService.listDocuments({
        quotationId: parsed.quotationId,
        actorUser: ctx.user,
        headerWorkspaceId: ctx.workspace.id,
      });
      return {
        quotationId: parsed.quotationId,
        note: 'PDFs are generated dynamically on demand and are not permanently stored on the server.',
        documents: docs.map((d) => ({
          id: d.id,
          documentVersion: d.documentVersion,
          templateId: d.templateId,
          templateName: d.templateName || 'Workspace Default',
          generatedBy: d.generator?.name || null,
          createdAt: d.createdAt,
        })),
      };
    },
  },
  {
    name: 'get_quotation_details',
    permission: PERMISSIONS.QUOTATIONS_READ,
    declaration: {
      name: 'get_quotation_details',
      description: 'Get full details and line items for a saved quotation.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          quotationId: { type: Type.STRING, description: 'Quotation UUID' },
        },
        required: ['quotationId'],
      },
    },
    async execute(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.QUOTATIONS_READ);
      const parsed = z.object({ quotationId: z.string().uuid() }).parse(args || {});
      const data = await quotationService.getQuotation({
        quotationId: parsed.quotationId,
        actorUser: ctx.user,
        headerWorkspaceId: ctx.workspace.id,
      });
      return {
        quotation: data.quotation,
        items: data.items,
      };
    },
  },
  {
    name: 'get_quotation_lifecycle',
    permission: PERMISSIONS.QUOTATIONS_READ,
    declaration: {
      name: 'get_quotation_lifecycle',
      description: 'Get lifecycle status, customer acceptance/rejection, negotiations, and active portal links for a quotation.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          quotationId: { type: Type.STRING, description: 'Quotation UUID' },
        },
        required: ['quotationId'],
      },
    },
    async execute(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.QUOTATIONS_READ);
      const parsed = z.object({ quotationId: z.string().uuid() }).parse(args || {});
      return quotationService.getLifecycleSummary({
        quotationId: parsed.quotationId,
        actorUser: ctx.user,
        headerWorkspaceId: ctx.workspace.id,
      });
    },
  },
  {
    name: 'get_quotation_negotiations',
    permission: PERMISSIONS.QUOTATIONS_READ,
    declaration: {
      name: 'get_quotation_negotiations',
      description: 'List customer negotiation/change requests for a specific quotation.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          quotationId: { type: Type.STRING, description: 'Quotation UUID' },
        },
        required: ['quotationId'],
      },
    },
    async execute(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.QUOTATIONS_READ);
      const parsed = z.object({ quotationId: z.string().uuid() }).parse(args || {});
      const summary = await quotationService.getLifecycleSummary({
        quotationId: parsed.quotationId,
        actorUser: ctx.user,
        headerWorkspaceId: ctx.workspace.id,
      });
      return {
        quotationId: parsed.quotationId,
        status: summary.status,
        negotiations: summary.negotiations,
      };
    },
  },
  {
    name: 'list_quotation_templates',
    permission: PERMISSIONS.QUOTATIONS_READ,
    declaration: {
      name: 'list_quotation_templates',
      description: 'List active quotation design templates (built-in and custom) available in this workspace.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          q: { type: Type.STRING, description: 'Optional search text' },
          category: { type: Type.STRING, description: 'Optional category: CLASSIC, MODERN_MINIMAL, CORPORATE, INDUSTRIAL, ELEGANT, CUSTOM' },
        },
      },
    },
    async execute(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.QUOTATIONS_READ);
      const templates = await quotationTemplateService.list({
        workspaceId: ctx.workspace.id,
        workspace: ctx.workspace,
        actorUserId: ctx.user.id,
        q: args?.q || '',
        category: args?.category || '',
        activeOnly: true,
      });
      return {
        templates: templates.map((t) => ({
          id: t.id,
          name: t.name,
          description: t.description,
          category: t.category,
          layoutKey: t.layoutKey,
          isDefault: t.isDefault,
          isBuiltIn: t.isBuiltIn,
        })),
      };
    },
  },
  {
    name: 'list_pending_quotation_responses',
    permission: PERMISSIONS.QUOTATIONS_READ,
    declaration: {
      name: 'list_pending_quotation_responses',
      description: 'List quotations awaiting customer response (SENT, VIEWED, or NEGOTIATION).',
      parameters: {
        type: Type.OBJECT,
        properties: {
          limit: { type: Type.INTEGER, description: 'Max quotations to return (1-25)' },
        },
      },
    },
    async execute(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.QUOTATIONS_READ);
      const limit = limitSchema.parse(args?.limit);
      const [sent, viewed, negotiation] = await Promise.all([
        quotationService.listQuotations({
          workspaceId: ctx.workspace.id,
          query: { status: 'SENT', sortBy: 'validUntil', sortOrder: 'asc', page: 1, limit },
        }),
        quotationService.listQuotations({
          workspaceId: ctx.workspace.id,
          query: { status: 'VIEWED', sortBy: 'validUntil', sortOrder: 'asc', page: 1, limit },
        }),
        quotationService.listQuotations({
          workspaceId: ctx.workspace.id,
          query: { status: 'NEGOTIATION', sortBy: 'validUntil', sortOrder: 'asc', page: 1, limit },
        }),
      ]);
      return {
        quotations: [...negotiation.items, ...viewed.items, ...sent.items].slice(0, limit).map((q) => ({
          id: q.id,
          quotationNumber: q.quotationNumber,
          title: q.title,
          status: q.status,
          customerName: q.customerNameSnapshot,
          currency: q.currency,
          grandTotal: q.grandTotal,
          validUntil: q.validUntil,
        })),
      };
    },
  },
  {
    name: 'list_expired_quotations',
    permission: PERMISSIONS.QUOTATIONS_READ,
    declaration: {
      name: 'list_expired_quotations',
      description: 'List expired quotations in the active workspace.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          limit: { type: Type.INTEGER, description: 'Max quotations to return (1-25)' },
        },
      },
    },
    async execute(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.QUOTATIONS_READ);
      const limit = limitSchema.parse(args?.limit);
      const res = await quotationService.listQuotations({
        workspaceId: ctx.workspace.id,
        query: { status: 'EXPIRED', sortBy: 'validUntil', sortOrder: 'desc', page: 1, limit },
      });
      return {
        total: res.pagination.total,
        quotations: res.items.map((q) => ({
          id: q.id,
          quotationNumber: q.quotationNumber,
          title: q.title,
          customerName: q.customerNameSnapshot,
          currency: q.currency,
          grandTotal: q.grandTotal,
          validUntil: q.validUntil,
          expiredAt: q.expiredAt,
        })),
      };
    },
  },
  {
    name: 'list_expiring_quotations',
    permission: PERMISSIONS.QUOTATIONS_READ,
    declaration: {
      name: 'list_expiring_quotations',
      description: 'List active quotations (DRAFT, SENT, VIEWED, NEGOTIATION) whose validity date falls within the next N days (default 7).',
      parameters: {
        type: Type.OBJECT,
        properties: {
          days: { type: Type.INTEGER, description: 'Number of days ahead to check (1-90, default 7)' },
        },
      },
    },
    async execute(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.QUOTATIONS_READ);
      const days = Math.min(90, Math.max(1, Number(args?.days || 7)));
      const now = new Date();
      const cutoff = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
      const statuses = ['DRAFT', 'SENT', 'VIEWED', 'NEGOTIATION'];
      const results = await Promise.all(
        statuses.map((status) =>
          quotationService.listQuotations({
            workspaceId: ctx.workspace.id,
            actorUser: ctx.user,
            actorRole: ctx.role,
            query: { status, sortBy: 'validUntil', sortOrder: 'asc', page: 1, limit: 20 },
          })
        )
      );
      const expiring = results
        .flatMap((r) => r.items)
        .filter((q) => {
          if (!q.validUntil) return false;
          const v = new Date(q.validUntil);
          return !Number.isNaN(v.getTime()) && v >= new Date(now.toISOString().slice(0, 10)) && v <= cutoff;
        })
        .sort((a, b) => new Date(a.validUntil) - new Date(b.validUntil))
        .slice(0, 25);

      return {
        windowDays: days,
        total: expiring.length,
        quotations: expiring.map((q) => ({
          id: q.id,
          quotationNumber: q.quotationNumber,
          title: q.title,
          status: q.status,
          customerName: q.customerNameSnapshot,
          currency: q.currency,
          grandTotal: q.grandTotal,
          validUntil: q.validUntil,
        })),
      };
    },
  },
  {
    name: 'get_workspace_crm_profile',
    permission: PERMISSIONS.WORKSPACE_READ,
    declaration: {
      name: 'get_workspace_crm_profile',
      description: 'Get the workspace industry profile, business description, terminology, and AI business context.',
      parameters: { type: Type.OBJECT, properties: {} },
    },
    async execute(_args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.WORKSPACE_READ);
      const cfg = await crmConfigService.getWorkspaceConfig(ctx.workspace.id);
      return {
        profile: cfg.profile,
        terminology: cfg.terminology,
      };
    },
  },
  {
    name: 'get_workspace_crm_configuration',
    permission: PERMISSIONS.WORKSPACE_READ,
    declaration: {
      name: 'get_workspace_crm_configuration',
      description: 'Get the complete CRM configuration: custom contact fields, custom lead fields, pipeline stages, and follow-up activity types.',
      parameters: { type: Type.OBJECT, properties: {} },
    },
    async execute(_args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.WORKSPACE_READ);
      return crmConfigService.getWorkspaceConfig(ctx.workspace.id);
    },
  },
  {
    name: 'get_daily_follow_up_plan',
    permission: PERMISSIONS.FOLLOW_UPS_READ,
    declaration: {
      name: 'get_daily_follow_up_plan',
      description: 'Get today\'s follow-ups, overdue tasks, stale leads, quotations awaiting customer response, upcoming renewals, and top prioritized leads.',
      parameters: { type: Type.OBJECT, properties: {} },
    },
    async execute(_args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.FOLLOW_UPS_READ);
      return followUpIntelligenceService.getWorkspaceIntelligence({
        workspace: ctx.workspace,
      });
    },
  },
  {
    name: 'get_lead_priority_explanation',
    permission: PERMISSIONS.LEADS_READ,
    declaration: {
      name: 'get_lead_priority_explanation',
      description: 'Get the deterministic priority score, category, and contributing reasons for a specific lead.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          leadId: { type: Type.STRING, description: 'Lead UUID' },
        },
        required: ['leadId'],
      },
    },
    async execute(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.LEADS_READ);
      const { leadId } = z.object({ leadId: z.string().uuid() }).parse(args);
      const leadRes = await leadService.getLead({
        leadId,
        actorUser: ctx.user,
        headerWorkspaceId: ctx.workspace.id,
      });
      return followUpIntelligenceService.getLeadPriority({
        workspaceId: ctx.workspace.id,
        lead: leadRes.lead,
      });
    },
  },
  {
    name: 'get_next_best_actions',
    permission: PERMISSIONS.FOLLOW_UPS_READ,
    declaration: {
      name: 'get_next_best_actions',
      description: 'Get industry-aware Next Best Action recommendations for a lead or contact.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          entityType: { type: Type.STRING, enum: ['LEAD', 'CONTACT'] },
          entityId: { type: Type.STRING, description: 'Lead or Contact UUID' },
        },
        required: ['entityType', 'entityId'],
      },
    },
    async execute(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.FOLLOW_UPS_READ);
      const parsed = z
        .object({ entityType: z.enum(['LEAD', 'CONTACT']), entityId: z.string().uuid() })
        .parse(args);
      return recommendationService.getEntityRecommendations({
        workspace: ctx.workspace,
        entityType: parsed.entityType,
        entityId: parsed.entityId,
      });
    },
  },
  {
    name: 'get_crm_overview_analytics',
    permission: PERMISSIONS.ANALYTICS_READ,
    declaration: {
      name: 'get_crm_overview_analytics',
      description: 'Get high-level CRM overview metrics (customers, leads, follow-ups, quotations) and period comparisons.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          period: { type: Type.STRING, enum: ANALYTICS_PERIODS },
          startDate: { type: Type.STRING },
          endDate: { type: Type.STRING },
        },
      },
    },
    async execute(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.ANALYTICS_READ);
      return analyticsService.getCrmOverview({
        workspace: ctx.workspace,
        period: args?.period || 'last_30_days',
        startDate: args?.startDate,
        endDate: args?.endDate,
      });
    },
  },
  {
    name: 'get_lead_analytics',
    permission: PERMISSIONS.ANALYTICS_READ,
    declaration: {
      name: 'get_lead_analytics',
      description: 'Get lead acquisition trends, source performance, pipeline stage distribution, conversion rates, and loss analysis.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          period: { type: Type.STRING, enum: ANALYTICS_PERIODS },
          granularity: { type: Type.STRING, enum: ['day', 'week', 'month'] },
        },
      },
    },
    async execute(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.ANALYTICS_READ);
      return analyticsService.getLeadAnalytics({
        workspace: ctx.workspace,
        period: args?.period || 'last_30_days',
        granularity: args?.granularity || 'day',
      });
    },
  },
  {
    name: 'get_customer_analytics',
    permission: PERMISSIONS.ANALYTICS_READ,
    declaration: {
      name: 'get_customer_analytics',
      description: 'Get customer growth, active vs inactive counts, and meaningful engagement metrics.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          period: { type: Type.STRING, enum: ANALYTICS_PERIODS },
        },
      },
    },
    async execute(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.ANALYTICS_READ);
      return analyticsService.getCustomerAnalytics({
        workspace: ctx.workspace,
        period: args?.period || 'last_30_days',
      });
    },
  },
  {
    name: 'get_follow_up_analytics',
    permission: PERMISSIONS.ANALYTICS_READ,
    declaration: {
      name: 'get_follow_up_analytics',
      description: 'Get follow-up completion rates, overdue counts, completion delay, and activity type breakdown.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          period: { type: Type.STRING, enum: ANALYTICS_PERIODS },
        },
      },
    },
    async execute(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.ANALYTICS_READ);
      return analyticsService.getFollowUpAnalytics({
        workspace: ctx.workspace,
        period: args?.period || 'last_30_days',
      });
    },
  },
  {
    name: 'get_quotation_analytics',
    permission: PERMISSIONS.ANALYTICS_READ,
    declaration: {
      name: 'get_quotation_analytics',
      description: 'Get quotation acceptance/rejection rates, currency-separated totals, response times, and template performance.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          period: { type: Type.STRING, enum: ANALYTICS_PERIODS },
        },
      },
    },
    async execute(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.ANALYTICS_READ);
      return analyticsService.getQuotationAnalytics({
        workspace: ctx.workspace,
        period: args?.period || 'last_30_days',
      });
    },
  },
  {
    name: 'get_employee_performance_analytics',
    permission: PERMISSIONS.ANALYTICS_READ,
    declaration: {
      name: 'get_employee_performance_analytics',
      description: 'Get employee follow-up, lead, and quotation performance (scoped to self for MEMBER role).',
      parameters: {
        type: Type.OBJECT,
        properties: {
          period: { type: Type.STRING, enum: ANALYTICS_PERIODS },
        },
      },
    },
    async execute(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.ANALYTICS_READ);
      return analyticsService.getEmployeePerformance({
        workspace: ctx.workspace,
        period: args?.period || 'last_30_days',
        actorUser: ctx.user,
        actorRole: ctx.role,
      });
    },
  },
  {
    name: 'get_custom_crm_report',
    permission: PERMISSIONS.ANALYTICS_READ,
    declaration: {
      name: 'get_custom_crm_report',
      description: 'Run an allowlisted custom CRM aggregation report.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          dataSource: { type: Type.STRING, enum: ['CONTACTS', 'LEADS', 'TASKS', 'CRM_ACTIVITIES', 'QUOTATIONS', 'AUTOMATION_EXECUTIONS'] },
          aggregation: { type: Type.STRING, enum: ['COUNT', 'SUM', 'AVG'] },
          metricField: { type: Type.STRING },
          groupBy: { type: Type.STRING },
          period: { type: Type.STRING, enum: ANALYTICS_PERIODS },
        },
        required: ['dataSource', 'groupBy'],
      },
    },
    async execute(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.ANALYTICS_READ);
      return customReportService.runReport({
        workspace: ctx.workspace,
        config: args,
      });
    },
  },
];
