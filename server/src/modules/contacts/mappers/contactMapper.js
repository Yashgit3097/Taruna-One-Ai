export function toContactDto(contact, assignee = null) {
  return {
    id: contact.id,
    workspaceId: contact.workspaceId,
    firstName: contact.firstName,
    lastName: contact.lastName || '',
    fullName: [contact.firstName, contact.lastName].filter(Boolean).join(' '),
    companyName: contact.companyName ?? null,
    email: contact.email ?? null,
    phone: contact.phone ?? null,
    alternatePhone: contact.alternatePhone ?? null,
    jobTitle: contact.jobTitle ?? null,
    contactType: contact.contactType,
    website: contact.website ?? null,
    address: contact.address ?? null,
    city: contact.city ?? null,
    state: contact.state ?? null,
    country: contact.country ?? null,
    postalCode: contact.postalCode ?? null,
    description: contact.description ?? null,
    tags: contact.tags || [],
    customFields: contact.customFields || {},
    assignedTo: contact.assignedTo ?? null,
    assignee: assignee
      ? {
          id: assignee.id,
          name: assignee.name,
          email: assignee.email,
        }
      : null,
    createdBy: contact.createdBy,
    createdAt: contact.createdAt,
    updatedAt: contact.updatedAt,
  };
}
