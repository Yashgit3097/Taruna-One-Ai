import { relations } from 'drizzle-orm';
import {
  aiConversations,
  aiMessages,
  aiPendingActions,
  aiUsage,
  contacts,
  crmActivities,
  leads,
  notifications,
  passwordResetTokens,
  quotationActivities,
  quotationAcceptances,
  quotationCounters,
  quotationDocuments,
  quotationEmailLogs,
  quotationItems,
  quotationNegotiations,
  quotationPublicLinks,
  quotationRejections,
  quotations,
  quotationTemplates,
  quotationVersions,
  sessions,
  tasks,
  users,
  workspaceActivityTypes,
  workspaceCrmFields,
  workspaceCrmProfiles,
  workspaceInvitations,
  workspaceLeadStages,
  workspaceMembers,
  workspaces,
} from '../schema/index.js';

export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
  ownedWorkspaces: many(workspaces),
  memberships: many(workspaceMembers),
  sentInvitations: many(workspaceInvitations),
  passwordResetTokens: many(passwordResetTokens),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, {
    fields: [sessions.userId],
    references: [users.id],
  }),
}));

export const workspacesRelations = relations(workspaces, ({ one, many }) => ({
  owner: one(users, {
    fields: [workspaces.ownerId],
    references: [users.id],
  }),
  members: many(workspaceMembers),
  invitations: many(workspaceInvitations),
}));

export const workspaceMembersRelations = relations(workspaceMembers, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [workspaceMembers.workspaceId],
    references: [workspaces.id],
  }),
  user: one(users, {
    fields: [workspaceMembers.userId],
    references: [users.id],
  }),
}));

export const workspaceInvitationsRelations = relations(workspaceInvitations, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [workspaceInvitations.workspaceId],
    references: [workspaces.id],
  }),
  invitedBy: one(users, {
    fields: [workspaceInvitations.invitedByUserId],
    references: [users.id],
  }),
}));

export const passwordResetTokensRelations = relations(passwordResetTokens, ({ one }) => ({
  user: one(users, {
    fields: [passwordResetTokens.userId],
    references: [users.id],
  }),
}));

export const contactsRelations = relations(contacts, ({ one, many }) => ({
  workspace: one(workspaces, {
    fields: [contacts.workspaceId],
    references: [workspaces.id],
  }),
  assignee: one(users, {
    fields: [contacts.assignedTo],
    references: [users.id],
  }),
  creator: one(users, {
    fields: [contacts.createdBy],
    references: [users.id],
  }),
  leads: many(leads),
}));

export const leadsRelations = relations(leads, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [leads.workspaceId],
    references: [workspaces.id],
  }),
  contact: one(contacts, {
    fields: [leads.contactId],
    references: [contacts.id],
  }),
  assignee: one(users, {
    fields: [leads.assignedTo],
    references: [users.id],
  }),
  creator: one(users, {
    fields: [leads.createdBy],
    references: [users.id],
  }),
}));

export const crmActivitiesRelations = relations(crmActivities, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [crmActivities.workspaceId],
    references: [workspaces.id],
  }),
  actor: one(users, {
    fields: [crmActivities.actorUserId],
    references: [users.id],
  }),
}));

export const tasksRelations = relations(tasks, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [tasks.workspaceId],
    references: [workspaces.id],
  }),
  assignee: one(users, {
    fields: [tasks.assignedTo],
    references: [users.id],
  }),
  creator: one(users, {
    fields: [tasks.createdBy],
    references: [users.id],
  }),
  relatedContact: one(contacts, {
    fields: [tasks.relatedContactId],
    references: [contacts.id],
  }),
  relatedLead: one(leads, {
    fields: [tasks.relatedLeadId],
    references: [leads.id],
  }),
}));

export const notificationsRelations = relations(notifications, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [notifications.workspaceId],
    references: [workspaces.id],
  }),
  recipient: one(users, {
    fields: [notifications.recipientUserId],
    references: [users.id],
  }),
}));

export const aiConversationsRelations = relations(aiConversations, ({ one, many }) => ({
  workspace: one(workspaces, {
    fields: [aiConversations.workspaceId],
    references: [workspaces.id],
  }),
  user: one(users, {
    fields: [aiConversations.userId],
    references: [users.id],
  }),
  messages: many(aiMessages),
  pendingActions: many(aiPendingActions),
}));

export const aiMessagesRelations = relations(aiMessages, ({ one }) => ({
  conversation: one(aiConversations, {
    fields: [aiMessages.conversationId],
    references: [aiConversations.id],
  }),
}));

export const aiPendingActionsRelations = relations(aiPendingActions, ({ one }) => ({
  conversation: one(aiConversations, {
    fields: [aiPendingActions.conversationId],
    references: [aiConversations.id],
  }),
  workspace: one(workspaces, {
    fields: [aiPendingActions.workspaceId],
    references: [workspaces.id],
  }),
  user: one(users, {
    fields: [aiPendingActions.userId],
    references: [users.id],
  }),
}));

export const aiUsageRelations = relations(aiUsage, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [aiUsage.workspaceId],
    references: [workspaces.id],
  }),
  user: one(users, {
    fields: [aiUsage.userId],
    references: [users.id],
  }),
}));

export const quotationsRelations = relations(quotations, ({ one, many }) => ({
  workspace: one(workspaces, {
    fields: [quotations.workspaceId],
    references: [workspaces.id],
  }),
  contact: one(contacts, {
    fields: [quotations.contactId],
    references: [contacts.id],
  }),
  lead: one(leads, {
    fields: [quotations.leadId],
    references: [leads.id],
  }),
  creator: one(users, {
    fields: [quotations.createdBy],
    references: [users.id],
  }),
  assignee: one(users, {
    fields: [quotations.assignedTo],
    references: [users.id],
  }),
  items: many(quotationItems),
  versions: many(quotationVersions),
  activities: many(quotationActivities),
}));

export const quotationItemsRelations = relations(quotationItems, ({ one }) => ({
  quotation: one(quotations, {
    fields: [quotationItems.quotationId],
    references: [quotations.id],
  }),
}));

export const quotationVersionsRelations = relations(quotationVersions, ({ one }) => ({
  quotation: one(quotations, {
    fields: [quotationVersions.quotationId],
    references: [quotations.id],
  }),
  creator: one(users, {
    fields: [quotationVersions.createdBy],
    references: [users.id],
  }),
}));

export const quotationActivitiesRelations = relations(quotationActivities, ({ one }) => ({
  quotation: one(quotations, {
    fields: [quotationActivities.quotationId],
    references: [quotations.id],
  }),
  actor: one(users, {
    fields: [quotationActivities.performedBy],
    references: [users.id],
  }),
}));

export const quotationTemplatesRelations = relations(quotationTemplates, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [quotationTemplates.workspaceId],
    references: [workspaces.id],
  }),
  creator: one(users, {
    fields: [quotationTemplates.createdBy],
    references: [users.id],
  }),
}));

export const quotationCountersRelations = relations(quotationCounters, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [quotationCounters.workspaceId],
    references: [workspaces.id],
  }),
}));

export const quotationDocumentsRelations = relations(quotationDocuments, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [quotationDocuments.workspaceId],
    references: [workspaces.id],
  }),
  quotation: one(quotations, {
    fields: [quotationDocuments.quotationId],
    references: [quotations.id],
  }),
  template: one(quotationTemplates, {
    fields: [quotationDocuments.templateId],
    references: [quotationTemplates.id],
  }),
  generator: one(users, {
    fields: [quotationDocuments.generatedBy],
    references: [users.id],
  }),
}));

export const quotationPublicLinksRelations = relations(quotationPublicLinks, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [quotationPublicLinks.workspaceId],
    references: [workspaces.id],
  }),
  quotation: one(quotations, {
    fields: [quotationPublicLinks.quotationId],
    references: [quotations.id],
  }),
  creator: one(users, {
    fields: [quotationPublicLinks.createdBy],
    references: [users.id],
  }),
}));

export const quotationNegotiationsRelations = relations(quotationNegotiations, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [quotationNegotiations.workspaceId],
    references: [workspaces.id],
  }),
  quotation: one(quotations, {
    fields: [quotationNegotiations.quotationId],
    references: [quotations.id],
  }),
  resolver: one(users, {
    fields: [quotationNegotiations.resolvedBy],
    references: [users.id],
  }),
}));

export const quotationAcceptancesRelations = relations(quotationAcceptances, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [quotationAcceptances.workspaceId],
    references: [workspaces.id],
  }),
  quotation: one(quotations, {
    fields: [quotationAcceptances.quotationId],
    references: [quotations.id],
  }),
}));

export const quotationRejectionsRelations = relations(quotationRejections, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [quotationRejections.workspaceId],
    references: [workspaces.id],
  }),
  quotation: one(quotations, {
    fields: [quotationRejections.quotationId],
    references: [quotations.id],
  }),
}));

export const quotationEmailLogsRelations = relations(quotationEmailLogs, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [quotationEmailLogs.workspaceId],
    references: [workspaces.id],
  }),
  quotation: one(quotations, {
    fields: [quotationEmailLogs.quotationId],
    references: [quotations.id],
  }),
  template: one(quotationTemplates, {
    fields: [quotationEmailLogs.templateId],
    references: [quotationTemplates.id],
  }),
  sender: one(users, {
    fields: [quotationEmailLogs.sentBy],
    references: [users.id],
  }),
}));

export const workspaceCrmProfilesRelations = relations(workspaceCrmProfiles, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [workspaceCrmProfiles.workspaceId],
    references: [workspaces.id],
  }),
}));

export const workspaceCrmFieldsRelations = relations(workspaceCrmFields, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [workspaceCrmFields.workspaceId],
    references: [workspaces.id],
  }),
}));

export const workspaceLeadStagesRelations = relations(workspaceLeadStages, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [workspaceLeadStages.workspaceId],
    references: [workspaces.id],
  }),
}));

export const workspaceActivityTypesRelations = relations(workspaceActivityTypes, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [workspaceActivityTypes.workspaceId],
    references: [workspaces.id],
  }),
}));
