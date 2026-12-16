import { z } from 'zod';

export const createConversationSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
});

export const renameConversationSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
});

export const conversationIdParamSchema = z.object({
  conversationId: z.string().uuid('Invalid conversation ID'),
});

export const actionIdParamSchema = z.object({
  actionId: z.string().uuid('Invalid action ID'),
});

export const sendMessageSchema = z.object({
  content: z.string().trim().min(1, 'Message cannot be empty').max(4000),
  stream: z.boolean().optional().default(false),
});
