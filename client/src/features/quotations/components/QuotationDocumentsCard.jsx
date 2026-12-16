import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Eye, Loader2, Printer, RefreshCw, X } from 'lucide-react';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Card } from '../../../components/ui/Card.jsx';
import { Select } from '../../../components/ui/Select.jsx';
import {
  useFetchQuotationPdf,
  useQuotationDocuments,
  useQuotationTemplates,
} from '../hooks/useQuotations.js';
import { formatQuotationDate } from '../utils/quotationFormatters.js';

function triggerBlobDownload(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName || 'quotation.pdf';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function QuotationDocumentsCard({ workspaceId, quotationId, canManageTemplates = false }) {
  const { data: templates = [] } = useQuotationTemplates(workspaceId);
  const { data: history = [], isLoading, error } = useQuotationDocuments(workspaceId, quotationId);
  const pdfMutation = useFetchQuotationPdf(workspaceId, quotationId);

  const defaultTemplate = templates.find((t) => t.isDefault) || templates[0] || null;
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewFileName, setPreviewFileName] = useState('quotation.pdf');
  const iframeRef = useRef(null);

  const effectiveTemplateId = selectedTemplateId || defaultTemplate?.id || '';

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const closePreview = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl('');
  };

  const handlePreview = async (templateIdOverride = null) => {
    try {
      const { blob, fileName } = await pdfMutation.mutateAsync({
        templateId: templateIdOverride ?? (effectiveTemplateId || null),
        mode: 'inline',
      });
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      const nextUrl = URL.createObjectURL(blob);
      setPreviewFileName(fileName);
      setPreviewUrl(nextUrl);
    } catch {
      // handled via pdfMutation.error
    }
  };

  const handleDownload = async (templateIdOverride = null) => {
    try {
      const { blob, fileName } = await pdfMutation.mutateAsync({
        templateId: templateIdOverride ?? (effectiveTemplateId || null),
        mode: 'attachment',
      });
      triggerBlobDownload(blob, fileName);
    } catch {
      // handled via pdfMutation.error
    }
  };

  const handlePrint = () => {
    try {
      iframeRef.current?.contentWindow?.focus();
      iframeRef.current?.contentWindow?.print();
    } catch {
      // fallback: browser PDF viewer toolbar provides print
    }
  };

  return (
    <Card className="p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
          Quotation PDF
        </h2>
        {canManageTemplates && (
          <Link
            to={`/w/${workspaceId}/quotations/templates`}
            className="text-xs font-medium text-slate-600 underline hover:text-slate-900"
          >
            Manage templates
          </Link>
        )}
      </div>

      <div className="space-y-3">
        <Select
          label="Template"
          value={effectiveTemplateId}
          onChange={(e) => setSelectedTemplateId(e.target.value)}
        >
          {templates.length === 0 ? (
            <option value="">Workspace Default</option>
          ) : (
            templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} {t.isDefault ? '(Default)' : ''}
              </option>
            ))
          )}
        </Select>

        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="secondary"
            onClick={() => handlePreview()}
            disabled={pdfMutation.isPending}
          >
            {pdfMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
            Preview PDF
          </Button>
          <Button
            onClick={() => handleDownload()}
            disabled={pdfMutation.isPending}
          >
            {pdfMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            Download PDF
          </Button>
        </div>

        <p className="text-[11px] text-slate-500">
          PDFs are generated dynamically on demand from saved quotation data and are not permanently stored on the server.
        </p>

        {pdfMutation.error && (
          <Alert variant="error">{pdfMutation.error.message}</Alert>
        )}
      </div>

      <div className="border-t border-slate-200 pt-3">
        <p className="mb-2 text-xs font-medium text-slate-500">
          Generation History ({history.length})
        </p>

        {isLoading && <p className="text-xs text-slate-500">Loading history...</p>}
        {error && <Alert variant="error">{error.message}</Alert>}

        {!isLoading && !error && history.length === 0 && (
          <p className="text-xs text-slate-500">
            No PDFs generated yet. Click Preview or Download PDF above.
          </p>
        )}

        {history.length > 0 && (
          <ul className="space-y-2">
            {history.map((entry) => (
              <li
                key={entry.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-900">
                    {entry.templateName || 'Workspace Default'}
                  </p>
                  <p className="text-slate-500">
                    {entry.generator?.name || 'Team member'} · {formatQuotationDate(entry.createdAt)}
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={pdfMutation.isPending}
                  onClick={() => handlePreview(entry.templateId || null)}
                  title="Regenerate PDF with this template"
                >
                  <RefreshCw className="h-3 w-3" />
                  Regenerate
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {previewUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Quotation PDF Preview"
        >
          <div className="flex h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <p className="truncate text-sm font-semibold text-slate-900">{previewFileName}</p>
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={handlePrint}>
                  <Printer className="h-4 w-4" />
                  Print
                </Button>
                <Button
                  size="sm"
                  onClick={() => handleDownload()}
                  disabled={pdfMutation.isPending}
                >
                  <Download className="h-4 w-4" />
                  Download
                </Button>
                <button
                  type="button"
                  onClick={closePreview}
                  aria-label="Close PDF preview"
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <iframe
              ref={iframeRef}
              src={previewUrl}
              title={previewFileName}
              className="h-full w-full flex-1 bg-slate-100"
            />
          </div>
        </div>
      )}
    </Card>
  );
}
