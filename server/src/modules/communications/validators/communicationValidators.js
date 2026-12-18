import { z } from 'zod';

const noHtml = (v) => !/[<>]/.test(String(v || ''));

export const createChannelSchema = z.object({
  channelType: z.enum(['EMAIL', 'WHATSAPP']),
  provider: z.enum(['SMTP_WEBHOOK', 'META_WHATSAPP_CLOUD']),
  displayName: z.string().trim().min(2).max(120).refine(noHtml, 'HTML tags are not permitted'),
  connectionConfig: z.record(z.string(), z.any()).default({}),
  secrets: z.record(z.string(), z.string()).optional().default({}),
});

export const updateChannelSchema = createChannelSchema
  .partial()
  .refine((d) => Object.keys(d).length > 0, 'At least one field is required');

export const sendMessageSchema = z.object({
  channelType: z.enum(['EMAIL', 'WHATSAPP']).default('EMAIL'),
  channelId: z.string().uuid().optional().nullable(),
  to: z.string().trim().max(255).optional(),
  cc: z.array(z.string().trim().email()).max(10).optional().default([]),
  bcc: z.array(z.string().trim().email()).max(10).optional().default([]),
  subject: z.string().trim().max(300).optional().default(''),
  body: z.string().max(10000).optional().default(''),
  contactId: z.string().uuid().optional().nullable(),
  leadId: z.string().uuid().optional().nullable(),
  templateName: z.string().trim().max(120).optional().nullable(),
  templateVariables: z.array(z.string().max(200)).max(10).optional().default([]),
  attachments: z
    .array(
      z.object({
        fileName: z.string().trim().min(1).max(160),
        mimeType: z.string().trim().min(3).max(80),
        fileSize: z.coerce.number().int().min(0).max(10 * 1024 * 1024),
      })
    )
    .max(5)
    .optional()
    .default([]),
});

export const internalNoteSchema = z.object({
  body: z.string().trim().min(1).max(5000),
});

export const updateConversationSchema = z
  .object({
    status: z.enum(['OPEN', 'PENDING', 'CLOSED', 'ARCHIVED']).optional(),
    unreadCount: z.coerce.number().int().min(0).max(999).optional(),
    contactId: z.string().uuid().nullable().optional(),
    leadId: z.string().uuid().nullable().optional(),
  })
  .refine((d) => Object.keys(d).length > 0, 'At least one field is required');

export const assignConversationSchema = z.object({
  assignedUserId: z.string().uuid().nullable(),
});

export const createTemplateSchema = z.object({
  name: z.string().trim().min(2).max(150).refine(noHtml, 'HTML tags are not permitted'),
  channelType: z.enum(['EMAIL', 'WHATSAPP']),
  subject: z.string().trim().max(300).optional().nullable(),
  body: z.string().trim().min(1).max(8000),
  whatsappTemplateName: z.string().trim().max(120).optional().nullable(),
  variables: z.array(z.string().trim().max(60)).max(20).optional().default([]),
  isActive: z.boolean().default(true),
});

export const updateTemplateSchema = createTemplateSchema
  .partial()
  .refine((d) => Object.keys(d).length > 0, 'At least one field is required');

export const draftReplySchema = z.object({
  goal: z.string().trim().max(500).optional(),
  tone: z.enum(['Professional', 'Friendly', 'Formal', 'Concise']).default('Professional'),
});

export const uuidParam = (key) => z.object({ [key]: z.string().uuid(`Invalid ${key}`) });
