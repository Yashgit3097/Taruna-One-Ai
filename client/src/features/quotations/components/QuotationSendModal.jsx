import React, { useState } from 'react';
import { Eye, Loader2, Send } from 'lucide-react';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Input } from '../../../components/ui/Input.jsx';
import { Modal } from '../../../components/ui/Modal.jsx';
import { Select } from '../../../components/ui/Select.jsx';
import {
  useFetchQuotationPdf,
  useQuotationTemplates,
  useSendQuotation,
} from '../hooks/useQuotations.js';
import { formatMoney, formatQuotationDate } from '../utils/quotationFormatters.js';

export function QuotationSendModal({ open, onClose, workspaceId, quotation }) {
  const { data: templates = [] } = useQuotationTemplates(workspaceId);
  const sendMutation = useSendQuotation(workspaceId, quotation.id);
  const previewMutation = useFetchQuotationPdf(workspaceId, quotation.id);

  const defaultTpl = templates.find((t) => t.isDefault) || templates[0] || null;
  const [recipientEmail, setRecipientEmail] = useState(quotation.customerEmailSnapshot || '');
  const [subject, setSubject] = useState(
    `Quotation ${quotation.quotationNumber}: ${quotation.title}`
  );
  const [message, setMessage] = useState(
    `Please review our quotation ${quotation.quotationNumber}. You can view, download, or respond directly using the secure link included in this email.`
  );
  const [templateId, setTemplateId] = useState(defaultTpl?.id || '');
  const [attachPdf, setAttachPdf] = useState(true);

  const handlePreviewPdf = async () => {
    try {
      const { blob } = await previewMutation.mutateAsync({
        templateId: templateId || defaultTpl?.id || null,
        mode: 'inline',
      });
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      // handled by previewMutation.error
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await sendMutation.mutateAsync({
        recipientEmail,
        subject,
        message,
        templateId: templateId || defaultTpl?.id || null,
        attachPdf,
        allowResend: quotation.status !== 'DRAFT',
      });
      onClose();
    } catch {
      // handled by sendMutation.error
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Send ${quotation.quotationNumber}`}
      description="Confirm recipient details and review your quotation before sending."
    >
      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
          <div className="flex justify-between">
            <span className="text-slate-500">Customer</span>
            <span className="font-medium text-slate-900">
              {quotation.customerNameSnapshot || '—'}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Total</span>
            <span className="font-semibold text-slate-900">
              {formatMoney(quotation.grandTotal, quotation.currency)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Valid Until</span>
            <span className="font-medium text-slate-900">
              {formatQuotationDate(quotation.validUntil)}
            </span>
          </div>
        </div>

        <Input
          label="Customer Email"
          type="email"
          required
          value={recipientEmail}
          onChange={(e) => setRecipientEmail(e.target.value)}
          placeholder="customer@company.com"
        />

        <Input
          label="Email Subject"
          required
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
        />

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">Message</label>
          <textarea
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>

        <Select
          label="PDF Template"
          value={templateId || defaultTpl?.id || ''}
          onChange={(e) => setTemplateId(e.target.value)}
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

        <div className="flex items-center justify-between">
          <label className="inline-flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={attachPdf}
              onChange={(e) => setAttachPdf(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            Attach PDF to email
          </label>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handlePreviewPdf}
            disabled={previewMutation.isPending}
          >
            <Eye className="h-3.5 w-3.5" />
            Review PDF
          </Button>
        </div>

        {(sendMutation.error || previewMutation.error) && (
          <Alert variant="error">
            {sendMutation.error?.message || previewMutation.error?.message}
          </Alert>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={sendMutation.isPending}>
            {sendMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            Confirm &amp; Send
          </Button>
        </div>
      </form>
    </Modal>
  );
}
