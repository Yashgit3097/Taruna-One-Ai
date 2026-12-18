import React, { useMemo, useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Archive,
  CheckCircle2,
  Clock,
  FileText,
  Lock,
  Mail,
  MessageCircle,
  MessageSquare,
  Plus,
  Search,
  Send,
  Settings,
  Sparkles,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { Spinner } from '../../../components/feedback/Spinner.jsx';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Card } from '../../../components/ui/Card.jsx';
import { useCurrentUser } from '../../auth/hooks/useAuth.js';
import { contactService } from '../../contacts/services/contactService.js';
import { useWorkspaceMembers } from '../../workspaces/hooks/useWorkspaces.js';
import { formatCurrency, formatDateTime } from '../../../utils/formatters.js';
import { communicationService } from '../services/communicationService.js';
import {
  useAddInternalNote,
  useAssignConversation,
  useCommChannels,
  useCommTemplates,
  useConversationDetail,
  useConversations,
  useSendMessage,
  useStartConversation,
  useUpdateConversation,
} from '../hooks/useCommunications.js';

const STATUS_BADGE = {
  OPEN: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
  CLOSED: 'bg-neutral-100 text-neutral-700 border-neutral-200',
  ARCHIVED: 'bg-neutral-100 text-neutral-500 border-neutral-200',
};

const DELIVERY_BADGE = {
  SUBMITTED: 'text-emerald-400',
  SENT: 'text-neutral-300',
  DELIVERED: 'text-sky-400',
  READ: 'text-emerald-400',
  FAILED: 'text-rose-400',
  QUEUED: 'text-amber-400',
  SIMULATED: 'text-neutral-400',
};

function ChannelIcon({ channelType, className = 'h-4 w-4' }) {
  if (channelType === 'WHATSAPP') {
    return <MessageCircle className={`${className} text-emerald-600`} />;
  }
  return <Mail className={`${className} text-neutral-700`} />;
}

export function CommunicationsPage() {
  const { workspaceId } = useParams();
  const { workspace } = useOutletContext() || {};
  const { data: currentUser } = useCurrentUser();
  const permissions = workspace?.membership?.permissions || [];
  const canSend = permissions.includes('communications.send');
  const canManage = permissions.includes('communications.manage');
  const canUseAI = permissions.includes('ai.use');

  const [filterTab, setFilterTab] = useState('ALL');
  const [channelFilter, setChannelFilter] = useState('');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState(null);

  // Customer search-to-mail state (center clean view & modal)
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [composeForm, setComposeForm] = useState({
    channelType: 'EMAIL',
    to: '',
    subject: '',
    body: '',
  });
  const [composeError, setComposeError] = useState('');

  const { data: customerSearchData, isLoading: searchingCustomers } = useQuery({
    queryKey: ['comms', 'contact-picker', workspaceId, customerSearch],
    queryFn: () => contactService.list(workspaceId, { search: customerSearch.trim(), limit: 8 }),
    enabled: Boolean(workspaceId),
  });
  const matchedContacts = customerSearchData?.items || [];

  const queryParams = useMemo(() => {
    const p = { limit: 30 };
    if (channelFilter) p.channelType = channelFilter;
    if (search.trim()) p.search = search.trim();
    if (filterTab === 'UNREAD') p.unreadOnly = true;
    if (filterTab === 'MINE') p.assignedTo = 'me';
    if (filterTab === 'UNASSIGNED') p.assignedTo = 'unassigned';
    if (filterTab === 'ARCHIVED') p.status = 'ARCHIVED';
    return p;
  }, [channelFilter, search, filterTab]);

  const { data: listData, isLoading: loadingList, error: listError } = useConversations(
    workspaceId,
    queryParams
  );
  const conversations = listData?.items || [];
  const syncedAt = listData?.syncedAt;
  // Keep center clean until user explicitly selects a thread or starts composing
  const activeConversationId = selectedId;

  const { data: detailData, isLoading: loadingDetail } = useConversationDetail(
    workspaceId,
    activeConversationId
  );
  const activeConv = detailData?.conversation || null;
  const messages = detailData?.messages || [];
  const contactContext = detailData?.contactContext || null;

  const { data: membersData } = useWorkspaceMembers(workspaceId);
  const members = membersData?.items || membersData || [];
  const { data: channels = [] } = useCommChannels(workspaceId);
  const { data: templates = [] } = useCommTemplates(workspaceId);

  const sendMutation = useSendMessage(workspaceId, activeConversationId);
  const noteMutation = useAddInternalNote(workspaceId, activeConversationId);
  const updateMutation = useUpdateConversation(workspaceId, activeConversationId);
  const assignMutation = useAssignConversation(workspaceId, activeConversationId);
  const startMutation = useStartConversation(workspaceId);

  // Thread composer state
  const [composerMode, setComposerMode] = useState('REPLY'); // REPLY | NOTE
  const [replySubject, setReplySubject] = useState('');
  const [replyBody, setReplyBody] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [composerError, setComposerError] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState('');

  // AI intelligence state
  const [aiTone, setAiTone] = useState('Professional');
  const [aiLoading, setAiLoading] = useState(null);
  const [aiSummary, setAiSummary] = useState(null);
  const [aiRequirements, setAiRequirements] = useState(null);
  const [aiError, setAiError] = useState('');

  // New message modal
  const [showNewModal, setShowNewModal] = useState(false);

  const handleSelectConversation = (id) => {
    setSelectedId(id);
    setSelectedCustomer(null);
    setAiSummary(null);
    setAiRequirements(null);
    setAiError('');
    setComposerError('');
  };

  const handlePickCustomer = (contact, openInModal = false) => {
    setSelectedCustomer(contact);
    setComposeError('');
    setComposeForm((prev) => ({
      ...prev,
      to: prev.channelType === 'WHATSAPP' ? contact.phone || '' : contact.email || '',
    }));
    if (!openInModal) {
      setSelectedId(null);
    }
  };

  const handleApplyTemplate = (templateId) => {
    setSelectedTemplateId(templateId);
    const tpl = templates.find((t) => t.id === templateId);
    if (!tpl) return;
    if (tpl.subject && !replySubject) setReplySubject(tpl.subject);
    setReplyBody(tpl.body || '');
  };

  const handleSendReply = async (e) => {
    e.preventDefault();
    setComposerError('');
    if (!replyBody.trim()) {
      setComposerError('Please enter a message before sending.');
      return;
    }
    try {
      await sendMutation.mutateAsync({
        channelType: activeConv?.channelType || 'EMAIL',
        to: activeConv?.participantIdentifier,
        subject:
          activeConv?.channelType === 'EMAIL'
            ? replySubject.trim() || activeConv?.subject || 'Re: Conversation'
            : undefined,
        body: replyBody.trim(),
        contactId: activeConv?.contactId || undefined,
        leadId: activeConv?.leadId || undefined,
      });
      setReplyBody('');
      setSelectedTemplateId('');
    } catch (err) {
      setComposerError(err?.response?.data?.message || err?.message || 'Failed to send message');
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    setComposerError('');
    if (!noteBody.trim()) {
      setComposerError('Please write an internal note.');
      return;
    }
    try {
      await noteMutation.mutateAsync(noteBody.trim());
      setNoteBody('');
    } catch (err) {
      setComposerError(err?.response?.data?.message || err?.message || 'Failed to save note');
    }
  };

  const handleAiSummarize = async () => {
    if (!activeConversationId) return;
    setAiError('');
    setAiLoading('summary');
    try {
      const res = await communicationService.summarize(workspaceId, activeConversationId);
      setAiSummary(res);
    } catch (err) {
      setAiError(err?.response?.data?.message || err?.message || 'AI summary failed');
    } finally {
      setAiLoading(null);
    }
  };

  const handleAiExtract = async () => {
    if (!activeConversationId) return;
    setAiError('');
    setAiLoading('extract');
    try {
      const res = await communicationService.extractRequirements(workspaceId, activeConversationId);
      setAiRequirements(res?.proposal || res);
    } catch (err) {
      setAiError(err?.response?.data?.message || err?.message || 'AI extraction failed');
    } finally {
      setAiLoading(null);
    }
  };

  const handleAiDraft = async () => {
    if (!activeConversationId) return;
    setAiError('');
    setAiLoading('draft');
    try {
      const res = await communicationService.draftReply(workspaceId, activeConversationId, {
        tone: aiTone,
      });
      if (res.subject && activeConv?.channelType === 'EMAIL' && !replySubject) {
        setReplySubject(res.subject);
      }
      setReplyBody(res.body || res.draft || '');
      setComposerMode('REPLY');
    } catch (err) {
      setAiError(err?.response?.data?.message || err?.message || 'AI draft failed');
    } finally {
      setAiLoading(null);
    }
  };

  const handleStartConversation = async (e) => {
    e.preventDefault();
    setComposeError('');
    if (!composeForm.to.trim() || !composeForm.body.trim()) {
      setComposeError('Please select a customer (or enter recipient) and write a message.');
      return;
    }
    try {
      const res = await startMutation.mutateAsync({
        channelType: composeForm.channelType,
        to: composeForm.to.trim(),
        subject: composeForm.channelType === 'EMAIL' ? composeForm.subject.trim() : undefined,
        body: composeForm.body.trim(),
        contactId: selectedCustomer?.id || undefined,
      });
      setShowNewModal(false);
      setComposeForm({ channelType: 'EMAIL', to: '', subject: '', body: '' });
      setSelectedCustomer(null);
      setCustomerSearch('');
      if (res?.conversation?.id) {
        setSelectedId(res.conversation.id);
      }
    } catch (err) {
      setComposeError(err?.response?.data?.message || err?.message || 'Failed to send message');
    }
  };

  const hasActiveChannel = (type) =>
    channels.some((c) => c.channelType === type && c.connectionStatus === 'CONNECTED');

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-950">Communications</h1>
          <p className="text-sm text-neutral-500">
            Search any customer to send a message, or manage Email and WhatsApp conversations
            {syncedAt ? ` · Synced ${formatDateTime(syncedAt)}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canManage ? (
            <Link to={`/w/${workspaceId}/communications/settings`}>
              <Button variant="secondary" size="sm">
                <Settings className="mr-1.5 h-4 w-4" />
                Channels & Templates
              </Button>
            </Link>
          ) : null}
          {canSend ? (
            <Button
              size="sm"
              onClick={() => {
                setComposeError('');
                setShowNewModal(true);
              }}
            >
              <Plus className="mr-1.5 h-4 w-4" />
              New Message
            </Button>
          ) : null}
        </div>
      </div>

      {listError ? (
        <Alert variant="error" title="Failed to load conversations">
          {listError?.response?.data?.message || listError.message}
        </Alert>
      ) : null}

      {/* 3-Panel Unified Inbox */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* LEFT PANEL: INBOX LIST */}
        <Card className="flex h-[calc(100vh-11.5rem)] min-h-[620px] flex-col overflow-hidden p-0 lg:col-span-3">
          <div className="space-y-2.5 border-b border-neutral-200 p-3.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-neutral-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter inbox threads..."
                className="w-full rounded-lg border border-neutral-200 bg-neutral-50 py-1.5 pl-8 pr-3 text-sm text-neutral-900 placeholder-neutral-400 focus:border-neutral-900 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-1">
              {[
                { key: 'ALL', label: 'All' },
                { key: 'UNREAD', label: 'Unread' },
                { key: 'MINE', label: 'Mine' },
                { key: 'UNASSIGNED', label: 'Unassigned' },
                { key: 'ARCHIVED', label: 'Archived' },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setFilterTab(t.key)}
                  className={`rounded-md px-2 py-1 text-xs font-medium transition ${
                    filterTab === t.key
                      ? 'bg-neutral-900 text-white'
                      : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <select
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value)}
              className="w-full rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-700 focus:border-neutral-900 focus:outline-none"
            >
              <option value="">All Channels</option>
              <option value="EMAIL">Email Only</option>
              <option value="WHATSAPP">WhatsApp Only</option>
            </select>
          </div>

          <div className="flex-1 divide-y divide-neutral-100 overflow-y-auto">
            {loadingList ? (
              <div className="flex items-center justify-center py-12">
                <Spinner />
              </div>
            ) : conversations.length === 0 ? (
              <div className="p-6 text-center text-sm text-neutral-500">
                No conversations yet. Search a customer in the center panel to send your first message.
              </div>
            ) : (
              conversations.map((conv) => {
                const isSelected = conv.id === activeConversationId;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => handleSelectConversation(conv.id)}
                    className={`w-full px-3.5 py-3 text-left transition ${
                      isSelected ? 'bg-neutral-100' : 'hover:bg-neutral-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <ChannelIcon channelType={conv.channelType} className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate text-sm font-medium text-neutral-950">
                          {conv.participantName || conv.participantIdentifier}
                        </span>
                      </div>
                      {conv.unreadCount > 0 ? (
                        <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-neutral-900 px-1.5 text-[11px] font-semibold text-white">
                          {conv.unreadCount}
                        </span>
                      ) : null}
                    </div>
                    {conv.subject ? (
                      <p className="mt-0.5 truncate text-xs font-medium text-neutral-700">
                        {conv.subject}
                      </p>
                    ) : null}
                    <p className="mt-0.5 truncate text-xs text-neutral-500">
                      {conv.lastMessagePreview || 'No messages yet'}
                    </p>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-neutral-400">
                      <span>{conv.lastMessageAt ? formatDateTime(conv.lastMessageAt) : ''}</span>
                      <span
                        className={`rounded border px-1.5 py-0.2 text-[10px] font-medium ${
                          STATUS_BADGE[conv.status] || STATUS_BADGE.OPEN
                        }`}
                      >
                        {conv.status}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </Card>

        {/* CENTER PANEL: CUSTOMER SEARCH & COMPOSE OR CONVERSATION THREAD */}
        <Card className="flex h-[calc(100vh-11.5rem)] min-h-[620px] flex-col overflow-hidden p-0 lg:col-span-6">
          {!activeConversationId ? (
            <div className="flex flex-1 flex-col overflow-y-auto p-6">
              <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col space-y-5">
                <div className="flex items-center gap-3 border-b border-neutral-200 pb-4">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-900 text-white">
                    <MessageSquare className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-neutral-950">
                      Compose Customer Message
                    </h2>
                    <p className="text-xs text-neutral-500">
                      Search and select any CRM customer below to send an Email or WhatsApp message.
                    </p>
                  </div>
                </div>

                {/* Customer Search Picker */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-500">
                    1. Search & Select Customer
                  </label>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-neutral-400" />
                    <input
                      type="text"
                      value={customerSearch}
                      onChange={(e) => setCustomerSearch(e.target.value)}
                      placeholder="Type customer name, company, or email..."
                      className="w-full rounded-xl border border-neutral-200 bg-neutral-50 py-2 pl-9 pr-3 text-sm text-neutral-900 placeholder-neutral-400 focus:border-neutral-900 focus:bg-white focus:outline-none"
                    />
                  </div>

                  {selectedCustomer ? (
                    <div className="flex items-center justify-between rounded-xl border border-neutral-900 bg-neutral-50 px-3.5 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <User className="h-4 w-4 text-neutral-700" />
                        <div>
                          <p className="text-sm font-semibold text-neutral-950">
                            {selectedCustomer.firstName} {selectedCustomer.lastName || ''}
                            {selectedCustomer.companyName ? ` · ${selectedCustomer.companyName}` : ''}
                          </p>
                          <p className="text-xs text-neutral-500">
                            {selectedCustomer.email || 'No email'}
                            {selectedCustomer.phone ? ` · ${selectedCustomer.phone}` : ''}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCustomer(null);
                          setComposeForm((f) => ({ ...f, to: '' }));
                        }}
                        className="rounded-lg p-1 text-neutral-500 hover:bg-neutral-200 hover:text-neutral-900"
                        title="Clear selected customer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="max-h-44 overflow-y-auto rounded-xl border border-neutral-200 bg-white divide-y divide-neutral-100">
                      {searchingCustomers ? (
                        <div className="flex items-center justify-center py-4">
                          <Spinner />
                        </div>
                      ) : matchedContacts.length === 0 ? (
                        <p className="p-3 text-center text-xs text-neutral-500">
                          No matching CRM contacts found. You can still enter an email or phone manually below.
                        </p>
                      ) : (
                        matchedContacts.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => handlePickCustomer(c, false)}
                            className="flex w-full items-center justify-between px-3.5 py-2.5 text-left hover:bg-neutral-50"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-neutral-900">
                                {c.firstName} {c.lastName || ''}
                                {c.companyName ? ` (${c.companyName})` : ''}
                              </p>
                              <p className="truncate text-xs text-neutral-500">
                                {c.email || c.phone || 'No contact address'}
                              </p>
                            </div>
                            <span className="ml-2 shrink-0 text-xs font-medium text-neutral-700">
                              Select
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>

                {/* Large Compose Form */}
                {canSend ? (
                  <form onSubmit={handleStartConversation} className="flex flex-1 flex-col space-y-3">
                    {composeError ? <Alert variant="error">{composeError}</Alert> : null}

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-neutral-700">
                          Channel
                        </label>
                        <select
                          value={composeForm.channelType}
                          onChange={(e) => {
                            const nextCh = e.target.value;
                            setComposeForm((f) => ({
                              ...f,
                              channelType: nextCh,
                              to: selectedCustomer
                                ? nextCh === 'WHATSAPP'
                                  ? selectedCustomer.phone || ''
                                  : selectedCustomer.email || ''
                                : f.to,
                            }));
                          }}
                          className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm focus:border-neutral-900 focus:outline-none"
                        >
                          <option value="EMAIL">Email</option>
                          <option value="WHATSAPP">WhatsApp Business</option>
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-medium text-neutral-700">
                          {composeForm.channelType === 'WHATSAPP'
                            ? 'Recipient Phone (E.164)'
                            : 'Recipient Email'}
                        </label>
                        <input
                          type="text"
                          value={composeForm.to}
                          onChange={(e) => setComposeForm((f) => ({ ...f, to: e.target.value }))}
                          placeholder={
                            composeForm.channelType === 'WHATSAPP'
                              ? '+919876543210'
                              : 'customer@company.com'
                          }
                          className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm focus:border-neutral-900 focus:outline-none"
                        />
                      </div>
                    </div>

                    {composeForm.channelType === 'EMAIL' ? (
                      <div>
                        <label className="mb-1 block text-xs font-medium text-neutral-700">
                          Subject
                        </label>
                        <input
                          type="text"
                          value={composeForm.subject}
                          onChange={(e) =>
                            setComposeForm((f) => ({ ...f, subject: e.target.value }))
                          }
                          placeholder="e.g., Proposal follow-up or project discussion"
                          className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm focus:border-neutral-900 focus:outline-none"
                        />
                      </div>
                    ) : null}

                    <div className="flex flex-1 flex-col">
                      <label className="mb-1 block text-xs font-medium text-neutral-700">
                        Message
                      </label>
                      <textarea
                        rows={7}
                        value={composeForm.body}
                        onChange={(e) => setComposeForm((f) => ({ ...f, body: e.target.value }))}
                        placeholder="Write your message here..."
                        className="min-h-[180px] w-full flex-1 resize-y rounded-xl border border-neutral-200 p-3.5 text-sm leading-relaxed focus:border-neutral-900 focus:outline-none"
                      />
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      {!hasActiveChannel(composeForm.channelType) ? (
                        <span className="text-xs text-amber-700">
                          No connected {composeForm.channelType} channel yet.{' '}
                          <Link
                            to={`/w/${workspaceId}/communications/settings`}
                            className="font-semibold underline"
                          >
                            Configure
                          </Link>
                        </span>
                      ) : (
                        <span className="text-xs text-emerald-700">
                          Connected {composeForm.channelType} channel ready
                        </span>
                      )}
                      <Button type="submit" disabled={startMutation.isPending}>
                        <Send className="mr-1.5 h-4 w-4" />
                        {startMutation.isPending ? 'Sending...' : 'Send Message'}
                      </Button>
                    </div>
                  </form>
                ) : null}
              </div>
            </div>
          ) : loadingDetail ? (
            <div className="flex flex-1 items-center justify-center">
              <Spinner />
            </div>
          ) : activeConv ? (
            <>
              {/* Thread Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 px-4 py-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <ChannelIcon channelType={activeConv.channelType} />
                    <h2 className="truncate text-sm font-semibold text-neutral-950">
                      {activeConv.participantName || activeConv.participantIdentifier}
                    </h2>
                    <span
                      className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                        STATUS_BADGE[activeConv.status] || STATUS_BADGE.OPEN
                      }`}
                    >
                      {activeConv.status}
                    </span>
                  </div>
                  <p className="truncate text-xs text-neutral-500">
                    {activeConv.participantIdentifier}
                    {activeConv.subject ? ` · ${activeConv.subject}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedId(null)}
                    title="Back to customer search & compose"
                  >
                    New / Search
                  </Button>

                  <select
                    value={activeConv.assignedUserId || ''}
                    onChange={(e) => assignMutation.mutate(e.target.value || null)}
                    disabled={!canSend || assignMutation.isPending}
                    className="rounded-lg border border-neutral-200 bg-white px-2 py-1 text-xs text-neutral-700 focus:border-neutral-900 focus:outline-none"
                    title="Assign owner"
                  >
                    <option value="">Unassigned</option>
                    {currentUser ? (
                      <option value={currentUser.id}>Me ({currentUser.fullName || currentUser.email})</option>
                    ) : null}
                    {Array.isArray(members)
                      ? members
                          .filter((m) => m.userId !== currentUser?.id)
                          .map((m) => (
                            <option key={m.userId} value={m.userId}>
                              {m.user?.fullName || m.user?.email || m.userId}
                            </option>
                          ))
                      : null}
                  </select>

                  {activeConv.status !== 'CLOSED' ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => updateMutation.mutate({ status: 'CLOSED' })}
                      disabled={updateMutation.isPending}
                    >
                      <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                      Close
                    </Button>
                  ) : (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => updateMutation.mutate({ status: 'OPEN' })}
                      disabled={updateMutation.isPending}
                    >
                      Reopen
                    </Button>
                  )}

                  {activeConv.status !== 'ARCHIVED' ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => updateMutation.mutate({ status: 'ARCHIVED' })}
                      disabled={updateMutation.isPending}
                      title="Archive conversation"
                    >
                      <Archive className="h-3.5 w-3.5" />
                    </Button>
                  ) : null}
                </div>
              </div>

              {/* Message History */}
              <div className="flex-1 space-y-3 overflow-y-auto bg-neutral-50/60 p-4">
                {messages.length === 0 ? (
                  <p className="py-8 text-center text-xs text-neutral-500">
                    No messages recorded in this thread yet.
                  </p>
                ) : (
                  messages.map((msg) => {
                    if (msg.direction === 'INTERNAL_NOTE') {
                      return (
                        <div
                          key={msg.id}
                          className="mx-auto max-w-xl rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950"
                        >
                          <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-amber-800">
                            <span className="inline-flex items-center gap-1">
                              <Lock className="h-3 w-3" />
                              Internal Note (Not sent to customer)
                            </span>
                            <span>{formatDateTime(msg.createdAt)}</span>
                          </div>
                          <p className="whitespace-pre-wrap">{msg.body}</p>
                        </div>
                      );
                    }

                    const isOutbound = msg.direction === 'OUTBOUND';
                    return (
                      <div
                        key={msg.id}
                        className={`flex ${isOutbound ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm shadow-xs ${
                            isOutbound
                              ? 'bg-neutral-900 text-white'
                              : 'border border-neutral-200 bg-white text-neutral-900'
                          }`}
                        >
                          {msg.subject ? (
                            <p
                              className={`mb-1 text-xs font-semibold ${
                                isOutbound ? 'text-neutral-300' : 'text-neutral-700'
                              }`}
                            >
                              {msg.subject}
                            </p>
                          ) : null}
                          <p className="whitespace-pre-wrap break-words text-[13px] leading-relaxed">
                            {msg.body}
                          </p>
                          <div className="mt-1.5 flex items-center justify-between gap-3 text-[10px] text-neutral-400">
                            <span>{formatDateTime(msg.createdAt)}</span>
                            {isOutbound ? (
                              <span className={DELIVERY_BADGE[msg.deliveryStatus] || ''}>
                                {msg.deliveryStatus}
                                {msg.deliveryError ? ` · ${msg.deliveryError}` : ''}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Spacious Thread Reply / Internal Note Composer */}
              {canSend ? (
                <div className="border-t border-neutral-200 bg-white p-4">
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1 rounded-lg bg-neutral-100 p-0.5">
                      <button
                        type="button"
                        onClick={() => setComposerMode('REPLY')}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                          composerMode === 'REPLY'
                            ? 'bg-white text-neutral-950 shadow-xs'
                            : 'text-neutral-600'
                        }`}
                      >
                        Reply ({activeConv.channelType})
                      </button>
                      <button
                        type="button"
                        onClick={() => setComposerMode('NOTE')}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                          composerMode === 'NOTE'
                            ? 'bg-amber-100 text-amber-950 shadow-xs'
                            : 'text-neutral-600'
                        }`}
                      >
                        Internal Note
                      </button>
                    </div>

                    {composerMode === 'REPLY' ? (
                      <div className="flex flex-wrap items-center gap-2">
                        {templates.length > 0 ? (
                          <select
                            value={selectedTemplateId}
                            onChange={(e) => handleApplyTemplate(e.target.value)}
                            className="rounded-lg border border-neutral-200 bg-white px-2 py-1 text-xs text-neutral-700"
                          >
                            <option value="">Insert template...</option>
                            {templates
                              .filter((t) => t.channelType === activeConv.channelType && t.isActive)
                              .map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.name}
                                </option>
                              ))}
                          </select>
                        ) : null}

                        {canUseAI ? (
                          <div className="flex items-center gap-1">
                            <select
                              value={aiTone}
                              onChange={(e) => setAiTone(e.target.value)}
                              className="rounded-lg border border-neutral-200 bg-white px-2 py-1 text-xs text-neutral-700"
                            >
                              <option value="Professional">Professional</option>
                              <option value="Friendly">Friendly</option>
                              <option value="Formal">Formal</option>
                              <option value="Concise">Concise</option>
                            </select>
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={handleAiDraft}
                              disabled={aiLoading === 'draft'}
                            >
                              <Sparkles className="mr-1 h-3.5 w-3.5" />
                              {aiLoading === 'draft' ? 'Drafting...' : 'AI Draft'}
                            </Button>
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </div>

                  {composerError ? (
                    <p className="mb-2 text-xs text-rose-600">{composerError}</p>
                  ) : null}

                  {composerMode === 'REPLY' ? (
                    <form onSubmit={handleSendReply} className="space-y-2.5">
                      {!hasActiveChannel(activeConv.channelType) ? (
                        <p className="rounded-md bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800">
                          No connected {activeConv.channelType} channel configured. Configure one in{' '}
                          <Link
                            to={`/w/${workspaceId}/communications/settings`}
                            className="font-semibold underline"
                          >
                            Channels & Templates
                          </Link>{' '}
                          to deliver outbound messages.
                        </p>
                      ) : null}
                      {activeConv.channelType === 'EMAIL' ? (
                        <input
                          type="text"
                          value={replySubject}
                          onChange={(e) => setReplySubject(e.target.value)}
                          placeholder={`Subject (default: ${activeConv.subject || 'Re: Conversation'})`}
                          className="w-full rounded-lg border border-neutral-200 px-3 py-1.5 text-xs focus:border-neutral-900 focus:outline-none"
                        />
                      ) : null}
                      <textarea
                        rows={5}
                        value={replyBody}
                        onChange={(e) => setReplyBody(e.target.value)}
                        placeholder={`Write your ${activeConv.channelType.toLowerCase()} reply...`}
                        className="min-h-[120px] w-full resize-y rounded-xl border border-neutral-200 p-3 text-sm leading-relaxed focus:border-neutral-900 focus:outline-none"
                      />
                      <div className="flex justify-end">
                        <Button type="submit" disabled={sendMutation.isPending}>
                          <Send className="mr-1.5 h-3.5 w-3.5" />
                          {sendMutation.isPending ? 'Sending...' : 'Send Reply'}
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <form onSubmit={handleAddNote} className="space-y-2.5">
                      <textarea
                        rows={5}
                        value={noteBody}
                        onChange={(e) => setNoteBody(e.target.value)}
                        placeholder="Add an internal note visible only to your team..."
                        className="min-h-[120px] w-full resize-y rounded-xl border border-amber-200 bg-amber-50/40 p-3 text-sm leading-relaxed focus:border-amber-500 focus:outline-none"
                      />
                      <div className="flex justify-end">
                        <Button
                          type="submit"
                          variant="secondary"
                          disabled={noteMutation.isPending}
                        >
                          {noteMutation.isPending ? 'Saving...' : 'Save Internal Note'}
                        </Button>
                      </div>
                    </form>
                  )}
                </div>
              ) : null}
            </>
          ) : null}
        </Card>

        {/* RIGHT PANEL: CUSTOMER CONTEXT & AI INTELLIGENCE */}
        <Card className="flex h-[calc(100vh-11.5rem)] min-h-[620px] flex-col overflow-y-auto p-4 lg:col-span-3">
          {!activeConv ? (
            <div className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                Customer Context
              </h3>
              {selectedCustomer ? (
                <div className="rounded-xl border border-neutral-200 p-3.5">
                  <Link
                    to={`/w/${workspaceId}/contacts/${selectedCustomer.id}`}
                    className="block truncate text-sm font-semibold text-neutral-950 hover:underline"
                  >
                    {selectedCustomer.firstName} {selectedCustomer.lastName || ''}
                  </Link>
                  {selectedCustomer.companyName ? (
                    <p className="truncate text-xs text-neutral-600">
                      {selectedCustomer.companyName}
                    </p>
                  ) : null}
                  <div className="mt-2 space-y-1 text-xs text-neutral-600">
                    {selectedCustomer.email ? <p>{selectedCustomer.email}</p> : null}
                    {selectedCustomer.phone ? <p>{selectedCustomer.phone}</p> : null}
                  </div>
                </div>
              ) : (
                <p className="rounded-lg border border-dashed border-neutral-200 p-4 text-xs text-neutral-500">
                  Select a customer or conversation to view linked CRM contacts, leads, quotations,
                  and AI insights.
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {/* Contact */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                  Customer Context
                </h3>
                {contactContext?.contact ? (
                  <div className="mt-2 rounded-lg border border-neutral-200 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          to={`/w/${workspaceId}/contacts/${contactContext.contact.id}`}
                          className="block truncate text-sm font-semibold text-neutral-950 hover:underline"
                        >
                          {contactContext.contact.firstName} {contactContext.contact.lastName || ''}
                        </Link>
                        {contactContext.contact.companyName ? (
                          <p className="truncate text-xs text-neutral-600">
                            {contactContext.contact.companyName}
                          </p>
                        ) : null}
                      </div>
                      {contactContext.health ? (
                        <Badge variant="neutral">{contactContext.health.label || 'Active'}</Badge>
                      ) : null}
                    </div>
                    <div className="mt-2 space-y-1 text-xs text-neutral-600">
                      {contactContext.contact.email ? <p>{contactContext.contact.email}</p> : null}
                      {contactContext.contact.phone ? <p>{contactContext.contact.phone}</p> : null}
                    </div>
                  </div>
                ) : (
                  <p className="mt-2 rounded-lg border border-dashed border-neutral-200 p-3 text-xs text-neutral-500">
                    No matching CRM contact linked yet ({activeConv.participantIdentifier}).
                  </p>
                )}
              </div>

              {/* AI Conversation Intelligence */}
              {canUseAI ? (
                <div className="space-y-2 border-t border-neutral-200 pt-3">
                  <div className="flex items-center justify-between">
                    <h3 className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-neutral-500">
                      <Sparkles className="h-3.5 w-3.5 text-neutral-800" />
                      AI Intelligence
                    </h3>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={handleAiSummarize}
                      disabled={aiLoading === 'summary'}
                    >
                      {aiLoading === 'summary' ? 'Summarizing...' : 'Summarize'}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={handleAiExtract}
                      disabled={aiLoading === 'extract'}
                    >
                      {aiLoading === 'extract' ? 'Extracting...' : 'Requirements'}
                    </Button>
                  </div>

                  {aiError ? <p className="text-xs text-rose-600">{aiError}</p> : null}

                  {aiSummary ? (
                    <div className="space-y-1.5 rounded-lg border border-neutral-200 bg-neutral-50 p-2.5 text-xs">
                      <div className="flex items-center justify-between font-semibold text-neutral-900">
                        <span>Summary</span>
                        {aiSummary.sentiment ? <Badge>{aiSummary.sentiment}</Badge> : null}
                      </div>
                      <p className="text-neutral-700">{aiSummary.summary}</p>
                      {Array.isArray(aiSummary.keyPoints) && aiSummary.keyPoints.length > 0 ? (
                        <ul className="list-disc space-y-0.5 pl-4 text-neutral-600">
                          {aiSummary.keyPoints.map((pt, i) => (
                            <li key={i}>{pt}</li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  ) : null}

                  {aiRequirements ? (
                    <div className="space-y-1.5 rounded-lg border border-neutral-200 bg-neutral-50 p-2.5 text-xs">
                      <p className="font-semibold text-neutral-900">Extracted Requirements</p>
                      {Array.isArray(aiRequirements.requirements) &&
                      aiRequirements.requirements.length > 0 ? (
                        <ul className="list-disc space-y-0.5 pl-4 text-neutral-700">
                          {aiRequirements.requirements.map((r, i) => (
                            <li key={i}>{r}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-neutral-500">No explicit requirements detected.</p>
                      )}
                      {aiRequirements.budgetSignals ? (
                        <p className="text-neutral-600">
                          <strong>Budget:</strong> {aiRequirements.budgetSignals}
                        </p>
                      ) : null}
                      {aiRequirements.timelineSignals ? (
                        <p className="text-neutral-600">
                          <strong>Timeline:</strong> {aiRequirements.timelineSignals}
                        </p>
                      ) : null}
                      {aiRequirements.suggestedNextStep ? (
                        <p className="text-neutral-800">
                          <strong>Next Step:</strong> {aiRequirements.suggestedNextStep}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : null}

              {/* Leads */}
              <div className="border-t border-neutral-200 pt-3">
                <h3 className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-neutral-500">
                  <UserCheck className="h-3.5 w-3.5" />
                  Linked Leads ({contactContext?.leads?.length || 0})
                </h3>
                <div className="mt-2 space-y-1.5">
                  {(contactContext?.leads || []).slice(0, 3).map((lead) => (
                    <Link
                      key={lead.id}
                      to={`/w/${workspaceId}/leads/${lead.id}`}
                      className="block rounded-lg border border-neutral-200 p-2 text-xs hover:bg-neutral-50"
                    >
                      <p className="font-medium text-neutral-900">{lead.title}</p>
                      <p className="text-neutral-500">Stage: {lead.status}</p>
                    </Link>
                  ))}
                  {(!contactContext?.leads || contactContext.leads.length === 0) && (
                    <p className="text-xs text-neutral-400">No linked leads</p>
                  )}
                </div>
              </div>

              {/* Quotations */}
              <div className="border-t border-neutral-200 pt-3">
                <h3 className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-neutral-500">
                  <FileText className="h-3.5 w-3.5" />
                  Recent Quotations ({contactContext?.quotations?.length || 0})
                </h3>
                <div className="mt-2 space-y-1.5">
                  {(contactContext?.quotations || []).slice(0, 3).map((q) => (
                    <Link
                      key={q.id}
                      to={`/w/${workspaceId}/quotations/${q.id}`}
                      className="block rounded-lg border border-neutral-200 p-2 text-xs hover:bg-neutral-50"
                    >
                      <div className="flex items-center justify-between font-medium text-neutral-900">
                        <span>{q.quotationNumber}</span>
                        <span>{formatCurrency(q.grandTotal, q.currency)}</span>
                      </div>
                      <p className="text-neutral-500">{q.status}</p>
                    </Link>
                  ))}
                  {(!contactContext?.quotations || contactContext.quotations.length === 0) && (
                    <p className="text-xs text-neutral-400">No quotations</p>
                  )}
                </div>
              </div>

              {/* Pending Tasks */}
              <div className="border-t border-neutral-200 pt-3">
                <h3 className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-neutral-500">
                  <Clock className="h-3.5 w-3.5" />
                  Pending Tasks ({contactContext?.tasks?.length || 0})
                </h3>
                <div className="mt-2 space-y-1.5">
                  {(contactContext?.tasks || []).slice(0, 3).map((t) => (
                    <div key={t.id} className="rounded-lg border border-neutral-200 p-2 text-xs">
                      <p className="font-medium text-neutral-900">{t.title}</p>
                      <p className="text-neutral-500">
                        {t.status} {t.dueDate ? `· Due ${formatDateTime(t.dueDate)}` : ''}
                      </p>
                    </div>
                  ))}
                  {(!contactContext?.tasks || contactContext.tasks.length === 0) && (
                    <p className="text-xs text-neutral-400">No pending tasks</p>
                  )}
                </div>
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* New Message Modal with Customer Search */}
      {showNewModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-neutral-950">New Customer Message</h2>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="rounded-lg p-1 text-neutral-500 hover:bg-neutral-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {composeError ? (
              <Alert variant="error" className="mb-3">
                {composeError}
              </Alert>
            ) : null}
            <form onSubmit={handleStartConversation} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700">
                  Search Customer
                </label>
                <input
                  type="text"
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  placeholder="Type name, company, or email..."
                  className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm focus:border-neutral-900 focus:outline-none"
                />
                {matchedContacts.length > 0 ? (
                  <div className="mt-1.5 max-h-32 overflow-y-auto rounded-lg border border-neutral-200 divide-y divide-neutral-100">
                    {matchedContacts.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handlePickCustomer(c, true)}
                        className="flex w-full items-center justify-between px-3 py-1.5 text-left text-xs hover:bg-neutral-50"
                      >
                        <span className="font-medium text-neutral-900">
                          {c.firstName} {c.lastName || ''} {c.companyName ? `(${c.companyName})` : ''}
                        </span>
                        <span className="text-neutral-500">{c.email || c.phone}</span>
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-neutral-700">Channel</label>
                  <select
                    value={composeForm.channelType}
                    onChange={(e) => {
                      const nextCh = e.target.value;
                      setComposeForm((f) => ({
                        ...f,
                        channelType: nextCh,
                        to: selectedCustomer
                          ? nextCh === 'WHATSAPP'
                            ? selectedCustomer.phone || ''
                            : selectedCustomer.email || ''
                          : f.to,
                      }));
                    }}
                    className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm focus:border-neutral-900 focus:outline-none"
                  >
                    <option value="EMAIL">Email</option>
                    <option value="WHATSAPP">WhatsApp Business</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-neutral-700">
                    {composeForm.channelType === 'WHATSAPP'
                      ? 'Customer Phone (E.164)'
                      : 'Customer Email'}
                  </label>
                  <input
                    type="text"
                    value={composeForm.to}
                    onChange={(e) => setComposeForm((f) => ({ ...f, to: e.target.value }))}
                    placeholder={
                      composeForm.channelType === 'WHATSAPP'
                        ? '+919876543210'
                        : 'customer@company.com'
                    }
                    className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm focus:border-neutral-900 focus:outline-none"
                  />
                </div>
              </div>

              {composeForm.channelType === 'EMAIL' ? (
                <div>
                  <label className="mb-1 block text-xs font-medium text-neutral-700">Subject</label>
                  <input
                    type="text"
                    value={composeForm.subject}
                    onChange={(e) => setComposeForm((f) => ({ ...f, subject: e.target.value }))}
                    placeholder="Proposal follow-up"
                    className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm focus:border-neutral-900 focus:outline-none"
                  />
                </div>
              ) : null}

              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700">Message</label>
                <textarea
                  rows={7}
                  value={composeForm.body}
                  onChange={(e) => setComposeForm((f) => ({ ...f, body: e.target.value }))}
                  placeholder="Write your message..."
                  className="min-h-[160px] w-full resize-y rounded-xl border border-neutral-200 p-3 text-sm leading-relaxed focus:border-neutral-900 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setShowNewModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={startMutation.isPending}>
                  {startMutation.isPending ? 'Sending...' : 'Send Message'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
