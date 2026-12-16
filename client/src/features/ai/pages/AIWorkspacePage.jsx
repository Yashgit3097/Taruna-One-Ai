import React, { useRef, useState } from 'react';
import { useOutletContext, useParams } from 'react-router-dom';
import {
  Check,
  Copy,
  Edit2,
  Menu,
  MessageSquare,
  Plus,
  Search,
  Send,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { Spinner } from '../../../components/feedback/Spinner.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog.jsx';
import { formatDateTime } from '../../../utils/formatters.js';
import { useCurrentUser } from '../../auth/hooks/useAuth.js';
import { AIActionCard } from '../components/AIActionCard.jsx';
import {
  useAIConversationDetail,
  useAIConversations,
  useCreateAIConversationMutation,
  useDeleteAIConversationMutation,
  useRenameAIConversationMutation,
} from '../hooks/useAI.js';
import { aiService } from '../services/aiService.js';
import { SafeMarkdown } from '../utils/safeMarkdown.jsx';

const SUGGESTED_PROMPTS = [
  'Create a quotation for ABC Manufacturing.',
  'Summarize my business activity this week.',
  'Show my overdue tasks.',
  'Which leads need attention?',
  'Find my highest-value active leads.',
];

export function AIWorkspacePage() {
  const { workspaceId } = useParams();
  const { workspace } = useOutletContext();
  const { data: user } = useCurrentUser();
  const userId = user?.id;

  const [activeConvId, setActiveConvId] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchConv, setSearchConv] = useState('');
  const [renamingId, setRenamingId] = useState(null);
  const [renameText, setRenameText] = useState('');
  const [deletingConv, setDeletingConv] = useState(null);

  const [input, setInput] = useState('');
  const [streamingText, setStreamingText] = useState('');
  const [optimisticUserMsg, setOptimisticUserMsg] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamError, setStreamError] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const abortRef = useRef(null);
  const composerRef = useRef(null);

  const { data: conversations = [], isLoading: convsLoading } = useAIConversations(
    workspaceId,
    userId
  );
  const {
    data: detail,
    isLoading: detailLoading,
    refetch: refetchDetail,
  } = useAIConversationDetail(workspaceId, userId, activeConvId);

  const createMutation = useCreateAIConversationMutation(workspaceId, userId);
  const renameMutation = useRenameAIConversationMutation(workspaceId, userId);
  const deleteMutation = useDeleteAIConversationMutation(workspaceId, userId);

  const filteredConversations = conversations.filter((c) =>
    c.title.toLowerCase().includes(searchConv.trim().toLowerCase())
  );

  const messages = detail?.messages || [];
  const pendingActions = detail?.pendingActions || [];
  const actionMap = new Map(pendingActions.map((a) => [a.id, a]));

  const handleNewConversation = () => {
    setActiveConvId(null);
    setStreamError('');
    setSidebarOpen(false);
  };

  const handleSend = async (promptText) => {
    const text = (promptText ?? input).trim();
    if (!text || isStreaming) return;

    setStreamError('');
    if (!promptText) setInput('');
    setOptimisticUserMsg(text);
    setStreamingText('');
    setIsStreaming(true);

    let convId = activeConvId;
    try {
      if (!convId) {
        const created = await createMutation.mutateAsync();
        convId = created.id;
        setActiveConvId(convId);
      }

      const controller = new AbortController();
      abortRef.current = controller;

      await aiService.streamMessage(workspaceId, convId, text, {
        signal: controller.signal,
        onToken: (chunk) => setStreamingText((prev) => prev + chunk),
        onDone: async () => {
          setIsStreaming(false);
          setStreamingText('');
          setOptimisticUserMsg('');
          await refetchDetail();
        },
        onError: (err) => {
          setIsStreaming(false);
          setStreamError(err.message);
        },
      });
    } catch (err) {
      if (err.name !== 'AbortError') {
        setStreamError(err.message || 'Failed to send message');
      }
      setIsStreaming(false);
      setStreamingText('');
      setOptimisticUserMsg('');
    }
  };

  const handleStop = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
  };

  const handleCopy = (id, text) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleRenameSubmit = async (e, convId) => {
    e.preventDefault();
    if (!renameText.trim()) return;
    await renameMutation.mutateAsync({ conversationId: convId, title: renameText.trim() });
    setRenamingId(null);
  };

  const handleDeleteConv = async () => {
    if (!deletingConv) return;
    await deleteMutation.mutateAsync(deletingConv.id);
    if (activeConvId === deletingConv.id) {
      setActiveConvId(null);
    }
    setDeletingConv(null);
  };

  return (
    <div className="flex h-[calc(100vh-8rem)] min-h-[540px] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      {/* Left Conversation Sidebar */}
      <aside
        className={`${
          sidebarOpen ? 'fixed inset-y-0 left-0 z-40 flex' : 'hidden'
        } w-72 shrink-0 flex-col border-r border-slate-200 bg-slate-50 lg:static lg:flex`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 p-3">
          <Button size="sm" className="w-full" onClick={handleNewConversation}>
            <Plus className="h-4 w-4" />
            New conversation
          </Button>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="ml-2 rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 lg:hidden"
            aria-label="Close conversations"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="search"
              placeholder="Search conversations..."
              value={searchConv}
              onChange={(e) => setSearchConv(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pr-2.5 pl-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-2 pb-3 space-y-1">
          {convsLoading ? (
            <p className="p-3 text-xs text-slate-500">Loading history...</p>
          ) : filteredConversations.length === 0 ? (
            <p className="p-3 text-xs text-slate-400">No conversations yet.</p>
          ) : (
            filteredConversations.map((conv) => (
              <div
                key={conv.id}
                className={`group flex items-center justify-between rounded-lg px-2.5 py-2 text-xs transition-colors ${
                  activeConvId === conv.id
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-slate-200/70'
                }`}
              >
                {renamingId === conv.id ? (
                  <form
                    onSubmit={(e) => handleRenameSubmit(e, conv.id)}
                    className="flex flex-1 items-center gap-1"
                  >
                    <input
                      autoFocus
                      value={renameText}
                      onChange={(e) => setRenameText(e.target.value)}
                      className="w-full rounded bg-white px-1.5 py-0.5 text-xs text-slate-900"
                    />
                    <button type="submit" className="p-0.5">
                      <Check className="h-3.5 w-3.5" />
                    </button>
                  </form>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveConvId(conv.id);
                        setSidebarOpen(false);
                      }}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <MessageSquare className="h-3.5 w-3.5 shrink-0 opacity-70" />
                      <span className="truncate font-medium">{conv.title}</span>
                    </button>
                    <div className="hidden items-center gap-1 group-hover:flex">
                      <button
                        type="button"
                        aria-label="Rename conversation"
                        onClick={() => {
                          setRenamingId(conv.id);
                          setRenameText(conv.title);
                        }}
                        className="rounded p-1 hover:bg-slate-700/20"
                      >
                        <Edit2 className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        aria-label="Delete conversation"
                        onClick={() => setDeletingConv(conv)}
                        className="rounded p-1 hover:bg-red-500/20"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))
          )}
        </div>
      </aside>

      {/* Main Chat Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Chat Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open conversations"
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <Sparkles className="h-4 w-4 text-slate-900" />
            <h1 className="truncate text-sm font-semibold text-slate-900">
              {detail?.conversation?.title || `AI Business Copilot — ${workspace.name}`}
            </h1>
          </div>
        </div>

        {/* Messages / Welcome */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {!activeConvId && !optimisticUserMsg ? (
            <div className="mx-auto flex h-full max-w-2xl flex-col items-center justify-center text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900 text-white">
                <Sparkles className="h-6 w-6" />
              </div>
              <h2 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900">
                Your business, understood.
              </h2>
              <p className="mt-2 max-w-md text-sm text-slate-600">
                Ask TARUNA ONE AI about your customers, leads, tasks, and daily operations.
              </p>

              <div className="mt-6 grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2">
                {SUGGESTED_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => handleSend(prompt)}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-left text-xs font-medium text-slate-700 transition-colors hover:border-slate-900 hover:bg-slate-50"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : detailLoading && messages.length === 0 ? (
            <Spinner label="Loading conversation..." />
          ) : (
            <div className="mx-auto max-w-3xl space-y-5">
              {messages.map((msg) => {
                const isUser = msg.role === 'USER';
                const actionIds = msg.metadata?.pendingActionIds || [];
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[90%] rounded-2xl px-4 py-3 sm:max-w-[82%] ${
                        isUser
                          ? 'bg-slate-900 text-white'
                          : 'border border-slate-200 bg-white text-slate-900'
                      }`}
                    >
                      {isUser ? (
                        <p className="whitespace-pre-wrap text-sm">{msg.content}</p>
                      ) : (
                        <SafeMarkdown content={msg.content} />
                      )}

                      {actionIds.map((aid) => {
                        const act = actionMap.get(aid);
                        if (!act) return null;
                        return (
                          <AIActionCard
                            key={aid}
                            workspaceId={workspaceId}
                            userId={userId}
                            conversationId={activeConvId}
                            action={act}
                            onEditDraft={() => {
                              setInput('Update the quotation draft: ');
                              composerRef.current?.focus();
                            }}
                          />
                        );
                      })}
                    </div>

                    <div className="mt-1 flex items-center gap-2 px-1 text-[11px] text-slate-400">
                      <span>{formatDateTime(msg.createdAt)}</span>
                      {!isUser && (
                        <button
                          type="button"
                          onClick={() => handleCopy(msg.id, msg.content)}
                          className="inline-flex items-center gap-1 hover:text-slate-700"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="h-3 w-3" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" /> Copy
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {optimisticUserMsg && (
                <div className="flex flex-col items-end">
                  <div className="max-w-[82%] rounded-2xl bg-slate-900 px-4 py-3 text-sm text-white">
                    {optimisticUserMsg}
                  </div>
                </div>
              )}

              {isStreaming && (
                <div className="flex flex-col items-start">
                  <div className="max-w-[82%] rounded-2xl border border-slate-200 bg-white px-4 py-3">
                    {streamingText ? (
                      <SafeMarkdown content={streamingText} />
                    ) : (
                      <span className="text-xs text-slate-500">Thinking...</span>
                    )}
                  </div>
                </div>
              )}

              {streamError && <Alert variant="error">{streamError}</Alert>}
            </div>
          )}
        </div>

        {/* Composer */}
        <div className="border-t border-slate-200 bg-white p-3 sm:p-4">
          <div className="mx-auto flex max-w-3xl items-end gap-2">
            <textarea
              ref={composerRef}
              rows={2}
              placeholder="Ask about contacts, leads, tasks, or schedule a follow-up... (Enter to send, Shift+Enter for newline)"
              value={input}
              disabled={isStreaming}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              className="flex-1 resize-none rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-200 disabled:bg-slate-50"
            />
            {isStreaming ? (
              <Button variant="secondary" onClick={handleStop}>
                <Square className="h-4 w-4" />
                Stop
              </Button>
            ) : (
              <Button onClick={() => handleSend()} disabled={!input.trim()}>
                <Send className="h-4 w-4" />
                Send
              </Button>
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deletingConv)}
        onClose={() => setDeletingConv(null)}
        onConfirm={handleDeleteConv}
        loading={deleteMutation.isPending}
        title="Delete conversation"
        description={`Delete "${deletingConv?.title}"?`}
      />
    </div>
  );
}
