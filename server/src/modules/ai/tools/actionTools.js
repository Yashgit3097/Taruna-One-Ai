import { Type } from '@google/genai';
import { z } from 'zod';
import { hasPermission, PERMISSIONS } from '../../../common/auth/permissions.js';
import { BadRequestError, ForbiddenError } from '../../../common/errors/AppError.js';
import { contactService } from '../../contacts/services/contactService.js';
import { leadService } from '../../leads/services/leadService.js';
import { quotationCalculationService } from '../../quotations/services/quotationCalculationService.js';
import { quotationDocumentService } from '../../quotations/services/quotationDocumentService.js';
import { quotationService } from '../../quotations/services/quotationService.js';
import { quotationTemplateService } from '../../quotations/services/quotationTemplateService.js';
import { createQuotationSchema } from '../../quotations/validators/quotationValidators.js';
import { taskService } from '../../tasks/services/taskService.js';

function assertPerm(role, perm) {
  if (!hasPermission(role, perm)) {
    throw new ForbiddenError(`Missing permission: ${perm}`);
  }
}

export const actionToolDefinitions = [
  {
    name: 'create_task',
    permission: PERMISSIONS.TASKS_CREATE,
    declaration: {
      name: 'create_task',
      description:
        'Propose creating a new task or customer follow-up. Requires explicit user confirmation before execution.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING, description: 'Clear task title' },
          description: { type: Type.STRING },
          taskType: {
            type: Type.STRING,
            enum: ['GENERAL', 'CALL', 'EMAIL', 'MEETING', 'FOLLOW_UP', 'OTHER'],
          },
          priority: { type: Type.STRING, enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] },
          relatedEntityType: { type: Type.STRING, enum: ['NONE', 'CONTACT', 'LEAD'] },
          relatedContactId: { type: Type.STRING },
          relatedLeadId: { type: Type.STRING },
          dueAt: { type: Type.STRING, description: 'ISO 8601 due date/time' },
          reminderAt: { type: Type.STRING, description: 'ISO 8601 reminder date/time' },
          assignedTo: { type: Type.STRING, description: 'Assignee user UUID (optional)' },
        },
        required: ['title'],
      },
    },
    schema: z.object({
      title: z.string().trim().min(2).max(200),
      description: z.string().trim().max(3000).optional(),
      taskType: z.enum(['GENERAL', 'CALL', 'EMAIL', 'MEETING', 'FOLLOW_UP', 'OTHER']).default('GENERAL'),
      priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).default('MEDIUM'),
      relatedEntityType: z.enum(['NONE', 'CONTACT', 'LEAD']).default('NONE'),
      relatedContactId: z.string().uuid().optional().nullable(),
      relatedLeadId: z.string().uuid().optional().nullable(),
      dueAt: z.string().datetime({ offset: true }).optional().nullable(),
      reminderAt: z.string().datetime({ offset: true }).optional().nullable(),
      assignedTo: z.string().uuid().optional().nullable(),
    }),
    async buildPreview(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.TASKS_CREATE);
      const assigneeId = args.assignedTo || ctx.user.id;
      if (assigneeId !== ctx.user.id) {
        assertPerm(ctx.role, PERMISSIONS.TASKS_ASSIGN);
      }
      return {
        actionPayload: { ...args, assignedTo: assigneeId },
        previewData: {
          summary: `Create ${args.taskType} task "${args.title}"`,
          fields: {
            Title: args.title,
            Type: args.taskType,
            Priority: args.priority,
            ...(args.dueAt ? { Due: args.dueAt } : {}),
            ...(args.reminderAt ? { Reminder: args.reminderAt } : {}),
          },
        },
      };
    },
    async execute(payload, ctx) {
      assertPerm(ctx.role, PERMISSIONS.TASKS_CREATE);
      const task = await taskService.createTask({
        workspaceId: ctx.workspace.id,
        actorUser: ctx.user,
        actorRole: ctx.role,
        payload,
      });
      return {
        message: `Task "${task.title}" created successfully.`,
        entityType: 'TASK',
        entityId: task.id,
        task,
      };
    },
  },

  {
    name: 'complete_task',
    permission: PERMISSIONS.TASKS_COMPLETE,
    declaration: {
      name: 'complete_task',
      description: 'Propose marking an existing task as completed with an optional outcome note.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          taskId: { type: Type.STRING },
          completionNote: { type: Type.STRING },
        },
        required: ['taskId'],
      },
    },
    schema: z.object({
      taskId: z.string().uuid(),
      completionNote: z.string().trim().max(2000).optional(),
    }),
    async buildPreview(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.TASKS_COMPLETE);
      const existing = await taskService.getTask({
        taskId: args.taskId,
        actorUser: ctx.user,
        headerWorkspaceId: ctx.workspace.id,
      });
      return {
        actionPayload: args,
        previewData: {
          summary: `Complete task "${existing.task.title}"`,
          fields: {
            Task: existing.task.title,
            ...(args.completionNote ? { Outcome: args.completionNote } : {}),
          },
        },
      };
    },
    async execute(payload, ctx) {
      assertPerm(ctx.role, PERMISSIONS.TASKS_COMPLETE);
      const task = await taskService.completeTask({
        taskId: payload.taskId,
        actorUser: ctx.user,
        headerWorkspaceId: ctx.workspace.id,
        completionNote: payload.completionNote,
      });
      return {
        message: `Task "${task.title}" marked as completed.`,
        entityType: 'TASK',
        entityId: task.id,
        task,
      };
    },
  },

  {
    name: 'reschedule_task',
    permission: PERMISSIONS.TASKS_RESCHEDULE,
    declaration: {
      name: 'reschedule_task',
      description: 'Propose rescheduling a task due date/time and/or reminder time.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          taskId: { type: Type.STRING },
          dueAt: { type: Type.STRING },
          reminderAt: { type: Type.STRING },
        },
        required: ['taskId'],
      },
    },
    schema: z.object({
      taskId: z.string().uuid(),
      dueAt: z.string().datetime({ offset: true }).optional().nullable(),
      reminderAt: z.string().datetime({ offset: true }).optional().nullable(),
    }),
    async buildPreview(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.TASKS_RESCHEDULE);
      const existing = await taskService.getTask({
        taskId: args.taskId,
        actorUser: ctx.user,
        headerWorkspaceId: ctx.workspace.id,
      });
      return {
        actionPayload: args,
        previewData: {
          summary: `Reschedule task "${existing.task.title}"`,
          fields: {
            Task: existing.task.title,
            ...(args.dueAt ? { 'New Due': args.dueAt } : {}),
            ...(args.reminderAt ? { 'New Reminder': args.reminderAt } : {}),
          },
        },
      };
    },
    async execute(payload, ctx) {
      assertPerm(ctx.role, PERMISSIONS.TASKS_RESCHEDULE);
      const task = await taskService.rescheduleTask({
        taskId: payload.taskId,
        actorUser: ctx.user,
        headerWorkspaceId: ctx.workspace.id,
        dueAt: payload.dueAt,
        reminderAt: payload.reminderAt,
      });
      return {
        message: `Task "${task.title}" rescheduled.`,
        entityType: 'TASK',
        entityId: task.id,
        task,
      };
    },
  },

  {
    name: 'update_lead_status',
    permission: PERMISSIONS.LEADS_CHANGE_STATUS,
    declaration: {
      name: 'update_lead_status',
      description: 'Propose changing a lead pipeline stage (e.g. QUALIFIED, PROPOSAL, WON, LOST).',
      parameters: {
        type: Type.OBJECT,
        properties: {
          leadId: { type: Type.STRING },
          status: {
            type: Type.STRING,
            enum: ['NEW', 'CONTACTED', 'QUALIFIED', 'PROPOSAL', 'NEGOTIATION', 'WON', 'LOST'],
          },
        },
        required: ['leadId', 'status'],
      },
    },
    schema: z.object({
      leadId: z.string().uuid(),
      status: z.enum(['NEW', 'CONTACTED', 'QUALIFIED', 'PROPOSAL', 'NEGOTIATION', 'WON', 'LOST']),
    }),
    async buildPreview(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.LEADS_CHANGE_STATUS);
      const existing = await leadService.getLead({
        leadId: args.leadId,
        actorUser: ctx.user,
        headerWorkspaceId: ctx.workspace.id,
      });
      return {
        actionPayload: args,
        previewData: {
          summary: `Move lead "${existing.lead.title}" from ${existing.lead.status} to ${args.status}`,
          fields: {
            Lead: existing.lead.title,
            'Current Stage': existing.lead.status,
            'New Stage': args.status,
          },
        },
      };
    },
    async execute(payload, ctx) {
      assertPerm(ctx.role, PERMISSIONS.LEADS_CHANGE_STATUS);
      const lead = await leadService.updateLeadStatus({
        leadId: payload.leadId,
        actorUser: ctx.user,
        headerWorkspaceId: ctx.workspace.id,
        status: payload.status,
      });
      return {
        message: `Lead "${lead.title}" moved to ${lead.status}.`,
        entityType: 'LEAD',
        entityId: lead.id,
        lead,
      };
    },
  },

  {
    name: 'update_lead_priority',
    permission: PERMISSIONS.LEADS_UPDATE,
    declaration: {
      name: 'update_lead_priority',
      description: 'Propose updating a lead priority (LOW, MEDIUM, HIGH).',
      parameters: {
        type: Type.OBJECT,
        properties: {
          leadId: { type: Type.STRING },
          priority: { type: Type.STRING, enum: ['LOW', 'MEDIUM', 'HIGH'] },
        },
        required: ['leadId', 'priority'],
      },
    },
    schema: z.object({
      leadId: z.string().uuid(),
      priority: z.enum(['LOW', 'MEDIUM', 'HIGH']),
    }),
    async buildPreview(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.LEADS_UPDATE);
      const existing = await leadService.getLead({
        leadId: args.leadId,
        actorUser: ctx.user,
        headerWorkspaceId: ctx.workspace.id,
      });
      return {
        actionPayload: args,
        previewData: {
          summary: `Set priority of lead "${existing.lead.title}" to ${args.priority}`,
          fields: {
            Lead: existing.lead.title,
            'New Priority': args.priority,
          },
        },
      };
    },
    async execute(payload, ctx) {
      assertPerm(ctx.role, PERMISSIONS.LEADS_UPDATE);
      const lead = await leadService.updateLead({
        leadId: payload.leadId,
        actorUser: ctx.user,
        headerWorkspaceId: ctx.workspace.id,
        payload: { priority: payload.priority },
      });
      return {
        message: `Lead "${lead.title}" priority updated to ${lead.priority}.`,
        entityType: 'LEAD',
        entityId: lead.id,
        lead,
      };
    },
  },

  {
    name: 'add_lead_note',
    permission: PERMISSIONS.LEADS_UPDATE,
    declaration: {
      name: 'add_lead_note',
      description: 'Propose adding a note to a lead activity timeline.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          leadId: { type: Type.STRING },
          note: { type: Type.STRING },
        },
        required: ['leadId', 'note'],
      },
    },
    schema: z.object({
      leadId: z.string().uuid(),
      note: z.string().trim().min(1).max(2000),
    }),
    async buildPreview(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.LEADS_UPDATE);
      const existing = await leadService.getLead({
        leadId: args.leadId,
        actorUser: ctx.user,
        headerWorkspaceId: ctx.workspace.id,
      });
      return {
        actionPayload: args,
        previewData: {
          summary: `Add note to lead "${existing.lead.title}"`,
          fields: {
            Lead: existing.lead.title,
            Note: args.note,
          },
        },
      };
    },
    async execute(payload, ctx) {
      assertPerm(ctx.role, PERMISSIONS.LEADS_UPDATE);
      const activity = await leadService.addNote({
        leadId: payload.leadId,
        actorUser: ctx.user,
        headerWorkspaceId: ctx.workspace.id,
        note: payload.note,
      });
      return {
        message: 'Note added to lead activity timeline.',
        entityType: 'LEAD',
        entityId: payload.leadId,
        activity,
      };
    },
  },

  {
    name: 'add_contact_note',
    permission: PERMISSIONS.CONTACTS_UPDATE,
    declaration: {
      name: 'add_contact_note',
      description: 'Propose adding a note to a contact activity timeline.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          contactId: { type: Type.STRING },
          note: { type: Type.STRING },
        },
        required: ['contactId', 'note'],
      },
    },
    schema: z.object({
      contactId: z.string().uuid(),
      note: z.string().trim().min(1).max(2000),
    }),
    async buildPreview(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.CONTACTS_UPDATE);
      const existing = await contactService.getContact({
        contactId: args.contactId,
        actorUser: ctx.user,
        headerWorkspaceId: ctx.workspace.id,
      });
      return {
        actionPayload: args,
        previewData: {
          summary: `Add note to contact "${existing.contact.fullName}"`,
          fields: {
            Contact: existing.contact.fullName,
            Note: args.note,
          },
        },
      };
    },
    async execute(payload, ctx) {
      assertPerm(ctx.role, PERMISSIONS.CONTACTS_UPDATE);
      const activity = await contactService.addNote({
        contactId: payload.contactId,
        actorUser: ctx.user,
        headerWorkspaceId: ctx.workspace.id,
        note: payload.note,
      });
      return {
        message: 'Note added to contact activity timeline.',
        entityType: 'CONTACT',
        entityId: payload.contactId,
        activity,
      };
    },
  },

  {
    name: 'create_quotation',
    permission: PERMISSIONS.QUOTATIONS_CREATE,
    declaration: {
      name: 'create_quotation',
      description:
        'Prepare and validate a complete draft quotation preview. Requires explicit user confirmation before creating the quotation.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING, description: 'Quotation title' },
          contactId: { type: Type.STRING, description: 'Workspace contact UUID (optional)' },
          leadId: { type: Type.STRING, description: 'Workspace lead UUID (optional)' },
          assignedTo: { type: Type.STRING, description: 'Assignee user UUID (optional)' },
          issueDate: { type: Type.STRING, description: 'YYYY-MM-DD' },
          validUntil: { type: Type.STRING, description: 'YYYY-MM-DD' },
          currency: { type: Type.STRING, description: '3-letter currency code e.g. INR' },
          discountType: { type: Type.STRING, enum: ['NONE', 'PERCENTAGE', 'FIXED'] },
          discountValue: { type: Type.NUMBER },
          customerNameSnapshot: { type: Type.STRING },
          customerEmailSnapshot: { type: Type.STRING },
          customerPhoneSnapshot: { type: Type.STRING },
          customerAddressSnapshot: { type: Type.STRING },
          notes: { type: Type.STRING },
          termsAndConditions: { type: Type.STRING },
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                itemType: { type: Type.STRING, enum: ['PRODUCT', 'SERVICE'] },
                name: { type: Type.STRING },
                description: { type: Type.STRING },
                sku: { type: Type.STRING },
                quantity: { type: Type.NUMBER },
                unit: { type: Type.STRING },
                unitPrice: { type: Type.NUMBER },
                discountType: { type: Type.STRING, enum: ['NONE', 'PERCENTAGE', 'FIXED'] },
                discountValue: { type: Type.NUMBER },
                taxRate: { type: Type.NUMBER },
              },
              required: ['name', 'quantity', 'unitPrice'],
            },
          },
        },
        required: ['title', 'issueDate', 'validUntil', 'items'],
      },
    },
    schema: createQuotationSchema.omit({ workspaceId: true }),
    async buildPreview(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.QUOTATIONS_CREATE);
      if (args.assignedTo && args.assignedTo !== ctx.user.id) {
        assertPerm(ctx.role, PERMISSIONS.QUOTATIONS_ASSIGN);
      }

      const issue = new Date(args.issueDate);
      const valid = new Date(args.validUntil);
      if (Number.isNaN(issue.getTime()) || Number.isNaN(valid.getTime()) || valid < issue) {
        throw new BadRequestError('Validity date cannot precede issue date');
      }

      let customerSnapshot = {
        name: args.customerNameSnapshot || null,
        email: args.customerEmailSnapshot || null,
        phone: args.customerPhoneSnapshot || null,
        address: args.customerAddressSnapshot || null,
      };

      if (args.contactId) {
        const contactRes = await contactService.getContact({
          contactId: args.contactId,
          actorUser: ctx.user,
          headerWorkspaceId: ctx.workspace.id,
        });
        const c = contactRes.contact;
        const addr = [c.address, c.city, c.state, c.postalCode, c.country].filter(Boolean).join(', ');
        customerSnapshot = {
          name:
            customerSnapshot.name ||
            `${c.fullName}${c.companyName ? ` (${c.companyName})` : ''}`,
          email: customerSnapshot.email || c.email || null,
          phone: customerSnapshot.phone || c.phone || null,
          address: customerSnapshot.address || addr || null,
        };
      }

      if (args.leadId) {
        await leadService.getLead({
          leadId: args.leadId,
          actorUser: ctx.user,
          headerWorkspaceId: ctx.workspace.id,
        });
      }

      const calculated = quotationCalculationService.calculate({
        items: args.items,
        discountType: args.discountType,
        discountValue: args.discountValue,
      });

      return {
        actionPayload: {
          ...args,
          assignedTo: args.assignedTo || ctx.user.id,
        },
        previewData: {
          previewType: 'QUOTATION',
          summary: `Create draft quotation "${args.title}" (${args.currency} ${calculated.totals.grandTotal})`,
          quotationPreview: {
            title: args.title,
            customerSnapshot,
            issueDate: args.issueDate,
            validUntil: args.validUntil,
            currency: args.currency,
            items: calculated.items,
            totals: calculated.totals,
            notes: args.notes || null,
            termsAndConditions: args.termsAndConditions || null,
          },
          fields: {
            Title: args.title,
            Customer: customerSnapshot.name || 'Not specified',
            'Grand Total': `${args.currency} ${calculated.totals.grandTotal}`,
            'Valid Until': args.validUntil,
          },
        },
      };
    },
    async execute(payload, ctx) {
      assertPerm(ctx.role, PERMISSIONS.QUOTATIONS_CREATE);
      const created = await quotationService.createQuotation({
        workspaceId: ctx.workspace.id,
        actorUser: ctx.user,
        actorRole: ctx.role,
        payload,
      });
      return {
        message: `Quotation ${created.quotation.quotationNumber} created successfully.`,
        entityType: 'QUOTATION',
        entityId: created.quotation.id,
        quotationNumber: created.quotation.quotationNumber,
        quotation: created.quotation,
      };
    },
  },
  {
    name: 'generate_quotation_pdf',
    permission: PERMISSIONS.QUOTATIONS_READ,
    declaration: {
      name: 'generate_quotation_pdf',
      description:
        'Propose generating a PDF document for an existing saved quotation. Requires explicit user confirmation before execution.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          quotationId: { type: Type.STRING, description: 'Saved quotation UUID' },
          templateId: { type: Type.STRING, description: 'Optional quotation template UUID; defaults to workspace default template' },
        },
        required: ['quotationId'],
      },
    },
    async prepare(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.QUOTATIONS_READ);
      const parsed = z
        .object({
          quotationId: z.string().uuid(),
          templateId: z.string().uuid().optional().nullable(),
        })
        .parse(args || {});

      const details = await quotationService.getQuotation({
        quotationId: parsed.quotationId,
        actorUser: ctx.user,
        headerWorkspaceId: ctx.workspace.id,
      });

      let template = null;
      const templates = await quotationTemplateService.list({
        workspaceId: ctx.workspace.id,
      });
      if (parsed.templateId) {
        template = templates.find((t) => t.id === parsed.templateId);
        if (!template) {
          throw new BadRequestError('Selected quotation template does not belong to this workspace');
        }
      } else {
        template = templates.find((t) => t.isDefault) || templates[0] || null;
      }

      const quotation = details.quotation;
      return {
        actionType: 'GENERATE_QUOTATION_PDF',
        title: `Generate PDF for ${quotation.quotationNumber}`,
        summary: `Generate an A4 PDF for "${quotation.title}" (${quotation.customerNameSnapshot || 'No customer'})${template ? ` using template "${template.name}"` : ''}.`,
        payload: {
          quotationId: quotation.id,
          templateId: template?.id || null,
        },
        previewData: {
          summary: `Generate PDF for ${quotation.quotationNumber}`,
          fields: {
            Quotation: quotation.quotationNumber,
            Title: quotation.title,
            Customer: quotation.customerNameSnapshot || '—',
            Total: `${quotation.currency} ${quotation.grandTotal}`,
            Template: template?.name || 'Workspace Default',
          },
          quotationId: quotation.id,
          quotationNumber: quotation.quotationNumber,
          templateName: template?.name || 'Workspace Default',
        },
      };
    },
    async execute(payload, ctx) {
      assertPerm(ctx.role, PERMISSIONS.QUOTATIONS_READ);
      const result = await quotationDocumentService.renderPdfBuffer({
        quotationId: payload.quotationId,
        templateId: payload.templateId || null,
        actorUser: ctx.user,
        headerWorkspaceId: ctx.workspace.id,
      });

      return {
        message: `PDF for ${result.quotation.quotationNumber} is ready.`,
        entityType: 'QUOTATION_PDF',
        entityId: result.quotation.id,
        quotationId: result.quotation.id,
        quotationNumber: result.quotation.quotationNumber,
        templateId: result.template?.id || null,
        fileName: result.fileName,
        documentVersion: result.historyEntry.documentVersion,
      };
    },
  },
];
