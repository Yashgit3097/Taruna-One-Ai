import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Card } from '../../../components/ui/Card.jsx';
import { Input } from '../../../components/ui/Input.jsx';
import { Select } from '../../../components/ui/Select.jsx';
import { useContacts } from '../../contacts/hooks/useContacts.js';
import { useLeads } from '../../leads/hooks/useLeads.js';
import { useWorkspaceMembers } from '../../workspaces/hooks/useWorkspaces.js';
import { DynamicFieldForm } from '../../crmConfig/components/DynamicFieldsSection.jsx';
import { useWorkspaceCrmConfig } from '../../crmConfig/hooks/useCrmConfig.js';
import { useQuotationTemplates } from '../hooks/useQuotations.js';
import {
  calculateQuotationPreview,
  createEmptyLineItem,
} from '../utils/quotationCalculations.js';
import { addDaysToDateInput, toLocalDateInput } from '../utils/quotationFormatters.js';
import { QuotationCustomerSelector } from './QuotationCustomerSelector.jsx';
import { QuotationItemEditor } from './QuotationItemEditor.jsx';
import { QuotationTotals } from './QuotationTotals.jsx';

const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD'];

function buildInitialState(initialData, workspace) {
  const q = initialData?.quotation;
  const items = initialData?.items;

  return {
    title: q?.title || '',
    contactId: q?.contactId || '',
    leadId: q?.leadId || '',
    templateId: q?.templateId || '',
    assignedTo: q?.assignedTo || '',
    issueDate: q?.issueDate ? toLocalDateInput(q.issueDate) : toLocalDateInput(new Date()),
    validUntil: q?.validUntil ? toLocalDateInput(q.validUntil) : addDaysToDateInput(15),
    currency: q?.currency || workspace?.currency || 'INR',
    discountType: q?.discountType || 'NONE',
    discountValue: q?.discountValue !== undefined ? String(q.discountValue) : '0',
    customerNameSnapshot: q?.customerNameSnapshot || '',
    customerEmailSnapshot: q?.customerEmailSnapshot || '',
    customerPhoneSnapshot: q?.customerPhoneSnapshot || '',
    customerAddressSnapshot: q?.customerAddressSnapshot || '',
    notes: q?.notes || '',
    termsAndConditions: q?.termsAndConditions || '',
    internalRemarks: q?.internalRemarks || '',
    customFields: q?.customFields || {},
    items:
      items && items.length > 0
        ? items.map((it) => ({
            itemType: it.itemType || 'PRODUCT',
            name: it.name || '',
            description: it.description || '',
            sku: it.sku || '',
            quantity: String(Number(it.quantity || 1)),
            unit: it.unit || 'unit',
            unitPrice: String(it.unitPrice ?? 0),
            discountType: it.discountType || 'NONE',
            discountValue: String(it.discountValue ?? 0),
            taxRate: String(it.taxRate ?? 0),
          }))
        : [createEmptyLineItem()],
  };
}

export function QuotationEditorForm({
  workspaceId,
  workspace,
  mode = 'create',
  initialData = null,
  canAssign = true,
  onSubmit,
  submitting = false,
  serverError = null,
  backTo,
}) {
  const [form, setForm] = useState(() => buildInitialState(initialData, workspace));
  const [fieldErrors, setFieldErrors] = useState({});
  const [itemErrors, setItemErrors] = useState({});

  const { data: contactsData } = useContacts(workspaceId, { limit: 100 });
  const { data: leadsData } = useLeads(workspaceId, { limit: 100 });
  const { data: members = [] } = useWorkspaceMembers(workspaceId);
  const { data: templates = [] } = useQuotationTemplates(workspaceId, { activeOnly: true });
  const { data: crmConfig } = useWorkspaceCrmConfig(workspaceId);

  const contacts = contactsData?.items || [];
  const leads = leadsData?.items || [];

  const preview = calculateQuotationPreview({
    items: form.items,
    discountType: form.discountType,
    discountValue: form.discountValue,
  });

  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const handleSelectContact = (nextId, contact) => {
    setForm((prev) => {
      if (!contact) {
        return { ...prev, contactId: nextId };
      }
      const address = [
        contact.address,
        contact.city,
        contact.state,
        contact.postalCode,
        contact.country,
      ]
        .filter(Boolean)
        .join(', ');
      return {
        ...prev,
        contactId: nextId,
        customerNameSnapshot: contact.fullName
          ? `${contact.fullName}${contact.companyName ? ` (${contact.companyName})` : ''}`
          : prev.customerNameSnapshot,
        customerEmailSnapshot: contact.email || prev.customerEmailSnapshot,
        customerPhoneSnapshot: contact.phone || prev.customerPhoneSnapshot,
        customerAddressSnapshot: address || prev.customerAddressSnapshot,
      };
    });
  };

  const validateAndSubmit = async () => {
    const nextErrors = {};
    const nextItemErrors = {};

    if (form.title.trim().length < 2) {
      nextErrors.title = 'Quotation title must be at least 2 characters';
    }
    if (!form.issueDate) nextErrors.issueDate = 'Issue date is required';
    if (!form.validUntil) nextErrors.validUntil = 'Valid until date is required';
    if (form.issueDate && form.validUntil && form.validUntil < form.issueDate) {
      nextErrors.validUntil = 'Validity date cannot precede issue date';
    }

    if (form.items.length === 0) {
      nextErrors.items = 'Please add at least one line item';
    } else {
      form.items.forEach((it, idx) => {
        const rowErr = {};
        if (!it.name.trim()) rowErr.name = 'Required';
        if (!(Number(it.quantity) > 0)) rowErr.quantity = 'Must be > 0';
        if (Number(it.unitPrice) < 0 || Number.isNaN(Number(it.unitPrice))) {
          rowErr.unitPrice = 'Must be >= 0';
        }
        const discVal = Number(it.discountValue || 0);
        if (it.discountType === 'PERCENTAGE' && (discVal < 0 || discVal > 100)) {
          rowErr.discountValue = '0–100%';
        } else if (it.discountType === 'FIXED') {
          const lineSub = Number(it.quantity || 0) * Number(it.unitPrice || 0);
          if (discVal < 0 || discVal > lineSub) {
            rowErr.discountValue = 'Exceeds subtotal';
          }
        }
        const tax = Number(it.taxRate || 0);
        if (tax < 0 || tax > 100) rowErr.taxRate = '0–100%';
        if (Object.keys(rowErr).length > 0) nextItemErrors[idx] = rowErr;
      });
    }

    const qDisc = Number(form.discountValue || 0);
    if (form.discountType === 'PERCENTAGE' && (qDisc < 0 || qDisc > 100)) {
      nextErrors.discount = 'Percentage must be between 0 and 100';
    } else if (form.discountType === 'FIXED') {
      const net = preview.totals.subtotal - preview.totals.itemDiscounts;
      if (qDisc < 0 || qDisc > net) {
        nextErrors.discount = 'Discount cannot exceed net subtotal';
      }
    }

    setFieldErrors(nextErrors);
    setItemErrors(nextItemErrors);
    if (Object.keys(nextErrors).length > 0 || Object.keys(nextItemErrors).length > 0) {
      return;
    }

    const payload = {
      title: form.title.trim(),
      contactId: form.contactId || null,
      leadId: form.leadId || null,
      templateId: form.templateId || null,
      ...(canAssign ? { assignedTo: form.assignedTo || null } : {}),
      issueDate: form.issueDate,
      validUntil: form.validUntil,
      currency: form.currency,
      discountType: form.discountType,
      discountValue: form.discountType === 'NONE' ? 0 : Number(form.discountValue || 0),
      ...(mode === 'create'
        ? {
            customerNameSnapshot: form.customerNameSnapshot.trim(),
            customerEmailSnapshot: form.customerEmailSnapshot.trim(),
            customerPhoneSnapshot: form.customerPhoneSnapshot.trim(),
            customerAddressSnapshot: form.customerAddressSnapshot.trim(),
          }
        : {}),
      items: form.items.map((it, idx) => ({
        itemType: it.itemType,
        name: it.name.trim(),
        description: it.description.trim(),
        sku: it.sku.trim(),
        quantity: Number(it.quantity),
        unit: it.unit.trim() || 'unit',
        unitPrice: Number(it.unitPrice),
        discountType: it.discountType,
        discountValue: it.discountType === 'NONE' ? 0 : Number(it.discountValue || 0),
        taxRate: Number(it.taxRate || 0),
        sortOrder: idx,
      })),
      notes: form.notes.trim(),
      termsAndConditions: form.termsAndConditions.trim(),
      internalRemarks: form.internalRemarks.trim(),
      customFields: form.customFields || {},
    };

    await onSubmit(payload);
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <Link
            to={backTo}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Quotations
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            {mode === 'edit'
              ? `Edit ${initialData?.quotation?.quotationNumber || 'Quotation'}`
              : 'New Quotation'}
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          <Link to={backTo}>
            <Button variant="secondary" disabled={submitting}>
              Cancel
            </Button>
          </Link>
          <Button onClick={validateAndSubmit} loading={submitting}>
            Save Draft
          </Button>
        </div>
      </div>

      {serverError && <Alert variant="error">{serverError.message}</Alert>}
      {fieldErrors.items && <Alert variant="error">{fieldErrors.items}</Alert>}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left / Main Column */}
        <div className="space-y-6 lg:col-span-2">
          <QuotationCustomerSelector
            contacts={contacts}
            leads={leads}
            contactId={form.contactId}
            leadId={form.leadId}
            customerNameSnapshot={form.customerNameSnapshot}
            customerEmailSnapshot={form.customerEmailSnapshot}
            customerPhoneSnapshot={form.customerPhoneSnapshot}
            customerAddressSnapshot={form.customerAddressSnapshot}
            onSelectContact={handleSelectContact}
            onSelectLead={(leadId) => setField('leadId', leadId)}
            onSnapshotChange={setField}
            disabled={submitting || mode === 'edit'}
          />

          {/* Quotation Information */}
          <Card className="p-5 space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Quotation Details
            </h2>

            <Input
              name="title"
              label="Quotation title"
              required
              placeholder="e.g. Annual Software & Support Offer"
              disabled={submitting}
              value={form.title}
              onChange={(e) => setField('title', e.target.value)}
              error={fieldErrors.title || serverError?.details?.title}
            />

            <Select
              name="templateId"
              label="Quotation Template"
              disabled={submitting}
              value={form.templateId}
              onChange={(e) => setField('templateId', e.target.value)}
            >
              <option value="">Workspace Default Template</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} {t.isDefault ? '(Default)' : ''} — {t.category?.replace(/_/g, ' ')}
                </option>
              ))}
            </Select>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Input
                name="issueDate"
                type="date"
                label="Issue date"
                required
                disabled={submitting}
                value={form.issueDate}
                onChange={(e) => setField('issueDate', e.target.value)}
                error={fieldErrors.issueDate}
              />
              <Input
                name="validUntil"
                type="date"
                label="Valid until"
                required
                disabled={submitting}
                value={form.validUntil}
                onChange={(e) => setField('validUntil', e.target.value)}
                error={fieldErrors.validUntil}
              />
              <Select
                name="currency"
                label="Currency"
                disabled={submitting}
                value={form.currency}
                onChange={(e) => setField('currency', e.target.value)}
              >
                {CURRENCIES.map((cur) => (
                  <option key={cur} value={cur}>
                    {cur}
                  </option>
                ))}
              </Select>
              <Select
                name="assignedTo"
                label="Assigned employee"
                disabled={submitting || !canAssign}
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
            </div>
          </Card>

          <QuotationItemEditor
            items={form.items}
            currency={form.currency}
            pricingConfig={crmConfig?.pricingConfig}
            itemErrors={itemErrors}
            onChange={(nextItems) => setField('items', nextItems)}
            disabled={submitting}
          />

          {/* Notes & Terms */}
          <Card className="p-5 space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Notes &amp; Terms
            </h2>

            <div className="space-y-1.5">
              <label htmlFor="quotation-notes" className="block text-sm font-medium text-slate-700">
                Customer-facing notes
              </label>
              <textarea
                id="quotation-notes"
                rows={3}
                disabled={submitting}
                placeholder="Thank you for your business. Delivery within 7 working days..."
                value={form.notes}
                onChange={(e) => setField('notes', e.target.value)}
                className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-200"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="quotation-terms" className="block text-sm font-medium text-slate-700">
                Terms and conditions
              </label>
              <textarea
                id="quotation-terms"
                rows={3}
                disabled={submitting}
                placeholder="50% advance, balance upon delivery. Prices exclude applicable taxes unless stated..."
                value={form.termsAndConditions}
                onChange={(e) => setField('termsAndConditions', e.target.value)}
                className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-200"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="quotation-remarks"
                className="block text-sm font-medium text-slate-700"
              >
                Internal remarks (private to workspace)
              </label>
              <textarea
                id="quotation-remarks"
                rows={2}
                disabled={submitting}
                placeholder="Internal margin notes or approval context..."
                value={form.internalRemarks}
                onChange={(e) => setField('internalRemarks', e.target.value)}
                className="block w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-200"
              />
            </div>

            <DynamicFieldForm
              fields={crmConfig?.quotationFields || []}
              values={form.customFields || {}}
              onChange={(next) => setField('customFields', next)}
              errors={serverError?.details || {}}
              disabled={submitting}
            />
          </Card>
        </div>

        {/* Right Column: Sticky Financial Summary */}
        <div className="lg:col-span-1">
          <div className="lg:sticky lg:top-6">
            <QuotationTotals
              currency={form.currency}
              totals={preview.totals}
              discountType={form.discountType}
              discountValue={form.discountValue}
              onDiscountTypeChange={(val) => setField('discountType', val)}
              onDiscountValueChange={(val) => setField('discountValue', val)}
              editableDiscount={!submitting}
              discountError={fieldErrors.discount}
              onSaveDraft={validateAndSubmit}
              saving={submitting}
              saveLabel="Save Draft"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
