import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { contacts } from './contacts.js';
import { leads } from './leads.js';
import { users } from './users.js';
import { workspaces } from './workspaces.js';

export const communicationChannels = pgTable(
  'communication_channels',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    channelType: varchar('channel_type', { length: 30 }).notNull(), // EMAIL | WHATSAPP
    provider: varchar('provider', { length: 40 }).notNull(), // SMTP_WEBHOOK | META_WHATSAPP_CLOUD
    displayName: varchar('display_name', { length: 120 }).notNull(),
    connectionConfig: jsonb('connection_config').notNull().default({}),
    encryptedSecrets: text('encrypted_secrets'),
    connectionStatus: varchar('connection_status', { length: 30 })
      .notNull()
      .default('CONFIGURATION_REQUIRED'),
    lastError: text('last_error'),
    lastSyncedAt: timestamp('last_synced_at', { withTimezone: true }),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    updatedBy: uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('comm_channels_ws_type_idx').on(table.workspaceId, table.channelType),
  ]
);

export const conversations = pgTable(
  'conversations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    channelId: uuid('channel_id').references(() => communicationChannels.id, {
      onDelete: 'set null',
    }),
    channelType: varchar('channel_type', { length: 30 }).notNull(), // EMAIL | WHATSAPP
    contactId: uuid('contact_id').references(() => contacts.id, { onDelete: 'set null' }),
    leadId: uuid('lead_id').references(() => leads.id, { onDelete: 'set null' }),
    assignedUserId: uuid('assigned_user_id').references(() => users.id, { onDelete: 'set null' }),
    subject: varchar('subject', { length: 300 }),
    externalThreadId: varchar('external_thread_id', { length: 255 }),
    participantIdentifier: varchar('participant_identifier', { length: 255 }).notNull(),
    participantName: varchar('participant_name', { length: 200 }),
    status: varchar('status', { length: 20 }).notNull().default('OPEN'), // OPEN | PENDING | CLOSED | ARCHIVED
    unreadCount: integer('unread_count').notNull().default(0),
    lastMessagePreview: varchar('last_message_preview', { length: 300 }),
    lastMessageAt: timestamp('last_message_at', { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('conversations_ws_status_idx').on(table.workspaceId, table.status, table.lastMessageAt),
    index('conversations_ws_participant_idx').on(
      table.workspaceId,
      table.channelType,
      table.participantIdentifier
    ),
    index('conversations_ws_contact_idx').on(table.workspaceId, table.contactId),
    index('conversations_ws_lead_idx').on(table.workspaceId, table.leadId),
  ]
);

export const communicationMessages = pgTable(
  'communication_messages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    direction: varchar('direction', { length: 20 }).notNull(), // INBOUND | OUTBOUND | INTERNAL_NOTE
    channelType: varchar('channel_type', { length: 20 }).notNull(), // EMAIL | WHATSAPP | INTERNAL
    subject: varchar('subject', { length: 300 }),
    body: text('body').notNull(),
    providerMessageId: varchar('provider_message_id', { length: 255 }),
    inReplyTo: varchar('in_reply_to', { length: 255 }),
    referencesHeader: text('references_header'),
    deliveryStatus: varchar('delivery_status', { length: 30 }).notNull().default('SUBMITTED'),
    deliveryError: text('delivery_error'),
    senderUserId: uuid('sender_user_id').references(() => users.id, { onDelete: 'set null' }),
    senderMetadata: jsonb('sender_metadata').notNull().default({}),
    attachments: jsonb('attachments').notNull().default([]),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    receivedAt: timestamp('received_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('comm_messages_conv_idx').on(table.conversationId, table.createdAt),
    uniqueIndex('comm_messages_provider_uidx').on(table.workspaceId, table.providerMessageId),
  ]
);

export const communicationTemplates = pgTable(
  'communication_templates',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 150 }).notNull(),
    channelType: varchar('channel_type', { length: 20 }).notNull(), // EMAIL | WHATSAPP
    subject: varchar('subject', { length: 300 }),
    body: text('body').notNull(),
    whatsappTemplateName: varchar('whatsapp_template_name', { length: 120 }),
    variables: jsonb('variables').notNull().default([]),
    isActive: boolean('is_active').notNull().default(true),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    updatedBy: uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('comm_templates_ws_idx').on(table.workspaceId, table.channelType, table.isActive),
  ]
);
