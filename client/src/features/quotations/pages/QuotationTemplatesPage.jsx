import React, { useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Edit2, Eye, Plus, Star, Trash2 } from 'lucide-react';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { EmptyState } from '../../../components/feedback/EmptyState.jsx';
import { Spinner } from '../../../components/feedback/Spinner.jsx';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Card } from '../../../components/ui/Card.jsx';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog.jsx';
import { Input } from '../../../components/ui/Input.jsx';
import { Modal } from '../../../components/ui/Modal.jsx';
import {
  useCreateQuotationTemplate,
  useDeleteQuotationTemplate,
  useQuotationTemplates,
  useUpdateQuotationTemplate,
} from '../hooks/useQuotations.js';

const EMPTY_FORM = {
  name: '',
  description: '',
  companyName: '',
  companyEmail: '',
  companyPhone: '',
  companyAddress: '',
  gstin: '',
  logoUrl: '',
  primaryColor: '#0f172a',
  defaultCurrency: 'INR',
  defaultNotes: '',
  defaultTerms: '',
  isDefault: false,
};

function toFormState(t) {
  return {
    name: t.name || '',
    description: t.description || '',
    companyName: t.companyName || '',
    companyEmail: t.companyEmail || '',
    companyPhone: t.companyPhone || '',
    companyAddress: t.companyAddress || '',
    gstin: t.gstin || '',
    logoUrl: t.logoUrl || '',
    primaryColor: t.primaryColor || '#0f172a',
    defaultCurrency: t.defaultCurrency || 'INR',
    defaultNotes: t.defaultNotes || '',
    defaultTerms: t.defaultTerms || '',
    isDefault: Boolean(t.isDefault),
  };
}

export function QuotationTemplatesPage() {
  const { workspaceId } = useParams();
  const { workspace } = useOutletContext();
  const permissions = workspace.membership?.permissions || [];
  const canManage = permissions.includes('quotations.templates.manage');

  const { data: templates = [], isLoading, error } = useQuotationTemplates(workspaceId);
  const createMutation = useCreateQuotationTemplate(workspaceId);
  const updateMutation = useUpdateQuotationTemplate(workspaceId);
  const deleteMutation = useDeleteQuotationTemplate(workspaceId);

  const [editingId, setEditingId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(() => ({
    ...EMPTY_FORM,
    companyName: workspace.name || '',
    defaultCurrency: workspace.currency || 'INR',
  }));
  const [previewTemplate, setPreviewTemplate] = useState(null);
  const [deletingTemplate, setDeletingTemplate] = useState(null);
  const [feedback, setFeedback] = useState('');

  const openCreate = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      companyName: workspace.name || '',
      defaultCurrency: workspace.currency || 'INR',
    });
    setFormOpen(true);
    setFeedback('');
  };

  const openEdit = (template) => {
    setEditingId(template.id);
    setForm(toFormState(template));
    setFormOpen(true);
    setFeedback('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback('');
    try {
      if (editingId) {
        await updateMutation.mutateAsync({ templateId: editingId, payload: form });
        setFeedback('Template updated.');
      } else {
        await createMutation.mutateAsync(form);
        setFeedback('Template created.');
      }
      setFormOpen(false);
      setEditingId(null);
    } catch {
      // handled by mutation.error
    }
  };

  const handleSetDefault = async (template) => {
    setFeedback('');
    try {
      await updateMutation.mutateAsync({
        templateId: template.id,
        payload: { isDefault: true },
      });
      setFeedback(`"${template.name}" is now the default template.`);
    } catch {
      // handled by mutation.error
    }
  };

  const handleDelete = async () => {
    if (!deletingTemplate) return;
    setFeedback('');
    try {
      await deleteMutation.mutateAsync(deletingTemplate.id);
      setFeedback(`Template "${deletingTemplate.name}" deleted.`);
      setDeletingTemplate(null);
    } catch {
      // handled by mutation.error
    }
  };

  const activeError =
    createMutation.error?.message ||
    updateMutation.error?.message ||
    deleteMutation.error?.message ||
    error?.message;

  if (isLoading) return <Spinner label="Loading quotation templates..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Link
            to={`/w/${workspaceId}/quotations`}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Quotations
          </Link>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
            Quotation Templates
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage company branding, default terms, and layout styling for quotation PDFs.
          </p>
        </div>

        {canManage && (
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            New Template
          </Button>
        )}
      </div>

      {feedback && <Alert variant="success">{feedback}</Alert>}
      {activeError && <Alert variant="error">{activeError}</Alert>}

      {formOpen && (
        <Card className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900">
              {editingId ? 'Edit Template' : 'Create Quotation Template'}
            </h2>
            <Button variant="secondary" size="sm" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Template Name"
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Standard Corporate"
              />
              <Input
                label="Description"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="Short description"
              />
              <Input
                label="Company Name"
                value={form.companyName}
                onChange={(e) => setForm((f) => ({ ...f, companyName: e.target.value }))}
                placeholder="Your company name"
              />
              <Input
                label="Company Email"
                type="email"
                value={form.companyEmail}
                onChange={(e) => setForm((f) => ({ ...f, companyEmail: e.target.value }))}
                placeholder="billing@company.com"
              />
              <Input
                label="Company Phone"
                value={form.companyPhone}
                onChange={(e) => setForm((f) => ({ ...f, companyPhone: e.target.value }))}
                placeholder="+91 98765 43210"
              />
              <Input
                label="GSTIN / Tax ID"
                value={form.gstin}
                onChange={(e) => setForm((f) => ({ ...f, gstin: e.target.value }))}
                placeholder="Optional tax registration"
              />
              <Input
                label="Logo URL"
                value={form.logoUrl}
                onChange={(e) => setForm((f) => ({ ...f, logoUrl: e.target.value }))}
                placeholder="https://..."
              />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Accent Color
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={form.primaryColor}
                      onChange={(e) => setForm((f) => ({ ...f, primaryColor: e.target.value }))}
                      className="h-9 w-12 cursor-pointer rounded border border-slate-200 bg-white p-1"
                    />
                    <span className="font-mono text-xs text-slate-600">{form.primaryColor}</span>
                  </div>
                </div>
                <Input
                  label="Default Currency"
                  maxLength={3}
                  value={form.defaultCurrency}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, defaultCurrency: e.target.value.toUpperCase() }))
                  }
                  placeholder="INR"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Company Address
              </label>
              <textarea
                rows={2}
                value={form.companyAddress}
                onChange={(e) => setForm((f) => ({ ...f, companyAddress: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                placeholder="Street, City, State, Postal Code"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Default Customer Notes
                </label>
                <textarea
                  rows={3}
                  value={form.defaultNotes}
                  onChange={(e) => setForm((f) => ({ ...f, defaultNotes: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Default Terms &amp; Conditions
                </label>
                <textarea
                  rows={3}
                  value={form.defaultTerms}
                  onChange={(e) => setForm((f) => ({ ...f, defaultTerms: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={form.isDefault}
                onChange={(e) => setForm((f) => ({ ...f, isDefault: e.target.checked }))}
                className="h-4 w-4 rounded border-slate-300"
              />
              Set as workspace default template
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createMutation.isPending || updateMutation.isPending}
              >
                <Check className="h-4 w-4" />
                {editingId ? 'Save Changes' : 'Create Template'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {templates.length === 0 ? (
        <EmptyState
          title="No quotation templates yet"
          description="Create a template with your company branding, contact details, and default terms."
          action={
            canManage ? (
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" />
                Create Template
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {templates.map((t) => (
            <Card key={t.id} className="p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-4 w-4 shrink-0 rounded-full border border-slate-200"
                      style={{ backgroundColor: t.primaryColor || '#0f172a' }}
                    />
                    <h3 className="text-base font-semibold text-slate-900">{t.name}</h3>
                  </div>
                  {t.isDefault && <Badge tone="brand">Default</Badge>}
                </div>

                {t.description && <p className="text-sm text-slate-600">{t.description}</p>}

                <dl className="grid grid-cols-2 gap-x-4 gap-y-1 pt-2 text-xs">
                  <div>
                    <dt className="text-slate-500">Company</dt>
                    <dd className="font-medium text-slate-800">{t.companyName || workspace.name}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Currency</dt>
                    <dd className="font-medium text-slate-800">{t.defaultCurrency || 'INR'}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Email</dt>
                    <dd className="truncate text-slate-700">{t.companyEmail || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">GSTIN</dt>
                    <dd className="truncate text-slate-700">{t.gstin || '—'}</dd>
                  </div>
                </dl>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
                <Button variant="secondary" size="sm" onClick={() => setPreviewTemplate(t)}>
                  <Eye className="h-3.5 w-3.5" />
                  Preview
                </Button>
                {canManage && !t.isDefault && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleSetDefault(t)}
                    disabled={updateMutation.isPending}
                  >
                    <Star className="h-3.5 w-3.5" />
                    Set Default
                  </Button>
                )}
                {canManage && (
                  <Button variant="secondary" size="sm" onClick={() => openEdit(t)}>
                    <Edit2 className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                )}
                {canManage && !t.isDefault && (
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => setDeletingTemplate(t)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(previewTemplate)}
        onClose={() => setPreviewTemplate(null)}
        title={previewTemplate ? `Preview: ${previewTemplate.name}` : ''}
        description="Illustrative A4 quotation layout preview."
      >
        {previewTemplate && (
          <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-4 text-xs">
            <div
              className="h-2 w-full rounded"
              style={{ backgroundColor: previewTemplate.primaryColor || '#0f172a' }}
            />
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-bold text-slate-900">
                  {previewTemplate.companyName || workspace.name}
                </p>
                {previewTemplate.companyAddress && (
                  <p className="text-slate-600">{previewTemplate.companyAddress}</p>
                )}
                {(previewTemplate.companyEmail || previewTemplate.companyPhone) && (
                  <p className="text-slate-500">
                    {[previewTemplate.companyEmail, previewTemplate.companyPhone]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                )}
                {previewTemplate.gstin && (
                  <p className="text-slate-500">GSTIN: {previewTemplate.gstin}</p>
                )}
              </div>
              <div className="text-right">
                <p
                  className="text-sm font-bold"
                  style={{ color: previewTemplate.primaryColor || '#0f172a' }}
                >
                  QUOTATION
                </p>
                <p className="font-mono text-slate-600">QUO-2026-0001</p>
              </div>
            </div>

            <div className="rounded border border-slate-200 p-2 text-slate-600">
              <div className="flex justify-between font-semibold text-slate-800">
                <span>Sample Item</span>
                <span>{previewTemplate.defaultCurrency || 'INR'} 25,000.00</span>
              </div>
            </div>

            {previewTemplate.defaultNotes && (
              <div>
                <p className="font-semibold text-slate-700">Notes</p>
                <p className="text-slate-600">{previewTemplate.defaultNotes}</p>
              </div>
            )}
            {previewTemplate.defaultTerms && (
              <div>
                <p className="font-semibold text-slate-700">Terms &amp; Conditions</p>
                <p className="text-slate-600">{previewTemplate.defaultTerms}</p>
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingTemplate)}
        onClose={() => setDeletingTemplate(null)}
        onConfirm={handleDelete}
        loading={deleteMutation.isPending}
        title="Delete template"
        description={
          deletingTemplate
            ? `Are you sure you want to delete "${deletingTemplate.name}"? Existing generated PDFs remain intact.`
            : ''
        }
      />
    </div>
  );
}
