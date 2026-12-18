import React, { useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Mail,
  MessageCircle,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { Spinner } from '../../../components/feedback/Spinner.jsx';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Card } from '../../../components/ui/Card.jsx';
import { clientEnv } from '../../../config/env.js';
import {
  useCommChannels,
  useCommTemplates,
  useCreateCommChannel,
  useCreateCommTemplate,
  useDeleteCommChannel,
  useDeleteCommTemplate,
  useTestCommChannel,
} from '../hooks/useCommunications.js';

export function CommunicationSettingsPage() {
  const { workspaceId } = useParams();
  const { workspace } = useOutletContext() || {};
  const permissions = workspace?.membership?.permissions || [];
  const canManage = permissions.includes('communications.manage');

  const { data: channels = [], isLoading: loadingChannels } = useCommChannels(workspaceId);
  const { data: templates = [], isLoading: loadingTemplates } = useCommTemplates(workspaceId);

  const createChannelMutation = useCreateCommChannel(workspaceId);
  const testChannelMutation = useTestCommChannel(workspaceId);
  const deleteChannelMutation = useDeleteCommChannel(workspaceId);
  const createTemplateMutation = useCreateCommTemplate(workspaceId);
  const deleteTemplateMutation = useDeleteCommTemplate(workspaceId);

  const [channelForm, setChannelForm] = useState({
    channelType: 'EMAIL',
    displayName: '',
    smtpHost: '',
    smtpPort: '587',
    smtpUser: '',
    smtpPass: '',
    fromEmail: '',
    webhookSecret: '',
    phoneNumberId: '',
    businessAccountId: '',
    verifyToken: '',
    accessToken: '',
    appSecret: '',
  });
  const [channelError, setChannelError] = useState('');
  const [channelFeedback, setChannelFeedback] = useState('');

  const [templateForm, setTemplateForm] = useState({
    name: '',
    channelType: 'EMAIL',
    subject: '',
    body: '',
    whatsappTemplateName: '',
  });
  const [templateError, setTemplateError] = useState('');

  const apiBase = (clientEnv.apiBaseUrl || 'http://localhost:5000/api').replace(/\/$/, '');

  const handleCreateChannel = async (e) => {
    e.preventDefault();
    setChannelError('');
    setChannelFeedback('');
    if (!channelForm.displayName.trim()) {
      setChannelError('Display name is required.');
      return;
    }

    const isEmail = channelForm.channelType === 'EMAIL';
    const payload = {
      channelType: channelForm.channelType,
      provider: isEmail ? 'SMTP_WEBHOOK' : 'META_WHATSAPP_CLOUD',
      displayName: channelForm.displayName.trim(),
      connectionConfig: isEmail
        ? {
            smtpHost: channelForm.smtpHost.trim(),
            smtpPort: Number(channelForm.smtpPort) || 587,
            smtpUser: channelForm.smtpUser.trim(),
            fromEmail: channelForm.fromEmail.trim(),
          }
        : {
            phoneNumberId: channelForm.phoneNumberId.trim(),
            businessAccountId: channelForm.businessAccountId.trim(),
            verifyToken: channelForm.verifyToken.trim(),
          },
      secrets: isEmail
        ? {
            ...(channelForm.smtpPass ? { smtpPass: channelForm.smtpPass } : {}),
            ...(channelForm.webhookSecret ? { webhookSecret: channelForm.webhookSecret } : {}),
          }
        : {
            ...(channelForm.accessToken ? { accessToken: channelForm.accessToken } : {}),
            ...(channelForm.appSecret ? { appSecret: channelForm.appSecret } : {}),
          },
    };

    try {
      await createChannelMutation.mutateAsync(payload);
      setChannelFeedback('Channel saved with encrypted credentials.');
      setChannelForm((f) => ({
        ...f,
        displayName: '',
        smtpPass: '',
        webhookSecret: '',
        accessToken: '',
        appSecret: '',
      }));
    } catch (err) {
      setChannelError(err?.response?.data?.message || err?.message || 'Failed to add channel');
    }
  };

  const handleTestChannel = async (channelId) => {
    setChannelError('');
    setChannelFeedback('');
    try {
      const res = await testChannelMutation.mutateAsync(channelId);
      setChannelFeedback(
        res?.connectionStatus === 'CONNECTED'
          ? 'Connection test succeeded.'
          : `Connection test failed: ${res?.lastError || 'Unknown error'}`
      );
    } catch (err) {
      setChannelError(err?.response?.data?.message || err?.message || 'Connection test failed');
    }
  };

  const handleCreateTemplate = async (e) => {
    e.preventDefault();
    setTemplateError('');
    if (!templateForm.name.trim() || !templateForm.body.trim()) {
      setTemplateError('Template name and body are required.');
      return;
    }
    try {
      await createTemplateMutation.mutateAsync({
        name: templateForm.name.trim(),
        channelType: templateForm.channelType,
        subject: templateForm.channelType === 'EMAIL' ? templateForm.subject.trim() : null,
        body: templateForm.body.trim(),
        whatsappTemplateName:
          templateForm.channelType === 'WHATSAPP'
            ? templateForm.whatsappTemplateName.trim() || null
            : null,
      });
      setTemplateForm({
        name: '',
        channelType: 'EMAIL',
        subject: '',
        body: '',
        whatsappTemplateName: '',
      });
    } catch (err) {
      setTemplateError(err?.response?.data?.message || err?.message || 'Failed to create template');
    }
  };

  if (!canManage) {
    return (
      <Alert variant="error" title="Access Restricted">
        You do not have permission to manage communication channels or templates.
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Link
            to={`/w/${workspaceId}/communications`}
            className="mb-2 inline-flex items-center gap-1 text-xs font-medium text-neutral-500 hover:text-neutral-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Communications
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-950">
            Channels & Templates
          </h1>
          <p className="text-sm text-neutral-500">
            Connect workspace Email and official Meta WhatsApp Business Cloud channels and manage
            reusable reply templates.
          </p>
        </div>
      </div>

      {/* Channels Section */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="space-y-4 p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-neutral-950">Connected Channels</h2>
            <span className="inline-flex items-center gap-1 text-xs text-neutral-500">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              AES-256-GCM Encrypted Secrets
            </span>
          </div>

          {channelError ? <Alert variant="error">{channelError}</Alert> : null}
          {channelFeedback ? <Alert variant="info">{channelFeedback}</Alert> : null}

          {loadingChannels ? (
            <div className="flex justify-center py-8">
              <Spinner />
            </div>
          ) : channels.length === 0 ? (
            <p className="rounded-lg border border-dashed border-neutral-200 p-6 text-center text-sm text-neutral-500">
              No communication channels configured yet. Add Email or WhatsApp on the right.
            </p>
          ) : (
            <div className="space-y-3">
              {channels.map((ch) => (
                <div
                  key={ch.id}
                  className="rounded-xl border border-neutral-200 bg-white p-4 shadow-2xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {ch.channelType === 'WHATSAPP' ? (
                        <MessageCircle className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <Mail className="h-4 w-4 text-neutral-700" />
                      )}
                      <div>
                        <p className="text-sm font-semibold text-neutral-950">{ch.displayName}</p>
                        <p className="text-xs text-neutral-500">
                          {ch.channelType} · {ch.provider}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Badge
                        variant={ch.connectionStatus === 'CONNECTED' ? 'success' : 'neutral'}
                      >
                        {ch.connectionStatus}
                      </Badge>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleTestChannel(ch.id)}
                        disabled={testChannelMutation.isPending}
                      >
                        <RefreshCw className="mr-1 h-3.5 w-3.5" />
                        Test
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => deleteChannelMutation.mutate(ch.id)}
                        disabled={deleteChannelMutation.isPending}
                      >
                        <Trash2 className="h-4 w-4 text-rose-600" />
                      </Button>
                    </div>
                  </div>

                  {ch.lastError ? (
                    <p className="mt-2 rounded bg-rose-50 px-2.5 py-1 text-xs text-rose-700">
                      Last error: {ch.lastError}
                    </p>
                  ) : null}

                  <div className="mt-2 text-xs text-neutral-500">
                    <span>
                      Webhook URL:{' '}
                      <code className="rounded bg-neutral-100 px-1.5 py-0.5 text-[11px] text-neutral-800">
                        {apiBase}/webhooks/communications/
                        {ch.channelType === 'WHATSAPP' ? 'whatsapp' : 'email'}
                      </code>
                    </span>
                    {ch.hasConfiguredSecrets ? (
                      <span className="ml-3 inline-flex items-center gap-1 text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" />
                        Secrets stored
                      </span>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Add Channel Form */}
        <Card className="space-y-4 p-5 lg:col-span-5">
          <h2 className="text-base font-semibold text-neutral-950">Add Communication Channel</h2>
          <form onSubmit={handleCreateChannel} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-700">Channel Type</label>
              <select
                value={channelForm.channelType}
                onChange={(e) => setChannelForm((f) => ({ ...f, channelType: e.target.value }))}
                className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm"
              >
                <option value="EMAIL">Email (SMTP + Inbound Webhook)</option>
                <option value="WHATSAPP">WhatsApp Business (Meta Cloud API)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-700">Display Name</label>
              <input
                type="text"
                value={channelForm.displayName}
                onChange={(e) => setChannelForm((f) => ({ ...f, displayName: e.target.value }))}
                placeholder={
                  channelForm.channelType === 'EMAIL' ? 'Sales Support Email' : 'Official WhatsApp'
                }
                className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm"
              />
            </div>

            {channelForm.channelType === 'EMAIL' ? (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-neutral-700">
                      SMTP Host
                    </label>
                    <input
                      type="text"
                      value={channelForm.smtpHost}
                      onChange={(e) => setChannelForm((f) => ({ ...f, smtpHost: e.target.value }))}
                      placeholder="smtp.gmail.com"
                      className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-neutral-700">
                      SMTP Port
                    </label>
                    <input
                      type="number"
                      value={channelForm.smtpPort}
                      onChange={(e) => setChannelForm((f) => ({ ...f, smtpPort: e.target.value }))}
                      className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-neutral-700">
                    From Email
                  </label>
                  <input
                    type="email"
                    value={channelForm.fromEmail}
                    onChange={(e) => setChannelForm((f) => ({ ...f, fromEmail: e.target.value }))}
                    placeholder="sales@yourcompany.com"
                    className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-neutral-700">
                    SMTP Username
                  </label>
                  <input
                    type="text"
                    value={channelForm.smtpUser}
                    onChange={(e) => setChannelForm((f) => ({ ...f, smtpUser: e.target.value }))}
                    className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-neutral-700">
                    SMTP Password / App Password
                  </label>
                  <input
                    type="password"
                    value={channelForm.smtpPass}
                    onChange={(e) => setChannelForm((f) => ({ ...f, smtpPass: e.target.value }))}
                    className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-neutral-700">
                    Inbound Webhook Secret (HMAC)
                  </label>
                  <input
                    type="password"
                    value={channelForm.webhookSecret}
                    onChange={(e) =>
                      setChannelForm((f) => ({ ...f, webhookSecret: e.target.value }))
                    }
                    className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm"
                  />
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="mb-1 block text-xs font-medium text-neutral-700">
                    Meta Phone Number ID
                  </label>
                  <input
                    type="text"
                    value={channelForm.phoneNumberId}
                    onChange={(e) =>
                      setChannelForm((f) => ({ ...f, phoneNumberId: e.target.value }))
                    }
                    placeholder="102938475610293"
                    className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-neutral-700">
                    WhatsApp Business Account ID
                  </label>
                  <input
                    type="text"
                    value={channelForm.businessAccountId}
                    onChange={(e) =>
                      setChannelForm((f) => ({ ...f, businessAccountId: e.target.value }))
                    }
                    className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-neutral-700">
                    Webhook Verify Token
                  </label>
                  <input
                    type="text"
                    value={channelForm.verifyToken}
                    onChange={(e) => setChannelForm((f) => ({ ...f, verifyToken: e.target.value }))}
                    className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-neutral-700">
                    Permanent Access Token
                  </label>
                  <input
                    type="password"
                    value={channelForm.accessToken}
                    onChange={(e) => setChannelForm((f) => ({ ...f, accessToken: e.target.value }))}
                    className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-neutral-700">
                    Meta App Secret (HMAC Signature Verification)
                  </label>
                  <input
                    type="password"
                    value={channelForm.appSecret}
                    onChange={(e) => setChannelForm((f) => ({ ...f, appSecret: e.target.value }))}
                    className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm"
                  />
                </div>
              </>
            )}

            <Button type="submit" disabled={createChannelMutation.isPending} className="w-full">
              <Plus className="mr-1.5 h-4 w-4" />
              {createChannelMutation.isPending ? 'Saving...' : 'Save Channel'}
            </Button>
          </form>
        </Card>
      </div>

      {/* Templates Section */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="space-y-4 p-5 lg:col-span-7">
          <h2 className="text-base font-semibold text-neutral-950">Communication Templates</h2>
          {loadingTemplates ? (
            <div className="flex justify-center py-8">
              <Spinner />
            </div>
          ) : templates.length === 0 ? (
            <p className="rounded-lg border border-dashed border-neutral-200 p-6 text-center text-sm text-neutral-500">
              No communication templates yet.
            </p>
          ) : (
            <div className="space-y-3">
              {templates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-neutral-200 p-3.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-neutral-950">{tpl.name}</span>
                      <Badge variant="neutral">{tpl.channelType}</Badge>
                    </div>
                    {tpl.subject ? (
                      <p className="mt-1 text-xs font-medium text-neutral-700">
                        Subject: {tpl.subject}
                      </p>
                    ) : null}
                    {tpl.whatsappTemplateName ? (
                      <p className="mt-1 text-xs text-emerald-700">
                        Meta Template: {tpl.whatsappTemplateName}
                      </p>
                    ) : null}
                    <p className="mt-1 whitespace-pre-wrap text-xs text-neutral-600">{tpl.body}</p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => deleteTemplateMutation.mutate(tpl.id)}
                    disabled={deleteTemplateMutation.isPending}
                  >
                    <Trash2 className="h-4 w-4 text-rose-600" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="space-y-4 p-5 lg:col-span-5">
          <h2 className="text-base font-semibold text-neutral-950">Create Template</h2>
          {templateError ? <Alert variant="error">{templateError}</Alert> : null}
          <form onSubmit={handleCreateTemplate} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-700">
                Template Name
              </label>
              <input
                type="text"
                value={templateForm.name}
                onChange={(e) => setTemplateForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Quotation Follow-up"
                className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-700">Channel</label>
              <select
                value={templateForm.channelType}
                onChange={(e) => setTemplateForm((f) => ({ ...f, channelType: e.target.value }))}
                className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm"
              >
                <option value="EMAIL">Email</option>
                <option value="WHATSAPP">WhatsApp</option>
              </select>
            </div>
            {templateForm.channelType === 'EMAIL' ? (
              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700">Subject</label>
                <input
                  type="text"
                  value={templateForm.subject}
                  onChange={(e) => setTemplateForm((f) => ({ ...f, subject: e.target.value }))}
                  placeholder="Following up on your quotation"
                  className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm"
                />
              </div>
            ) : (
              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700">
                  Approved Meta Template Name (optional)
                </label>
                <input
                  type="text"
                  value={templateForm.whatsappTemplateName}
                  onChange={(e) =>
                    setTemplateForm((f) => ({ ...f, whatsappTemplateName: e.target.value }))
                  }
                  placeholder="quotation_followup_v1"
                  className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm"
                />
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-700">Body</label>
              <textarea
                rows={4}
                value={templateForm.body}
                onChange={(e) => setTemplateForm((f) => ({ ...f, body: e.target.value }))}
                placeholder="Hello, following up regarding..."
                className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm"
              />
            </div>
            <Button type="submit" disabled={createTemplateMutation.isPending} className="w-full">
              <Plus className="mr-1.5 h-4 w-4" />
              {createTemplateMutation.isPending ? 'Creating...' : 'Create Template'}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
