import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, Download, Eye, Loader2, MessageSquare, XCircle } from 'lucide-react';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { Spinner } from '../../../components/feedback/Spinner.jsx';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Card } from '../../../components/ui/Card.jsx';
import { Input } from '../../../components/ui/Input.jsx';
import { Select } from '../../../components/ui/Select.jsx';
import { DynamicFieldValue } from '../../crmConfig/components/DynamicFieldsSection.jsx';
import { QuotationStatusBadge } from '../components/QuotationStatusBadge.jsx';
import { quotationService } from '../services/quotationService.js';
import { formatPricingBasis, formatPricingRate } from '../utils/quotationCalculations.js';
import { formatMoney, formatQuotationDate } from '../utils/quotationFormatters.js';

export function PublicQuotationPage() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState('');
  const [actionError, setActionError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);

  const [activePanel, setActivePanel] = useState(''); // 'accept' | 'reject' | 'negotiate' | ''
  const [customerName, setCustomerName] = useState('');
  const [termsAck, setTermsAck] = useState(false);
  const [remarks, setRemarks] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [negType, setNegType] = useState('PRICE_REDUCTION');
  const [negMessage, setNegMessage] = useState('');

  const refreshQuotation = async () => {
    try {
      const res = await quotationService.getPublicQuotation(token);
      setData(res);
      setCustomerName(res.quotation?.customerName || '');
    } catch (err) {
      setError(err?.message || 'This quotation link is invalid or unavailable.');
    }
  };

  useEffect(() => {
    let active = true;
    quotationService
      .getPublicQuotation(token)
      .then((res) => {
        if (!active) return;
        setData(res);
        setCustomerName(res.quotation?.customerName || '');
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.message || 'This quotation link is invalid or unavailable.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const handlePdf = async (mode) => {
    if (pdfLoading) return;
    setPdfLoading(true);
    setActionError('');
    try {
      const { blob, fileName } = await quotationService.fetchPublicPdfBlob(token, mode);
      const url = URL.createObjectURL(blob);
      if (mode === 'inline') {
        window.open(url, '_blank', 'noopener,noreferrer');
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      } else {
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch (err) {
      setActionError(err?.message || 'Unable to generate PDF.');
    } finally {
      setPdfLoading(false);
    }
  };

  const handleAccept = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setActionError('');
    try {
      await quotationService.acceptPublicQuotation(token, {
        customerName,
        termsAcknowledged: termsAck,
        remarks: remarks || null,
      });
      setActionMsg('Thank you! You have accepted this quotation.');
      setActivePanel('');
      await refreshQuotation();
    } catch (err) {
      setActionError(err?.message || 'Failed to accept quotation.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReject = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setActionError('');
    try {
      await quotationService.rejectPublicQuotation(token, {
        customerName,
        reason: rejectReason || null,
      });
      setActionMsg('You have declined this quotation.');
      setActivePanel('');
      await refreshQuotation();
    } catch (err) {
      setActionError(err?.message || 'Failed to decline quotation.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleNegotiate = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setActionError('');
    try {
      await quotationService.submitPublicNegotiation(token, {
        customerName,
        requestType: negType,
        message: negMessage,
      });
      setActionMsg('Your change request has been sent to the team.');
      setNegMessage('');
      setActivePanel('');
      await refreshQuotation();
    } catch (err) {
      setActionError(err?.message || 'Failed to submit change request.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Spinner label="Loading quotation..." />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <Card className="w-full max-w-md p-6 text-center space-y-3">
          <h1 className="text-lg font-semibold text-slate-900">Quotation Unavailable</h1>
          <Alert variant="error">{error}</Alert>
        </Card>
      </div>
    );
  }

  const { quotation: q, items = [], branding, acceptance, rejection, negotiations = [], quotationFields = [] } = data;
  const canRespond = ['SENT', 'VIEWED', 'NEGOTIATION'].includes(q.status);

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Brand Header */}
        <Card className="overflow-hidden">
          <div className="h-1.5 w-full" style={{ backgroundColor: branding.primaryColor || '#0f172a' }} />
          <div className="p-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div className="flex items-start gap-4">
              {branding.logoUrl && (
                <img
                  src={branding.logoUrl}
                  alt={branding.companyName}
                  className="h-12 w-auto max-w-[140px] shrink-0 rounded object-contain"
                />
              )}
              <div>
                <h1 className="text-xl font-bold text-slate-900">{branding.companyName}</h1>
              {branding.companyAddress && (
                <p className="mt-1 text-xs text-slate-600">{branding.companyAddress}</p>
              )}
              {(branding.companyEmail || branding.companyPhone) && (
                <p className="text-xs text-slate-500">
                  {[branding.companyEmail, branding.companyPhone].filter(Boolean).join(' · ')}
                </p>
              )}
              {branding.gstin && <p className="text-xs text-slate-500">GSTIN: {branding.gstin}</p>}
              </div>
            </div>

            <div className="text-left sm:text-right space-y-1">
              <div className="flex items-center gap-2 sm:justify-end">
                <span className="font-mono text-sm font-semibold text-slate-700">
                  {q.quotationNumber}
                </span>
                <QuotationStatusBadge status={q.status} />
              </div>
              <p className="text-xs text-slate-500">Version {q.currentVersion}</p>
              <p className="text-xs text-slate-600">Issued: {formatQuotationDate(q.issueDate)}</p>
              <p className="text-xs text-slate-600">Valid Until: {formatQuotationDate(q.validUntil)}</p>
            </div>
          </div>
        </Card>

        {actionMsg && <Alert variant="success">{actionMsg}</Alert>}
        {actionError && <Alert variant="error">{actionError}</Alert>}

        {acceptance && (
          <Alert variant="success">
            Accepted by <strong>{acceptance.customerName}</strong> on{' '}
            {formatQuotationDate(acceptance.acceptedAt)}.
          </Alert>
        )}
        {rejection && (
          <Alert variant="error">
            Declined by <strong>{rejection.customerName}</strong> on{' '}
            {formatQuotationDate(rejection.rejectedAt)}
            {rejection.reason ? ` — Reason: ${rejection.reason}` : ''}.
          </Alert>
        )}

        {/* Customer & Actions */}
        <Card className="p-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1 text-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Prepared For
            </p>
            <p className="font-semibold text-slate-900">{q.customerName || 'Valued Customer'}</p>
            {q.customerEmail && <p className="text-xs text-slate-600">{q.customerEmail}</p>}
            {q.customerAddress && <p className="text-xs text-slate-600">{q.customerAddress}</p>}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => handlePdf('inline')} disabled={pdfLoading}>
              {pdfLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Eye className="h-4 w-4" />}
              Preview PDF
            </Button>
            <Button variant="secondary" size="sm" onClick={() => handlePdf('attachment')} disabled={pdfLoading}>
              <Download className="h-4 w-4" />
              Download PDF
            </Button>
            {canRespond && (
              <>
                <Button size="sm" onClick={() => setActivePanel('accept')}>
                  <CheckCircle2 className="h-4 w-4" />
                  Accept Quotation
                </Button>
                <Button variant="secondary" size="sm" onClick={() => setActivePanel('negotiate')}>
                  <MessageSquare className="h-4 w-4" />
                  Request Changes
                </Button>
                <Button variant="danger" size="sm" onClick={() => setActivePanel('reject')}>
                  <XCircle className="h-4 w-4" />
                  Reject
                </Button>
              </>
            )}
          </div>
        </Card>

        {/* Interactive Customer Response Panel */}
        {canRespond && activePanel === 'accept' && (
          <Card className="p-6 border-slate-900">
            <form onSubmit={handleAccept} className="space-y-4">
              <h2 className="text-base font-semibold text-slate-900">Accept Quotation</h2>
              <Input
                label="Your Full Name"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
              />
              <Input
                label="Remarks (Optional)"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Any purchase order reference or note"
              />
              <label className="flex items-start gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  required
                  checked={termsAck}
                  onChange={(e) => setTermsAck(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300"
                />
                <span>
                  I confirm that I am authorized to accept quotation {q.quotationNumber} and agree
                  to the listed prices and terms &amp; conditions.
                </span>
              </label>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={() => setActivePanel('')}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting || !termsAck}>
                  Confirm Acceptance
                </Button>
              </div>
            </form>
          </Card>
        )}

        {canRespond && activePanel === 'reject' && (
          <Card className="p-6 border-rose-300">
            <form onSubmit={handleReject} className="space-y-4">
              <h2 className="text-base font-semibold text-slate-900">Decline Quotation</h2>
              <Input
                label="Your Full Name"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
              />
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Reason (Optional)
                </label>
                <textarea
                  rows={3}
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={() => setActivePanel('')}>
                  Cancel
                </Button>
                <Button type="submit" variant="danger" disabled={submitting}>
                  Confirm Decline
                </Button>
              </div>
            </form>
          </Card>
        )}

        {canRespond && activePanel === 'negotiate' && (
          <Card className="p-6">
            <form onSubmit={handleNegotiate} className="space-y-4">
              <h2 className="text-base font-semibold text-slate-900">Request Changes</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Your Name"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                />
                <Select
                  label="Request Type"
                  value={negType}
                  onChange={(e) => setNegType(e.target.value)}
                >
                  <option value="PRICE_REDUCTION">Reduce Price / Discount</option>
                  <option value="QUANTITY_CHANGE">Change Quantity</option>
                  <option value="DELIVERY_DATE">Change Delivery Date</option>
                  <option value="PAYMENT_TERMS">Modify Payment Terms</option>
                  <option value="ITEM_CHANGE">Add or Remove Items</option>
                  <option value="OTHER">Other</option>
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Requested Changes
                </label>
                <textarea
                  rows={3}
                  required
                  value={negMessage}
                  onChange={(e) => setNegMessage(e.target.value)}
                  placeholder="Describe the changes you would like us to review..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={() => setActivePanel('')}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  Submit Request
                </Button>
              </div>
            </form>
          </Card>
        )}

        {/* Line Items Table */}
        <Card className="overflow-hidden">
          <div className="border-b border-slate-200 px-6 py-4">
            <h2 className="text-base font-semibold text-slate-900">{q.title}</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-6 py-3">Item</th>
                  <th className="px-4 py-3 text-right">Qty</th>
                  <th className="px-4 py-3 text-right">Unit Price</th>
                  <th className="px-4 py-3 text-right">Tax</th>
                  <th className="px-6 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {items.map((item, idx) => (
                  <tr key={idx}>
                    <td className="px-6 py-3">
                      <p className="font-medium text-slate-900">{item.name}</p>
                      {item.description && (
                        <p className="text-xs text-slate-500">{item.description}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-700">
                      {formatPricingBasis(item)}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-700">
                      {formatPricingRate(item, q.currency, formatMoney)}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-700">{item.taxRate}%</td>
                    <td className="px-6 py-3 text-right font-medium text-slate-900">
                      {formatMoney(item.lineTotal, q.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="border-t border-slate-200 bg-slate-50 px-6 py-4 flex justify-end">
            <dl className="w-full max-w-xs space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <dt>Subtotal</dt>
                <dd>{formatMoney(q.subtotal, q.currency)}</dd>
              </div>
              {Number(q.discountAmount || 0) > 0 && (
                <div className="flex justify-between text-slate-600">
                  <dt>Discount</dt>
                  <dd>-{formatMoney(q.discountAmount, q.currency)}</dd>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <dt>Tax</dt>
                <dd>{formatMoney(q.taxAmount, q.currency)}</dd>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
                <dt>Grand Total</dt>
                <dd>{formatMoney(q.grandTotal, q.currency)}</dd>
              </div>
            </dl>
          </div>
        </Card>

        {quotationFields.length > 0 && Object.keys(q.customFields || {}).length > 0 && (
          <Card className="p-6 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Commercial Specifications
            </h3>
            <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              {quotationFields.map((field) => (
                <div key={field.fieldKey}>
                  <dt className="text-xs text-slate-500">{field.label}</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    <DynamicFieldValue
                      field={field}
                      value={q.customFields?.[field.fieldKey]}
                      currency={q.currency}
                    />
                  </dd>
                </div>
              ))}
            </dl>
          </Card>
        )}

        {(q.notes || q.termsAndConditions) && (
          <Card className="p-6 space-y-4 text-sm">
            {q.notes && (
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Notes
                </h3>
                <p className="mt-1 whitespace-pre-wrap text-slate-700">{q.notes}</p>
              </div>
            )}
            {q.termsAndConditions && (
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Terms &amp; Conditions
                </h3>
                <p className="mt-1 whitespace-pre-wrap text-slate-700">{q.termsAndConditions}</p>
              </div>
            )}
          </Card>
        )}

        {negotiations.length > 0 && (
          <Card className="p-6 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Submitted Change Requests
            </h3>
            <ul className="space-y-2 text-xs">
              {negotiations.map((n) => (
                <li key={n.id} className="rounded border border-slate-200 p-3 space-y-1">
                  <div className="flex justify-between">
                    <span className="font-semibold text-slate-800">
                      {n.requestType.replace(/_/g, ' ')}
                    </span>
                    <Badge tone="neutral">{n.status}</Badge>
                  </div>
                  <p className="text-slate-600">{n.message}</p>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </div>
  );
}
