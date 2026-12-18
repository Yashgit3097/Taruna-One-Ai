import React, { useEffect, useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Copy,
  Edit2,
  Eye,
  Loader2,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { EmptyState } from '../../../components/feedback/EmptyState.jsx';
import { Spinner } from '../../../components/feedback/Spinner.jsx';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Card } from '../../../components/ui/Card.jsx';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog.jsx';
import { Input } from '../../../components/ui/Input.jsx';
import { Select } from '../../../components/ui/Select.jsx';
import {
  useCreateQuotationTemplate,
  useDeleteQuotationTemplate,
  useDuplicateQuotationTemplate,
  usePreviewTemplatePdf,
  useQuotations,
  useQuotationTemplates,
  useUpdateQuotationTemplate,
} from '../hooks/useQuotations.js';

const CATEGORY_OPTIONS = [
  { value: '', label: 'All Categories' },
  { value: 'CLASSIC', label: 'Classic' },
  { value: 'MODERN_MINIMAL', label: 'Modern Minimal' },
  { value: 'CORPORATE', label: 'Corporate' },
  { value: 'INDUSTRIAL', label: 'Industrial / Manufacturing' },
  { value: 'ELEGANT', label: 'Elegant' },
  { value: 'CUSTOM', label: 'Custom' },
];

const LAYOUT_OPTIONS = [
  { value: 'classic', label: 'Professional Classic' },
  { value: 'modern_minimal', label: 'Modern Minimal' },
  { value: 'corporate', label: 'Corporate Banner' },
  { value: 'industrial', label: 'Industrial Technical' },
  { value: 'elegant', label: 'Elegant Editorial' },
];

const DEFAULT_LAYOUT = {
  headerStyle: 'split',
  footerStyle: 'standard',
  typography: 'clean',
  tableStyle: 'striped',
  customerLayout: 'two_column',
  totalsLayout: 'boxed',
  borderStyle: 'subtle',
  logoPosition: 'left',
  showPageNumbers: true,
};

const DEFAULT_VISIBILITY = {
  showLogo: true,
  showCompanyAddress: true,
  showCustomerAddress: true,
  showCustomerGstin: true,
  showQuotationNumber: true,
  showIssueDate: true,
  showValidUntil: true,
  showLeadReference: true,
  showItemDescriptions: true,
  showQuantityUnit: true,
  showUnitPrice: true,
  showDiscount: true,
  showTax: true,
  showSubtotal: true,
  showGrandTotal: true,
  showNotes: true,
  showTerms: true,
  showSignatureArea: false,
  signatoryName: '',
  signatoryTitle: 'Authorized Signatory',
};

const VISIBILITY_TOGGLES = [
  ['showLogo', 'Company Logo'],
  ['showCompanyAddress', 'Company Address'],
  ['showCustomerAddress', 'Customer Address'],
  ['showQuotationNumber', 'Quotation Number'],
  ['showIssueDate', 'Issue Date'],
  ['showValidUntil', 'Valid Until Date'],
  ['showLeadReference', 'Lead Reference'],
  ['showItemDescriptions', 'Item Descriptions'],
  ['showQuantityUnit', 'Quantity & Unit'],
  ['showUnitPrice', 'Unit Price'],
  ['showDiscount', 'Discounts'],
  ['showTax', 'Tax'],
  ['showSubtotal', 'Subtotal'],
  ['showGrandTotal', 'Grand Total'],
  ['showNotes', 'Customer Notes'],
  ['showTerms', 'Terms & Conditions'],
  ['showSignatureArea', 'Signature Area'],
];

function TemplateThumbnail({ layoutKey, primaryColor }) {
  const color = primaryColor || '#0f172a';
  if (layoutKey === 'corporate') {
    return (
      <div className="h-28 w-full overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="h-8 w-full px-3 py-2 text-[9px] font-bold text-white" style={{ backgroundColor: color }}>
          QUOTATION
        </div>
        <div className="p-2.5 space-y-1.5">
          <div className="grid grid-cols-2 gap-2">
            <div className="h-3 rounded bg-slate-100" />
            <div className="h-3 rounded bg-slate-100" />
          </div>
          <div className="h-2 w-full border border-slate-200" />
          <div className="h-2 w-4/5 border border-slate-200" />
        </div>
      </div>
    );
  }
  if (layoutKey === 'modern_minimal') {
    return (
      <div className="h-28 w-full overflow-hidden rounded-lg border border-slate-200 bg-white p-3 space-y-2">
        <div className="flex justify-between items-center">
          <div className="h-2.5 w-16 rounded bg-slate-900" />
          <div className="h-2 w-12 rounded bg-slate-300" />
        </div>
        <div className="h-px w-full bg-slate-200" />
        <div className="space-y-1.5 pt-1">
          <div className="h-1.5 w-full rounded bg-slate-100" />
          <div className="h-1.5 w-5/6 rounded bg-slate-100" />
          <div className="h-1.5 w-3/4 rounded bg-slate-100" />
        </div>
      </div>
    );
  }
  if (layoutKey === 'industrial') {
    return (
      <div className="h-28 w-full overflow-hidden rounded-lg border border-slate-300 bg-white p-2.5 space-y-1.5">
        <div className="grid grid-cols-3 border border-slate-300 p-1">
          <div className="col-span-2 h-3 bg-slate-100 mr-1" />
          <div className="h-3" style={{ backgroundColor: color }} />
        </div>
        <div className="h-2.5 w-full" style={{ backgroundColor: color }} />
        <div className="h-2 w-full border border-slate-200 bg-slate-50" />
        <div className="h-2 w-full border border-slate-200" />
      </div>
    );
  }
  if (layoutKey === 'elegant') {
    return (
      <div className="h-28 w-full overflow-hidden rounded-lg border border-slate-200 bg-white p-3 space-y-2">
        <div className="mx-auto h-2.5 w-20 rounded" style={{ backgroundColor: color }} />
        <div className="mx-auto h-1.5 w-28 rounded bg-slate-200" />
        <div className="h-px w-full" style={{ backgroundColor: color }} />
        <div className="space-y-1">
          <div className="h-1.5 w-full rounded bg-slate-100" />
          <div className="h-1.5 w-2/3 rounded bg-slate-100" />
        </div>
      </div>
    );
  }
  return (
    <div className="h-28 w-full overflow-hidden rounded-lg border border-slate-200 bg-white">
      <div className="h-1.5 w-full" style={{ backgroundColor: color }} />
      <div className="p-2.5 space-y-2">
        <div className="flex justify-between">
          <div className="h-2.5 w-16 rounded" style={{ backgroundColor: color }} />
          <div className="h-2.5 w-12 rounded bg-slate-200" />
        </div>
        <div className="h-3 w-full rounded" style={{ backgroundColor: color }} />
        <div className="h-2 w-full rounded bg-slate-100" />
        <div className="h-2 w-3/4 rounded bg-slate-100" />
      </div>
    </div>
  );
}

function buildEmptyForm(workspace) {
  return {
    name: '',
    description: '',
    category: 'CUSTOM',
    layoutKey: 'classic',
    isActive: true,
    isDefault: false,
    companyName: workspace.name || '',
    companyEmail: '',
    companyPhone: '',
    companyWebsite: '',
    companyAddress: '',
    gstin: '',
    logoUrl: '',
    primaryColor: '#0f172a',
    defaultCurrency: workspace.currency || 'INR',
    defaultNotes: '',
    defaultTerms: '',
    layoutConfig: { ...DEFAULT_LAYOUT },
    visibilityConfig: { ...DEFAULT_VISIBILITY },
  };
}

function toFormState(t) {
  return {
    name: t.name || '',
    description: t.description || '',
    category: t.category || 'CUSTOM',
    layoutKey: t.layoutKey || 'classic',
    isActive: t.isActive !== false,
    isDefault: Boolean(t.isDefault),
    companyName: t.companyName || '',
    companyEmail: t.companyEmail || '',
    companyPhone: t.companyPhone || '',
    companyWebsite: t.companyWebsite || '',
    companyAddress: t.companyAddress || '',
    gstin: t.gstin || '',
    logoUrl: t.logoUrl || '',
    primaryColor: t.primaryColor || '#0f172a',
    defaultCurrency: t.defaultCurrency || 'INR',
    defaultNotes: t.defaultNotes || '',
    defaultTerms: t.defaultTerms || '',
    layoutConfig: { ...DEFAULT_LAYOUT, ...(t.layoutConfig || {}) },
    visibilityConfig: { ...DEFAULT_VISIBILITY, ...(t.visibilityConfig || {}) },
  };
}

export function QuotationTemplatesPage() {
  const { workspaceId } = useParams();
  const { workspace } = useOutletContext();
  const permissions = workspace.membership?.permissions || [];
  const canManage = permissions.includes('quotations.templates.manage');

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // all | active | inactive

  const { data: templates = [], isLoading, error } = useQuotationTemplates(workspaceId);
  const { data: quotationsData } = useQuotations(workspaceId, { limit: 25 });
  const sampleQuotations = quotationsData?.items || [];

  const createMutation = useCreateQuotationTemplate(workspaceId);
  const updateMutation = useUpdateQuotationTemplate(workspaceId);
  const duplicateMutation = useDuplicateQuotationTemplate(workspaceId);
  const deleteMutation = useDeleteQuotationTemplate(workspaceId);
  const previewMutation = usePreviewTemplatePdf(workspaceId);

  const [editingId, setEditingId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(() => buildEmptyForm(workspace));
  const [deletingTemplate, setDeletingTemplate] = useState(null);
  const [feedback, setFeedback] = useState('');

  const [previewState, setPreviewState] = useState({
    open: false,
    templateId: null,
    title: '',
    url: '',
    quotationId: '',
    useOverride: false,
  });

  useEffect(() => {
    return () => {
      if (previewState.url) URL.revokeObjectURL(previewState.url);
    };
  }, [previewState.url]);

  const closePreview = () => {
    if (previewState.url) URL.revokeObjectURL(previewState.url);
    setPreviewState({ open: false, templateId: null, title: '', url: '', quotationId: '', useOverride: false });
  };

  const runPreviewPdf = async ({ templateId, title, quotationId = '', useOverride = false }) => {
    try {
      const payload = {
        quotationId: quotationId || null,
        ...(useOverride ? { overrideConfig: form } : {}),
      };
      const { blob } = await previewMutation.mutateAsync({ templateId, payload });
      if (previewState.url) URL.revokeObjectURL(previewState.url);
      const nextUrl = URL.createObjectURL(blob);
      setPreviewState({
        open: true,
        templateId,
        title,
        url: nextUrl,
        quotationId,
        useOverride,
      });
    } catch {
      // handled by previewMutation.error
    }
  };

  const filteredTemplates = templates.filter((t) => {
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      if (!t.name.toLowerCase().includes(q) && !(t.description || '').toLowerCase().includes(q)) {
        return false;
      }
    }
    if (categoryFilter && t.category !== categoryFilter) return false;
    if (statusFilter === 'active' && t.isActive === false) return false;
    if (statusFilter === 'inactive' && t.isActive !== false) return false;
    return true;
  });

  const openCreate = () => {
    setEditingId(null);
    setForm(buildEmptyForm(workspace));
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

  const handleDuplicate = async (template) => {
    setFeedback('');
    try {
      const copy = await duplicateMutation.mutateAsync(template.id);
      setFeedback(`Duplicated "${template.name}" as "${copy.name}".`);
    } catch {
      // handled by mutation.error
    }
  };

  const handleSetDefault = async (template) => {
    setFeedback('');
    try {
      await updateMutation.mutateAsync({
        templateId: template.id,
        payload: { isDefault: true, isActive: true },
      });
      setFeedback(`"${template.name}" is now the default template.`);
    } catch {
      // handled by mutation.error
    }
  };

  const handleToggleActive = async (template) => {
    setFeedback('');
    try {
      await updateMutation.mutateAsync({
        templateId: template.id,
        payload: { isActive: template.isActive === false },
      });
      setFeedback(
        template.isActive === false ? `"${template.name}" activated.` : `"${template.name}" archived.`
      );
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
    duplicateMutation.error?.message ||
    deleteMutation.error?.message ||
    previewMutation.error?.message ||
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
            Customize company branding, layout presets, and visibility controls for quotation PDFs.
          </p>
        </div>

        {canManage && (
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            New Template
          </Button>
        )}
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search templates..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
          <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
            {CATEGORY_OPTIONS.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </Select>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive / Archived</option>
          </Select>
        </div>
      </Card>

      {feedback && <Alert variant="success">{feedback}</Alert>}
      {activeError && <Alert variant="error">{activeError}</Alert>}

      {/* Template Editor */}
      {formOpen && (
        <Card className="p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-slate-900">
              {editingId ? 'Edit Template' : 'Create Custom Template'}
            </h2>
            <div className="flex items-center gap-2">
              {editingId && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={previewMutation.isPending}
                  onClick={() =>
                    runPreviewPdf({
                      templateId: editingId,
                      title: form.name || 'Template Preview',
                      useOverride: true,
                    })
                  }
                >
                  {previewMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                  Live PDF Preview
                </Button>
              )}
              <Button variant="secondary" size="sm" onClick={() => setFormOpen(false)}>
                Cancel
              </Button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* General & Layout */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Input
                label="Template Name"
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
              <Select
                label="Category"
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              >
                {CATEGORY_OPTIONS.filter((c) => c.value).map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </Select>
              <Select
                label="PDF Layout Preset"
                value={form.layoutKey}
                onChange={(e) => {
                  const key = e.target.value;
                  const headerMap = {
                    classic: 'split',
                    modern_minimal: 'minimal',
                    corporate: 'banner',
                    industrial: 'technical',
                    elegant: 'centered',
                  };
                  setForm((f) => ({
                    ...f,
                    layoutKey: key,
                    layoutConfig: { ...f.layoutConfig, headerStyle: headerMap[key] || 'split' },
                  }));
                }}
              >
                {LAYOUT_OPTIONS.map((l) => (
                  <option key={l.value} value={l.value}>
                    {l.label}
                  </option>
                ))}
              </Select>
            </div>

            <Input
              label="Description"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />

            {/* Branding */}
            <div className="border-t border-slate-200 pt-4 space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Company Branding
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Input
                  label="Company Name"
                  value={form.companyName}
                  onChange={(e) => setForm((f) => ({ ...f, companyName: e.target.value }))}
                />
                <Input
                  label="Company Email"
                  type="email"
                  value={form.companyEmail}
                  onChange={(e) => setForm((f) => ({ ...f, companyEmail: e.target.value }))}
                />
                <Input
                  label="Company Phone"
                  value={form.companyPhone}
                  onChange={(e) => setForm((f) => ({ ...f, companyPhone: e.target.value }))}
                />
                <Input
                  label="Website"
                  value={form.companyWebsite}
                  onChange={(e) => setForm((f) => ({ ...f, companyWebsite: e.target.value }))}
                  placeholder="https://company.com"
                />
                <Input
                  label="GSTIN / Tax ID"
                  value={form.gstin}
                  onChange={(e) => setForm((f) => ({ ...f, gstin: e.target.value }))}
                />
                <Input
                  label="Default Currency"
                  maxLength={3}
                  value={form.defaultCurrency}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, defaultCurrency: e.target.value.toUpperCase() }))
                  }
                />
                <Input
                  label="Logo URL / Data URI"
                  value={form.logoUrl}
                  onChange={(e) => setForm((f) => ({ ...f, logoUrl: e.target.value }))}
                />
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
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Company Address
                </label>
                <textarea
                  rows={2}
                  value={form.companyAddress}
                  onChange={(e) => setForm((f) => ({ ...f, companyAddress: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
            </div>

            {/* Layout & Visibility Controls */}
            <div className="border-t border-slate-200 pt-4 space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Layout &amp; Visibility Controls
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Select
                  label="Table Style"
                  value={form.layoutConfig.tableStyle}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      layoutConfig: { ...f.layoutConfig, tableStyle: e.target.value },
                    }))
                  }
                >
                  <option value="striped">Striped Rows</option>
                  <option value="clean">Minimalist Clean</option>
                  <option value="grid">Crisp Grid</option>
                </Select>
                <Select
                  label="Totals Style"
                  value={form.layoutConfig.totalsLayout}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      layoutConfig: { ...f.layoutConfig, totalsLayout: e.target.value },
                    }))
                  }
                >
                  <option value="boxed">Shaded Box</option>
                  <option value="inline">Flat Inline</option>
                  <option value="minimal">Minimalist Rule</option>
                </Select>
                <Select
                  label="Border Style"
                  value={form.layoutConfig.borderStyle}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      layoutConfig: { ...f.layoutConfig, borderStyle: e.target.value },
                    }))
                  }
                >
                  <option value="subtle">Subtle Rounded</option>
                  <option value="crisp">Crisp Square</option>
                  <option value="none">Borderless</option>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                {VISIBILITY_TOGGLES.map(([key, label]) => (
                  <label key={key} className="inline-flex items-center gap-2 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={Boolean(form.visibilityConfig[key])}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          visibilityConfig: { ...f.visibilityConfig, [key]: e.target.checked },
                        }))
                      }
                      className="h-4 w-4 rounded border-slate-300"
                    />
                    {label}
                  </label>
                ))}
              </div>

              {form.visibilityConfig.showSignatureArea && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    label="Signatory Name"
                    value={form.visibilityConfig.signatoryName}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        visibilityConfig: { ...f.visibilityConfig, signatoryName: e.target.value },
                      }))
                    }
                  />
                  <Input
                    label="Signatory Title"
                    value={form.visibilityConfig.signatoryTitle}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        visibilityConfig: { ...f.visibilityConfig, signatoryTitle: e.target.value },
                      }))
                    }
                  />
                </div>
              )}
            </div>

            {/* Defaults */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Default Customer Notes
                </label>
                <textarea
                  rows={2}
                  value={form.defaultNotes}
                  onChange={(e) => setForm((f) => ({ ...f, defaultNotes: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Default Terms &amp; Conditions
                </label>
                <textarea
                  rows={2}
                  value={form.defaultTerms}
                  onChange={(e) => setForm((f) => ({ ...f, defaultTerms: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-6">
              <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={form.isDefault}
                  onChange={(e) => setForm((f) => ({ ...f, isDefault: e.target.checked }))}
                  className="h-4 w-4 rounded border-slate-300"
                />
                Set as workspace default template
              </label>
              <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
                  className="h-4 w-4 rounded border-slate-300"
                />
                Active (available for new quotations)
              </label>
            </div>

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

      {/* Gallery */}
      {filteredTemplates.length === 0 ? (
        <EmptyState
          title="No matching templates"
          description="Try clearing your filters or create a new custom template."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredTemplates.map((t) => (
            <Card key={t.id} className="p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <TemplateThumbnail layoutKey={t.layoutKey} primaryColor={t.primaryColor} />

                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">{t.name}</h3>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                      {t.category?.replace(/_/g, ' ')}
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-end gap-1">
                    {t.isDefault && <Badge tone="brand">Default</Badge>}
                    {t.isBuiltIn && <Badge tone="neutral">Built-in</Badge>}
                    <Badge tone={t.isActive !== false ? 'success' : 'neutral'}>
                      {t.isActive !== false ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                </div>

                {t.description && <p className="text-xs text-slate-600">{t.description}</p>}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-1.5 border-t border-slate-100 pt-3">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={previewMutation.isPending}
                  onClick={() => runPreviewPdf({ templateId: t.id, title: t.name })}
                >
                  <Eye className="h-3.5 w-3.5" />
                  Preview
                </Button>
                {canManage && (
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={duplicateMutation.isPending}
                    onClick={() => handleDuplicate(t)}
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Duplicate
                  </Button>
                )}
                {canManage && !t.isDefault && t.isActive !== false && (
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
                  <Link
                    to={`/w/${workspaceId}/quotations/templates/${t.id}/design`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-900 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                  >
                    Visual Designer
                  </Link>
                )}
                {canManage && (
                  <Button variant="secondary" size="sm" onClick={() => openEdit(t)}>
                    <Edit2 className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                )}
                {canManage && !t.isDefault && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleToggleActive(t)}
                    disabled={updateMutation.isPending}
                  >
                    {t.isActive !== false ? 'Archive' : 'Activate'}
                  </Button>
                )}
                {canManage && !t.isBuiltIn && !t.isDefault && (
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

      {/* Real PDF Preview Modal */}
      {previewState.open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Template PDF Preview"
        >
          <div className="flex h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
              <p className="text-sm font-semibold text-slate-900">
                Template Preview: {previewState.title}
              </p>
              <div className="flex items-center gap-2">
                <select
                  value={previewState.quotationId}
                  onChange={(e) =>
                    runPreviewPdf({
                      templateId: previewState.templateId,
                      title: previewState.title,
                      quotationId: e.target.value,
                      useOverride: previewState.useOverride,
                    })
                  }
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-800"
                >
                  <option value="">Sample Quotation Data</option>
                  {sampleQuotations.map((sq) => (
                    <option key={sq.id} value={sq.id}>
                      {sq.quotationNumber} — {sq.title}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={closePreview}
                  aria-label="Close preview"
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <iframe
              src={previewState.url}
              title={previewState.title}
              className="h-full w-full flex-1 bg-slate-100"
            />
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deletingTemplate)}
        onClose={() => setDeletingTemplate(null)}
        onConfirm={handleDelete}
        loading={deleteMutation.isPending}
        title="Delete template"
        description={
          deletingTemplate
            ? `Are you sure you want to delete "${deletingTemplate.name}"? Existing quotations remain intact.`
            : ''
        }
      />
    </div>
  );
}
