import { Type } from '@google/genai';
import { z } from 'zod';
import { hasPermission, PERMISSIONS } from '../../../common/auth/permissions.js';
import { BadRequestError, ForbiddenError } from '../../../common/errors/AppError.js';
import { contactService } from '../../contacts/services/contactService.js';
import { automationRuleService } from '../../automation/services/automationRuleService.js';
import { workflowValidationService } from '../../automation/services/workflowValidationService.js';
import { workflowDefinitionSchema } from '../../automation/validators/automationValidators.js';
import { followUpIntelligenceService } from '../../automation/services/followUpIntelligenceService.js';
import { leadService } from '../../leads/services/leadService.js';
import { quotationCalculationService } from '../../quotations/services/quotationCalculationService.js';
import { quotationDocumentService } from '../../quotations/services/quotationDocumentService.js';
import { quotationLifecycleService } from '../../quotations/services/quotationLifecycleService.js';
import { quotationPublicLinkService } from '../../quotations/services/quotationPublicLinkService.js';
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
          templateId: { type: Type.STRING, description: 'Quotation template UUID (optional)' },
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
          customFields: {
            type: Type.OBJECT,
            description: 'Optional workspace-configured quotation custom fields keyed by fieldKey',
          },
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                itemType: { type: Type.STRING, enum: ['PRODUCT', 'SERVICE'] },
                name: { type: Type.STRING },
                description: { type: Type.STRING },
                sku: { type: Type.STRING },
                pricingModel: {
                  type: Type.STRING,
                  enum: ['FIXED', 'PER_UNIT', 'PER_HOUR', 'PER_DAY', 'PER_MONTH', 'PER_YEAR', 'PER_USER', 'PER_USER_PER_YEAR', 'PER_MILESTONE', 'PERCENTAGE', 'CUSTOM'],
                },
                durationValue: { type: Type.NUMBER, description: 'Hours/days/months/years for time-based or PER_USER_PER_YEAR models' },
                billingPeriod: { type: Type.STRING, description: 'Optional period label e.g. year, month, day, hour' },
                percentageBase: { type: Type.NUMBER, description: 'Base amount when pricingModel is PERCENTAGE (unitPrice holds %)' },
                quantity: { type: Type.NUMBER, description: 'Unit count or user count (defaults to 1 for FIXED/PER_MILESTONE)' },
                unit: { type: Type.STRING },
                unitPrice: { type: Type.NUMBER },
                discountType: { type: Type.STRING, enum: ['NONE', 'PERCENTAGE', 'FIXED'] },
                discountValue: { type: Type.NUMBER },
                taxRate: { type: Type.NUMBER },
              },
              required: ['name', 'unitPrice'],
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
  {
    name: 'send_quotation',
    permission: PERMISSIONS.QUOTATIONS_SEND,
    declaration: {
      name: 'send_quotation',
      description:
        'Propose sending a DRAFT quotation to the customer via email with a secure portal link. Requires explicit user confirmation.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          quotationId: { type: Type.STRING, description: 'Quotation UUID' },
          recipientEmail: { type: Type.STRING, description: 'Optional override recipient email' },
          subject: { type: Type.STRING, description: 'Optional email subject' },
          message: { type: Type.STRING, description: 'Optional customer-facing email message' },
          templateId: { type: Type.STRING, description: 'Optional template UUID' },
        },
        required: ['quotationId'],
      },
    },
    async prepare(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.QUOTATIONS_SEND);
      const parsed = z
        .object({
          quotationId: z.string().uuid(),
          recipientEmail: z.string().trim().email().optional(),
          subject: z.string().trim().max(200).optional(),
          message: z.string().trim().max(3000).optional(),
          templateId: z.string().uuid().optional().nullable(),
        })
        .parse(args || {});

      const details = await quotationService.getQuotation({
        quotationId: parsed.quotationId,
        actorUser: ctx.user,
        headerWorkspaceId: ctx.workspace.id,
      });
      const q = details.quotation;
      quotationLifecycleService.assertTransition(q.status, 'SENT');

      const recipientEmail = parsed.recipientEmail || q.customerEmailSnapshot;
      if (!recipientEmail) {
        throw new BadRequestError('Customer email is missing on this quotation; please provide recipientEmail.');
      }

      return {
        actionType: 'SEND_QUOTATION',
        title: `Send ${q.quotationNumber} to ${recipientEmail}`,
        summary: `Send quotation ${q.quotationNumber} (${q.currency} ${q.grandTotal}) to ${recipientEmail}.`,
        payload: {
          quotationId: q.id,
          recipientEmail,
          subject: parsed.subject,
          message: parsed.message,
          templateId: parsed.templateId || null,
        },
        previewData: {
          summary: `Send ${q.quotationNumber} to ${recipientEmail}`,
          fields: {
            Quotation: q.quotationNumber,
            Customer: q.customerNameSnapshot || '—',
            Recipient: recipientEmail,
            Total: `${q.currency} ${q.grandTotal}`,
          },
        },
      };
    },
    async execute(payload, ctx) {
      assertPerm(ctx.role, PERMISSIONS.QUOTATIONS_SEND);
      const res = await quotationService.sendQuotation({
        quotationId: payload.quotationId,
        actorUser: ctx.user,
        headerWorkspaceId: ctx.workspace.id,
        payload,
      });
      return {
        message: `Quotation ${res.quotation.quotationNumber} sent to ${payload.recipientEmail}.`,
        entityType: 'QUOTATION',
        entityId: res.quotation.id,
        quotationNumber: res.quotation.quotationNumber,
      };
    },
  },
  {
    name: 'create_quotation_public_link',
    permission: PERMISSIONS.QUOTATIONS_SEND,
    declaration: {
      name: 'create_quotation_public_link',
      description: 'Propose generating a new customer portal link for a quotation. Requires confirmation.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          quotationId: { type: Type.STRING, description: 'Quotation UUID' },
          expiresInDays: { type: Type.INTEGER, description: 'Link expiry in days (1-90)' },
        },
        required: ['quotationId'],
      },
    },
    async prepare(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.QUOTATIONS_SEND);
      const parsed = z
        .object({
          quotationId: z.string().uuid(),
          expiresInDays: z.coerce.number().int().min(1).max(90).default(15),
        })
        .parse(args || {});

      const details = await quotationService.getQuotation({
        quotationId: parsed.quotationId,
        actorUser: ctx.user,
        headerWorkspaceId: ctx.workspace.id,
      });
      const q = details.quotation;

      return {
        actionType: 'CREATE_QUOTATION_PUBLIC_LINK',
        title: `Create portal link for ${q.quotationNumber}`,
        summary: `Generate a new ${parsed.expiresInDays}-day customer portal link for ${q.quotationNumber} (v${q.currentVersion}).`,
        payload: parsed,
        previewData: {
          summary: `Create customer link for ${q.quotationNumber}`,
          fields: {
            Quotation: q.quotationNumber,
            Version: `v${q.currentVersion}`,
            Expiry: `${parsed.expiresInDays} days`,
          },
        },
      };
    },
    async execute(payload, ctx) {
      assertPerm(ctx.role, PERMISSIONS.QUOTATIONS_SEND);
      const res = await quotationPublicLinkService.generateLink({
        quotationId: payload.quotationId,
        actorUser: ctx.user,
        headerWorkspaceId: ctx.workspace.id,
        expiresInDays: payload.expiresInDays,
      });
      return {
        message: `Customer portal link generated: ${res.publicUrl}`,
        entityType: 'QUOTATION',
        entityId: payload.quotationId,
        publicUrl: res.publicUrl,
      };
    },
  },
  {
    name: 'revoke_quotation_public_link',
    permission: PERMISSIONS.QUOTATIONS_SEND,
    declaration: {
      name: 'revoke_quotation_public_link',
      description: 'Propose revoking an active customer portal link. Requires confirmation.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          quotationId: { type: Type.STRING, description: 'Quotation UUID' },
          linkId: { type: Type.STRING, description: 'Public link UUID' },
        },
        required: ['quotationId', 'linkId'],
      },
    },
    async prepare(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.QUOTATIONS_SEND);
      const parsed = z
        .object({
          quotationId: z.string().uuid(),
          linkId: z.string().uuid(),
        })
        .parse(args || {});
      return {
        actionType: 'REVOKE_QUOTATION_PUBLIC_LINK',
        title: 'Revoke customer portal link',
        summary: 'Revoke the selected customer portal link so it can no longer be accessed.',
        payload: parsed,
        previewData: {
          summary: 'Revoke customer portal link',
          fields: { QuotationId: parsed.quotationId, LinkId: parsed.linkId },
        },
      };
    },
    async execute(payload, ctx) {
      assertPerm(ctx.role, PERMISSIONS.QUOTATIONS_SEND);
      await quotationPublicLinkService.revokeLink({
        quotationId: payload.quotationId,
        linkId: payload.linkId,
        actorUser: ctx.user,
        headerWorkspaceId: ctx.workspace.id,
      });
      return {
        message: 'Customer portal link revoked.',
        entityType: 'QUOTATION',
        entityId: payload.quotationId,
      };
    },
  },
  {
    name: 'revise_quotation',
    permission: PERMISSIONS.QUOTATIONS_REVISE,
    declaration: {
      name: 'revise_quotation',
      description:
        'Propose creating a new draft revision of an existing quotation (e.g. applying a discount or updating items). Requires explicit user confirmation.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          quotationId: { type: Type.STRING, description: 'Quotation UUID' },
          changeSummary: { type: Type.STRING, description: 'Summary of what changed in this revision' },
          discountType: { type: Type.STRING, description: 'NONE, PERCENTAGE, or FIXED' },
          discountValue: { type: Type.NUMBER, description: 'Updated quotation-level discount value' },
          validUntil: { type: Type.STRING, description: 'Optional updated validity date (YYYY-MM-DD)' },
          notes: { type: Type.STRING, description: 'Optional updated customer notes' },
          termsAndConditions: { type: Type.STRING, description: 'Optional updated terms' },
        },
        required: ['quotationId'],
      },
    },
    async prepare(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.QUOTATIONS_REVISE);
      const parsed = z
        .object({
          quotationId: z.string().uuid(),
          changeSummary: z.string().trim().max(500).optional(),
          discountType: z.enum(['NONE', 'PERCENTAGE', 'FIXED']).optional(),
          discountValue: z.coerce.number().min(0).optional(),
          validUntil: z.string().optional(),
          notes: z.string().max(4000).optional(),
          termsAndConditions: z.string().max(6000).optional(),
        })
        .parse(args || {});

      const details = await quotationService.getQuotation({
        quotationId: parsed.quotationId,
        actorUser: ctx.user,
        headerWorkspaceId: ctx.workspace.id,
      });
      const q = details.quotation;
      if (!quotationLifecycleService.canRevise(q.status)) {
        throw new BadRequestError(`Quotation ${q.quotationNumber} in ${q.status} status cannot be revised.`);
      }

      const itemsForCalc = details.items.map((it) => ({
        itemType: it.itemType,
        name: it.name,
        description: it.description,
        sku: it.sku,
        pricingModel: it.pricingModel || 'PER_UNIT',
        billingPeriod: it.billingPeriod || null,
        durationValue: it.durationValue ? Number(it.durationValue) : null,
        percentageBase: it.percentageBase ? Number(it.percentageBase) : null,
        quantity: Number(it.quantity),
        unit: it.unit,
        unitPrice: Number(it.unitPrice),
        discountType: it.discountType,
        discountValue: Number(it.discountValue),
        taxRate: Number(it.taxRate),
      }));

      const calc = quotationCalculationService.calculate({
        items: itemsForCalc,
        discountType: parsed.discountType ?? q.discountType,
        discountValue: parsed.discountValue ?? Number(q.discountValue || 0),
      });

      return {
        actionType: 'REVISE_QUOTATION',
        title: `Revise ${q.quotationNumber} to v${q.currentVersion + 1}`,
        summary: parsed.changeSummary || `Create draft revision v${q.currentVersion + 1} for ${q.quotationNumber}.`,
        payload: parsed,
        previewData: {
          summary: `Revise ${q.quotationNumber} to v${q.currentVersion + 1} (Draft)`,
          fields: {
            Quotation: q.quotationNumber,
            'Current Total': `${q.currency} ${q.grandTotal}`,
            'Revised Total': `${q.currency} ${calc.grandTotal}`,
            'New Version': `v${q.currentVersion + 1}`,
          },
        },
      };
    },
    async execute(payload, ctx) {
      assertPerm(ctx.role, PERMISSIONS.QUOTATIONS_REVISE);
      const res = await quotationService.reviseQuotation({
        quotationId: payload.quotationId,
        actorUser: ctx.user,
        headerWorkspaceId: ctx.workspace.id,
        payload,
      });
      return {
        message: `Created revision v${res.quotation.currentVersion} (DRAFT) for ${res.quotation.quotationNumber}.`,
        entityType: 'QUOTATION',
        entityId: res.quotation.id,
        quotationNumber: res.quotation.quotationNumber,
      };
    },
  },
  {
    name: 'respond_to_negotiation',
    permission: PERMISSIONS.QUOTATIONS_UPDATE,
    declaration: {
      name: 'respond_to_negotiation',
      description: 'Propose updating/resolving a customer negotiation request. Requires confirmation.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          quotationId: { type: Type.STRING, description: 'Quotation UUID' },
          negotiationId: { type: Type.STRING, description: 'Negotiation UUID' },
          status: { type: Type.STRING, description: 'IN_REVIEW, ACCEPTED, DECLINED, or RESOLVED' },
          resolutionNote: { type: Type.STRING, description: 'Resolution note' },
        },
        required: ['quotationId', 'negotiationId', 'status'],
      },
    },
    async prepare(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.QUOTATIONS_UPDATE);
      const parsed = z
        .object({
          quotationId: z.string().uuid(),
          negotiationId: z.string().uuid(),
          status: z.enum(['IN_REVIEW', 'ACCEPTED', 'DECLINED', 'RESOLVED']),
          resolutionNote: z.string().trim().max(1000).optional(),
        })
        .parse(args || {});
      return {
        actionType: 'RESPOND_TO_NEGOTIATION',
        title: `Update negotiation status to ${parsed.status}`,
        summary: `Mark negotiation request as ${parsed.status}.`,
        payload: parsed,
        previewData: {
          summary: `Update negotiation request (${parsed.status})`,
          fields: {
            Status: parsed.status,
            Note: parsed.resolutionNote || '—',
          },
        },
      };
    },
    async execute(payload, ctx) {
      assertPerm(ctx.role, PERMISSIONS.QUOTATIONS_UPDATE);
      await quotationService.respondToNegotiation({
        quotationId: payload.quotationId,
        negotiationId: payload.negotiationId,
        actorUser: ctx.user,
        headerWorkspaceId: ctx.workspace.id,
        payload,
      });
      return {
        message: `Negotiation request updated to ${payload.status}.`,
        entityType: 'QUOTATION',
        entityId: payload.quotationId,
      };
    },
  },
  {
    name: 'change_quotation_template',
    permission: PERMISSIONS.QUOTATIONS_UPDATE,
    declaration: {
      name: 'change_quotation_template',
      description: 'Propose changing the design template assigned to an existing quotation. Requires confirmation.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          quotationId: { type: Type.STRING, description: 'Quotation UUID' },
          templateId: { type: Type.STRING, description: 'Target template UUID' },
        },
        required: ['quotationId', 'templateId'],
      },
    },
    async prepare(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.QUOTATIONS_UPDATE);
      const parsed = z
        .object({
          quotationId: z.string().uuid(),
          templateId: z.string().uuid(),
        })
        .parse(args || {});

      const [details, templates] = await Promise.all([
        quotationService.getQuotation({
          quotationId: parsed.quotationId,
          actorUser: ctx.user,
          headerWorkspaceId: ctx.workspace.id,
        }),
        quotationTemplateService.list({
          workspaceId: ctx.workspace.id,
          workspace: ctx.workspace,
          actorUserId: ctx.user.id,
          activeOnly: true,
        }),
      ]);

      const tpl = templates.find((t) => t.id === parsed.templateId);
      if (!tpl) {
        throw new BadRequestError('Selected quotation template is invalid or inactive');
      }

      return {
        actionType: 'CHANGE_QUOTATION_TEMPLATE',
        title: `Use "${tpl.name}" template for ${details.quotation.quotationNumber}`,
        summary: `Assign template "${tpl.name}" (${tpl.category}) to quotation ${details.quotation.quotationNumber}.`,
        payload: parsed,
        previewData: {
          summary: `Change template to ${tpl.name}`,
          fields: {
            Quotation: details.quotation.quotationNumber,
            Template: tpl.name,
            Category: tpl.category,
          },
        },
      };
    },
    async execute(payload, ctx) {
      assertPerm(ctx.role, PERMISSIONS.QUOTATIONS_UPDATE);
      await quotationService.changeTemplate({
        quotationId: payload.quotationId,
        templateId: payload.templateId,
        actorUser: ctx.user,
        headerWorkspaceId: ctx.workspace.id,
      });
      return {
        message: 'Quotation template updated.',
        entityType: 'QUOTATION',
        entityId: payload.quotationId,
      };
    },
  },
  {
    name: 'bulk_create_follow_up_tasks',
    permission: PERMISSIONS.TASKS_CREATE,
    declaration: {
      name: 'bulk_create_follow_up_tasks',
      description: 'Prepare follow-up tasks for high-priority or stale leads that currently have no open follow-up task. Always requires confirmation.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          filterMode: {
            type: Type.STRING,
            enum: ['HIGH_PRIORITY_NO_TASK', 'STALE_LEADS'],
            description: 'Which eligible leads to target',
          },
          dueInDays: { type: Type.INTEGER, description: 'Days from today for task due date (0-30, default 1)' },
          taskType: { type: Type.STRING, enum: ['CALL', 'EMAIL', 'MEETING', 'FOLLOW_UP'] },
          maxCount: { type: Type.INTEGER, description: 'Max tasks to propose (1-15, default 10)' },
        },
      },
    },
    async buildPreview(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.TASKS_CREATE);
      const parsed = z
        .object({
          filterMode: z.enum(['HIGH_PRIORITY_NO_TASK', 'STALE_LEADS']).default('HIGH_PRIORITY_NO_TASK'),
          dueInDays: z.coerce.number().int().min(0).max(30).default(1),
          taskType: z.enum(['CALL', 'EMAIL', 'MEETING', 'FOLLOW_UP']).default('FOLLOW_UP'),
          maxCount: z.coerce.number().int().min(1).max(15).default(10),
        })
        .parse(args || {});

      const intel = await followUpIntelligenceService.getWorkspaceIntelligence({
        workspace: ctx.workspace,
      });

      const candidates = (
        parsed.filterMode === 'STALE_LEADS' ? intel.staleLeads : intel.prioritizedLeads
      )
        .filter((l) =>
          parsed.filterMode === 'STALE_LEADS'
            ? true
            : l.category === 'HIGH' && l.reasons.some((r) => r.includes('No upcoming follow-up'))
        )
        .slice(0, parsed.maxCount);

      if (candidates.length === 0) {
        throw new BadRequestError('No eligible leads found that need follow-up tasks.');
      }

      const dueAt = new Date(Date.now() + parsed.dueInDays * 24 * 60 * 60 * 1000).toISOString();
      const targetTasks = candidates.map((l) => ({
        leadId: l.id,
        leadTitle: l.title,
        title: `Follow up: ${l.title}`,
        taskType: parsed.taskType,
        priority: l.category === 'HIGH' ? 'HIGH' : 'MEDIUM',
        assignedTo: l.assignedTo || ctx.user.id,
        dueAt,
      }));

      return {
        actionType: 'BULK_CREATE_FOLLOW_UP_TASKS',
        title: `Create ${targetTasks.length} follow-up tasks`,
        summary: `Prepare ${targetTasks.length} ${parsed.taskType.toLowerCase()} tasks for eligible leads.`,
        actionPayload: { targetTasks },
        previewData: {
          summary: `Create ${targetTasks.length} follow-up tasks`,
          fields: {
            Count: String(targetTasks.length),
            'Target Leads': targetTasks.map((t) => t.leadTitle).join(', '),
            'Task Type': parsed.taskType,
          },
        },
      };
    },
    async execute(payload, ctx) {
      assertPerm(ctx.role, PERMISSIONS.TASKS_CREATE);
      const createdIds = [];
      for (const item of payload.targetTasks || []) {
        const res = await taskService.createTask({
          workspaceId: ctx.workspace.id,
          actorUser: ctx.user,
          actorRole: ctx.role,
          payload: {
            title: item.title,
            taskType: item.taskType,
            priority: item.priority,
            relatedLeadId: item.leadId,
            assignedTo: item.assignedTo,
            dueAt: item.dueAt,
          },
        });
        createdIds.push(res.id);
      }
      return {
        message: `Created ${createdIds.length} follow-up tasks.`,
        createdCount: createdIds.length,
        createdIds,
      };
    },
  },
  {
    name: 'create_workflow_draft',
    permission: PERMISSIONS.AUTOMATION_MANAGE,
    declaration: {
      name: 'create_workflow_draft',
      description: 'Create a validated visual CRM workflow draft (always saved as DRAFT, never auto-published). Requires explicit user confirmation.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          description: { type: Type.STRING },
          workflowDefinition: {
            type: Type.OBJECT,
            description: 'Validated workflow graph with schemaVersion: 1, nodes, and edges',
          },
        },
        required: ['name', 'workflowDefinition'],
      },
    },
    async buildPreview(args, ctx) {
      assertPerm(ctx.role, PERMISSIONS.AUTOMATION_MANAGE);
      const parsed = z
        .object({
          name: z.string().trim().min(2).max(150),
          description: z.string().trim().max(1000).optional(),
          workflowDefinition: workflowDefinitionSchema,
        })
        .parse(args);

      const validation = await workflowValidationService.validateWorkflow({
        workspaceId: ctx.workspace.id,
        definition: parsed.workflowDefinition,
      });
      if (!validation.valid) {
        throw new BadRequestError(`Workflow validation failed: ${validation.errors.join(' ')}`);
      }

      const trig = parsed.workflowDefinition.nodes.find((n) => n.kind === 'TRIGGER');
      return {
        actionType: 'CREATE_WORKFLOW_DRAFT',
        title: `Save Draft Workflow "${parsed.name}"`,
        summary: `Create DRAFT workflow "${parsed.name}" with ${parsed.workflowDefinition.nodes.length} nodes (Trigger: ${trig?.subtype}).`,
        actionPayload: parsed,
        previewData: {
          summary: `Save Draft Workflow "${parsed.name}"`,
          fields: {
            Name: parsed.name,
            Trigger: trig?.subtype || 'LEAD_CREATED',
            Nodes: String(parsed.workflowDefinition.nodes.length),
            Status: 'DRAFT (requires manual publish)',
          },
        },
      };
    },
    async execute(payload, ctx) {
      assertPerm(ctx.role, PERMISSIONS.AUTOMATION_MANAGE);
      const rule = await automationRuleService.createRule({
        workspaceId: ctx.workspace.id,
        actorUser: ctx.user,
        payload: {
          name: payload.name,
          description: payload.description || null,
          workflowStatus: 'DRAFT',
          workflowDefinition: payload.workflowDefinition,
        },
      });
      return {
        message: `Draft workflow "${rule.name}" created. Open Visual Workflow Builder to test and publish.`,
        entityType: 'WORKFLOW',
        entityId: rule.id,
        rule,
      };
    },
  },
];
