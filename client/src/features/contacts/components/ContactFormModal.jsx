import React, { useState } from 'react';
import { X } from 'lucide-react';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Input } from '../../../components/ui/Input.jsx';
import { Select } from '../../../components/ui/Select.jsx';
import { DynamicFieldForm } from '../../crmConfig/components/DynamicFieldsSection.jsx';
import { useWorkspaceCrmConfig } from '../../crmConfig/hooks/useCrmConfig.js';
import { useCreateContactMutation, useUpdateContactMutation } from '../hooks/useContacts.js';

function toFormState(contact) {
  return {
    firstName: contact?.firstName || '',
    lastName: contact?.lastName || '',
    companyName: contact?.companyName || '',
    email: contact?.email || '',
    phone: contact?.phone || '',
    alternatePhone: contact?.alternatePhone || '',
    jobTitle: contact?.jobTitle || '',
    contactType: contact?.contactType || 'PERSON',
    website: contact?.website || '',
    address: contact?.address || '',
    city: contact?.city || '',
    state: contact?.state || '',
    country: contact?.country || '',
    postalCode: contact?.postalCode || '',
    description: contact?.description || '',
    assignedTo: contact?.assignedTo || '',
    tagsText: (contact?.tags || []).join(', '),
    customFields: contact?.customFields || {},
  };
}

export function ContactFormModal({
  open,
  onClose,
  workspaceId,
  contact = null,
  members = [],
}) {
  if (!open) return null;

  return (
    <ContactFormModalContent
      key={contact?.id || 'new'}
      onClose={onClose}
      workspaceId={workspaceId}
      contact={contact}
      members={members}
    />
  );
}

function ContactFormModalContent({ onClose, workspaceId, contact, members }) {
  const isEdit = Boolean(contact?.id);
  const createMutation = useCreateContactMutation(workspaceId);
  const updateMutation = useUpdateContactMutation(workspaceId, contact?.id);
  const activeMutation = isEdit ? updateMutation : createMutation;

  const { data: crmConfig } = useWorkspaceCrmConfig(workspaceId);
  const [form, setForm] = useState(() => toFormState(contact));
  const [errors, setErrors] = useState({});

  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!form.firstName.trim()) {
      nextErrors.firstName = 'First name is required';
    }
    if (form.email.trim() && !form.email.includes('@')) {
      nextErrors.email = 'Please enter a valid email address';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const tags = form.tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const payload = {
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      companyName: form.companyName.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      alternatePhone: form.alternatePhone.trim(),
      jobTitle: form.jobTitle.trim(),
      contactType: form.contactType,
      website: form.website.trim(),
      address: form.address.trim(),
      city: form.city.trim(),
      state: form.state.trim(),
      country: form.country.trim(),
      postalCode: form.postalCode.trim(),
      description: form.description.trim(),
      assignedTo: form.assignedTo || null,
      tags,
      customFields: form.customFields || {},
    };

    try {
      await activeMutation.mutateAsync(payload);
      onClose();
    } catch {
      // handled by activeMutation.error
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="contact-modal-title" className="text-lg font-semibold text-slate-900">
              {isEdit ? 'Edit contact' : 'Add contact'}
            </h2>
            <p className="text-xs text-slate-500">
              {isEdit
                ? 'Update contact information and workspace assignment.'
                : 'Create a new person or company contact in this workspace.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5" noValidate>
          <div className="space-y-5">
            {activeMutation.error && (
              <Alert variant="error">{activeMutation.error.message}</Alert>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                name="firstName"
                label="First name"
                required
                placeholder="Rohan"
                value={form.firstName}
                onChange={(e) => setField('firstName', e.target.value)}
                error={errors.firstName || activeMutation.error?.details?.firstName}
              />
              <Input
                name="lastName"
                label="Last name"
                placeholder="Mehta"
                value={form.lastName}
                onChange={(e) => setField('lastName', e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Select
                name="contactType"
                label="Contact type"
                value={form.contactType}
                onChange={(e) => setField('contactType', e.target.value)}
              >
                <option value="PERSON">Person</option>
                <option value="COMPANY">Company</option>
              </Select>

              <Input
                name="companyName"
                label="Company name"
                placeholder="Mehta Logistics Pvt Ltd"
                value={form.companyName}
                onChange={(e) => setField('companyName', e.target.value)}
              />

              <Input
                name="jobTitle"
                label="Job title"
                placeholder="Managing Director"
                value={form.jobTitle}
                onChange={(e) => setField('jobTitle', e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Input
                name="email"
                type="email"
                label="Email"
                placeholder="rohan@company.com"
                value={form.email}
                onChange={(e) => setField('email', e.target.value)}
                error={errors.email || activeMutation.error?.details?.email}
              />
              <Input
                name="phone"
                type="tel"
                label="Phone"
                placeholder="+91 98200 11223"
                value={form.phone}
                onChange={(e) => setField('phone', e.target.value)}
              />
              <Input
                name="alternatePhone"
                type="tel"
                label="Alternate phone"
                placeholder="+91 22 4000 1122"
                value={form.alternatePhone}
                onChange={(e) => setField('alternatePhone', e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                name="assignedTo"
                label="Assigned employee"
                value={form.assignedTo}
                onChange={(e) => setField('assignedTo', e.target.value)}
              >
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.user.id} value={m.user.id}>
                    {m.user.name} ({m.role})
                  </option>
                ))}
              </Select>

              <Input
                name="website"
                type="url"
                label="Website"
                placeholder="https://company.com"
                value={form.website}
                onChange={(e) => setField('website', e.target.value)}
                error={activeMutation.error?.details?.website}
              />
            </div>

            <Input
              name="address"
              label="Street address"
              placeholder="Plot 14, MIDC Industrial Area"
              value={form.address}
              onChange={(e) => setField('address', e.target.value)}
            />

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Input
                name="city"
                label="City"
                placeholder="Mumbai"
                value={form.city}
                onChange={(e) => setField('city', e.target.value)}
              />
              <Input
                name="state"
                label="State"
                placeholder="Maharashtra"
                value={form.state}
                onChange={(e) => setField('state', e.target.value)}
              />
              <Input
                name="country"
                label="Country"
                placeholder="India"
                value={form.country}
                onChange={(e) => setField('country', e.target.value)}
              />
              <Input
                name="postalCode"
                label="Postal code"
                placeholder="400001"
                value={form.postalCode}
                onChange={(e) => setField('postalCode', e.target.value)}
              />
            </div>

            <Input
              name="tagsText"
              label="Tags"
              placeholder="vip, logistics, enterprise"
              hint="Separate tags with commas"
              value={form.tagsText}
              onChange={(e) => setField('tagsText', e.target.value)}
            />

            <div className="space-y-1.5">
              <label htmlFor="contact-description" className="block text-sm font-medium text-slate-700">
                Description
              </label>
              <textarea
                id="contact-description"
                rows={3}
                placeholder="Key context or background about this contact..."
                value={form.description}
                onChange={(e) => setField('description', e.target.value)}
                className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-200"
              />
            </div>

            <DynamicFieldForm
              fields={crmConfig?.contactFields || []}
              values={form.customFields || {}}
              onChange={(next) => setField('customFields', next)}
              errors={activeMutation.error?.details || {}}
              disabled={activeMutation.isPending}
            />
          </div>

          <div className="mt-6 flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button variant="secondary" onClick={onClose} disabled={activeMutation.isPending}>
              Cancel
            </Button>
            <Button type="submit" loading={activeMutation.isPending}>
              {isEdit ? 'Save changes' : 'Create contact'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
