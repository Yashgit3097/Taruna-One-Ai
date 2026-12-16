export function toTaskDto(task, assignee = null, creator = null, contact = null, lead = null) {
  const now = Date.now();
  const isTerminal = task.status === 'COMPLETED' || task.status === 'CANCELLED';
  const isOverdue = Boolean(
    task.dueAt && !isTerminal && new Date(task.dueAt).getTime() < now
  );

  return {
    id: task.id,
    workspaceId: task.workspaceId,
    title: task.title,
    description: task.description ?? null,
    taskType: task.taskType,
    status: task.status,
    priority: task.priority,
    assignedTo: task.assignedTo ?? null,
    assignee: assignee
      ? {
          id: assignee.id,
          name: assignee.name,
          email: assignee.email,
        }
      : null,
    createdBy: task.createdBy,
    creator: creator
      ? {
          id: creator.id,
          name: creator.name,
          email: creator.email,
        }
      : null,
    relatedEntityType: task.relatedEntityType,
    relatedContactId: task.relatedContactId ?? null,
    relatedContact: contact
      ? {
          id: contact.id,
          fullName: [contact.firstName, contact.lastName].filter(Boolean).join(' '),
          companyName: contact.companyName ?? null,
        }
      : null,
    relatedLeadId: task.relatedLeadId ?? null,
    relatedLead: lead
      ? {
          id: lead.id,
          title: lead.title,
          status: lead.status,
          companyName: lead.companyName ?? null,
        }
      : null,
    dueAt: task.dueAt ?? null,
    reminderAt: task.reminderAt ?? null,
    reminderProcessedAt: task.reminderProcessedAt ?? null,
    completedAt: task.completedAt ?? null,
    completedBy: task.completedBy ?? null,
    completionNote: task.completionNote ?? null,
    cancelledAt: task.cancelledAt ?? null,
    isOverdue,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
  };
}
