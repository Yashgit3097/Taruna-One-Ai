export function toLeadDto(lead, assignee = null, contact = null) {
  return {
    id: lead.id,
    workspaceId: lead.workspaceId,
    title: lead.title,
    contactId: lead.contactId ?? null,
    contact: contact
      ? {
          id: contact.id,
          fullName: [contact.firstName, contact.lastName].filter(Boolean).join(' '),
          email: contact.email ?? null,
          companyName: contact.companyName ?? null,
        }
      : null,
    companyName: lead.companyName ?? null,
    email: lead.email ?? null,
    phone: lead.phone ?? null,
    source: lead.source,
    status: lead.status,
    estimatedValue: Number(lead.estimatedValue || 0),
    priority: lead.priority,
    assignedTo: lead.assignedTo ?? null,
    assignee: assignee
      ? {
          id: assignee.id,
          name: assignee.name,
          email: assignee.email,
        }
      : null,
    expectedClosingDate: lead.expectedClosingDate ?? null,
    description: lead.description ?? null,
    customFields: lead.customFields || {},
    createdBy: lead.createdBy,
    createdAt: lead.createdAt,
    updatedAt: lead.updatedAt,
  };
}
