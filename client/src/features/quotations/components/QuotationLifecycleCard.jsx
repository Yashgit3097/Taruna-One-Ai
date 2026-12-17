import React, { useState } from 'react';
import { CheckCircle2, Copy, Link2, Mail, MessageSquare, ShieldOff, XCircle } from 'lucide-react';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Card } from '../../../components/ui/Card.jsx';
import {
  useCreatePublicLink,
  useQuotationLifecycle,
  useRespondToNegotiation,
  useRevokePublicLink,
} from '../hooks/useQuotations.js';
import { formatQuotationDate } from '../utils/quotationFormatters.js';

export function QuotationLifecycleCard({
  workspaceId,
  quotation,
  canSend = false,
  canUpdate = false,
}) {
  const { data: lifecycle, isLoading } = useQuotationLifecycle(workspaceId, quotation.id);
  const createLinkMutation = useCreatePublicLink(workspaceId, quotation.id);
  const revokeLinkMutation = useRevokePublicLink(workspaceId, quotation.id);
  const respondMutation = useRespondToNegotiation(workspaceId, quotation.id);

  const [generatedUrl, setGeneratedUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [renderNow] = useState(() => Date.now());

  const handleGenerateLink = async () => {
    try {
      const res = await createLinkMutation.mutateAsync({ expiresInDays: 15, revokePrevious: true });
      setGeneratedUrl(res.publicUrl);
      setCopied(false);
    } catch {
      // handled by mutation.error
    }
  };

  const handleCopy = async () => {
    if (!generatedUrl) return;
    await navigator.clipboard?.writeText(generatedUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const canCreateLink =
    canSend && !['CANCELLED', 'CONVERTED', 'EXPIRED'].includes(quotation.status);

  return (
    <div className="space-y-6">
      {/* Customer Response Summary */}
      {lifecycle?.acceptance && (
        <Card className="border-emerald-200 bg-emerald-50/50 p-5 space-y-2">
          <div className="flex items-center gap-2 text-emerald-800">
            <CheckCircle2 className="h-4 w-4" />
            <h3 className="text-sm font-semibold">Accepted by Customer</h3>
          </div>
          <p className="text-xs text-emerald-900">
            <strong>{lifecycle.acceptance.customerName}</strong> accepted v
            {lifecycle.acceptance.quotationVersion} on{' '}
            {formatQuotationDate(lifecycle.acceptance.acceptedAt)} (
            {lifecycle.acceptance.acceptanceMethod})
          </p>
          {lifecycle.acceptance.remarks && (
            <p className="text-xs text-emerald-800">Remarks: {lifecycle.acceptance.remarks}</p>
          )}
        </Card>
      )}

      {lifecycle?.rejection && (
        <Card className="border-rose-200 bg-rose-50/50 p-5 space-y-2">
          <div className="flex items-center gap-2 text-rose-800">
            <XCircle className="h-4 w-4" />
            <h3 className="text-sm font-semibold">Declined by Customer</h3>
          </div>
          <p className="text-xs text-rose-900">
            <strong>{lifecycle.rejection.customerName}</strong> declined v
            {lifecycle.rejection.quotationVersion} on{' '}
            {formatQuotationDate(lifecycle.rejection.rejectedAt)}
          </p>
          {lifecycle.rejection.reason && (
            <p className="text-xs text-rose-800">Reason: {lifecycle.rejection.reason}</p>
          )}
        </Card>
      )}

      {/* Negotiation Requests */}
      <Card className="p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-slate-500">
            <MessageSquare className="h-4 w-4" />
            Negotiation Requests
          </h3>
          <Badge tone="neutral">{lifecycle?.negotiations?.length || 0}</Badge>
        </div>

        {isLoading && <p className="text-xs text-slate-500">Loading lifecycle...</p>}
        {respondMutation.error && <Alert variant="error">{respondMutation.error.message}</Alert>}

        {!isLoading && (!lifecycle?.negotiations || lifecycle.negotiations.length === 0) && (
          <p className="text-xs text-slate-500">No customer change requests submitted.</p>
        )}

        {lifecycle?.negotiations?.length > 0 && (
          <ul className="space-y-2">
            {lifecycle.negotiations.map((neg) => (
              <li
                key={neg.id}
                className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">
                    {neg.requestType.replace(/_/g, ' ')} · v{neg.quotationVersion}
                  </span>
                  <Badge tone={neg.status === 'OPEN' ? 'warning' : 'neutral'}>{neg.status}</Badge>
                </div>
                <p className="text-slate-700">{neg.message}</p>
                <p className="text-slate-500">
                  {neg.customerName || 'Customer'} · {formatQuotationDate(neg.submittedAt)}
                </p>
                {canUpdate && neg.status === 'OPEN' && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={respondMutation.isPending}
                      onClick={() =>
                        respondMutation.mutate({
                          negotiationId: neg.id,
                          payload: { status: 'IN_REVIEW' },
                        })
                      }
                    >
                      Mark In Review
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={respondMutation.isPending}
                      onClick={() =>
                        respondMutation.mutate({
                          negotiationId: neg.id,
                          payload: { status: 'RESOLVED' },
                        })
                      }
                    >
                      Mark Resolved
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={respondMutation.isPending}
                      onClick={() =>
                        respondMutation.mutate({
                          negotiationId: neg.id,
                          payload: { status: 'DECLINED' },
                        })
                      }
                    >
                      Decline
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Public Customer Portal Links */}
      <Card className="p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-slate-500">
            <Link2 className="h-4 w-4" />
            Customer Portal Links
          </h3>
          {canCreateLink && (
            <Button
              size="sm"
              variant="secondary"
              onClick={handleGenerateLink}
              disabled={createLinkMutation.isPending}
            >
              Generate Link
            </Button>
          )}
        </div>

        {generatedUrl && (
          <div className="rounded-lg border border-slate-300 bg-slate-50 p-3 text-xs space-y-2">
            <p className="font-medium text-slate-700">
              New Customer Portal Link (copy now — raw token is not stored):
            </p>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={generatedUrl}
                className="w-full rounded border border-slate-200 bg-white px-2 py-1 font-mono text-[11px]"
              />
              <Button size="sm" variant="secondary" onClick={handleCopy}>
                <Copy className="h-3.5 w-3.5" />
                {copied ? 'Copied' : 'Copy'}
              </Button>
            </div>
          </div>
        )}

        {(createLinkMutation.error || revokeLinkMutation.error) && (
          <Alert variant="error">
            {createLinkMutation.error?.message || revokeLinkMutation.error?.message}
          </Alert>
        )}

        {lifecycle?.publicLinks?.length > 0 ? (
          <ul className="space-y-2">
            {lifecycle.publicLinks.map((lnk) => {
              const isExpired = new Date(lnk.expiresAt).getTime() <= renderNow;
              const isActive = !lnk.revokedAt && !isExpired && lnk.quotationVersion === quotation.currentVersion;
              return (
                <li
                  key={lnk.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-medium text-slate-900">
                      v{lnk.quotationVersion} · {lnk.viewCount} views
                    </p>
                    <p className="text-slate-500">
                      Expires {formatQuotationDate(lnk.expiresAt)}
                      {lnk.revokedAt ? ' · Revoked' : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={isActive ? 'success' : 'neutral'}>
                      {isActive ? 'Active' : lnk.revokedAt ? 'Revoked' : 'Inactive'}
                    </Badge>
                    {canSend && !lnk.revokedAt && (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={revokeLinkMutation.isPending}
                        onClick={() => revokeLinkMutation.mutate(lnk.id)}
                      >
                        <ShieldOff className="h-3 w-3" />
                        Revoke
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-xs text-slate-500">No customer portal links generated yet.</p>
        )}
      </Card>

      {/* Email Delivery History */}
      <Card className="p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-slate-500">
            <Mail className="h-4 w-4" />
            Email Delivery Logs
          </h3>
          <Badge tone="neutral">{lifecycle?.emailLogs?.length || 0}</Badge>
        </div>

        {lifecycle?.emailLogs?.length > 0 ? (
          <ul className="space-y-2">
            {lifecycle.emailLogs.map((log) => (
              <li
                key={log.id}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium text-slate-900">{log.recipientEmail}</span>
                  <Badge tone={log.deliveryStatus === 'SUBMITTED' ? 'success' : 'danger'}>
                    {log.deliveryStatus}
                  </Badge>
                </div>
                <p className="text-slate-500">
                  {log.senderName} · {log.provider} · {formatQuotationDate(log.sentAt)}
                </p>
                {log.errorMessage && <p className="text-rose-700">{log.errorMessage}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-slate-500">No emails sent for this quotation yet.</p>
        )}
      </Card>
    </div>
  );
}
