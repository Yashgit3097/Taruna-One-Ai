import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate, useParams } from 'react-router-dom';
import {
  BarChart3,
  Building2,
  Calendar,
  CheckSquare,
  ChevronDown,
  Contact,
  FileText,
  Inbox,
  Kanban,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  Sparkles,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { Spinner } from '../feedback/Spinner.jsx';
import { Alert } from '../feedback/Alert.jsx';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { useCurrentUser, useLogoutMutation } from '../../features/auth/hooks/useAuth.js';
import { NotificationBell } from '../../features/notifications/components/NotificationBell.jsx';
import { useWorkspace } from '../../features/workspaces/hooks/useWorkspaces.js';

export function WorkspaceShell() {
  const { workspaceId } = useParams();
  const navigate = useNavigate();
  const { data: user } = useCurrentUser();
  const { data: workspace, isLoading, error } = useWorkspace(workspaceId);
  const logoutMutation = useLogoutMutation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  const handleLogout = async () => {
    await logoutMutation.mutateAsync();
    navigate('/login', { replace: true });
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Spinner label="Loading workspace..." />
      </div>
    );
  }

  if (error || !workspace) {
    const isForbidden = error?.status === 403;
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 text-center shadow-xs">
          <Alert variant="error" title={isForbidden ? 'Access denied' : 'Workspace not found'}>
            {error?.message || 'You do not have access to this workspace.'}
          </Alert>
          <div className="mt-5 flex justify-center gap-3">
            <Link to="/workspaces">
              <Button variant="secondary">My workspaces</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const permissions = workspace.membership?.permissions || [];
  const canUpdateSettings = permissions.includes('workspace.update');
  const canReadContacts = permissions.includes('contacts.read');
  const canReadLeads = permissions.includes('leads.read');
  const canReadTasks = permissions.includes('tasks.read');
  const canReadFollowUps = permissions.includes('follow_ups.read');
  const canReadAutomation = permissions.includes('automation.read');
  const canReadAnalytics = permissions.includes('analytics.read');
  const canReadCommunications = permissions.includes('communications.read');
  const canReadQuotations = permissions.includes('quotations.read');
  const canUseAI = permissions.includes('ai.use');

  const navItems = [
    { to: `/w/${workspaceId}`, label: 'Dashboard', icon: LayoutDashboard, end: true },
    ...(canUseAI
      ? [{ to: `/w/${workspaceId}/assistant`, label: 'AI Assistant', icon: Sparkles }]
      : []),
    ...(canReadContacts
      ? [{ to: `/w/${workspaceId}/contacts`, label: 'Contacts', icon: Contact }]
      : []),
    ...(canReadLeads
      ? [{ to: `/w/${workspaceId}/leads`, label: 'Leads', icon: Kanban }]
      : []),
    ...(canReadQuotations
      ? [{ to: `/w/${workspaceId}/quotations`, label: 'Quotations', icon: FileText }]
      : []),
    ...(canReadTasks
      ? [
          { to: `/w/${workspaceId}/tasks`, label: 'Tasks', icon: CheckSquare },
          { to: `/w/${workspaceId}/calendar`, label: 'Calendar', icon: Calendar },
        ]
      : []),
    ...(canReadFollowUps
      ? [{ to: `/w/${workspaceId}/follow-ups`, label: 'Follow-up Inbox', icon: Inbox }]
      : []),
    ...(canReadCommunications
      ? [{ to: `/w/${workspaceId}/communications`, label: 'Communications', icon: MessageSquare }]
      : []),
    ...(canReadAutomation
      ? [{ to: `/w/${workspaceId}/automation`, label: 'Automation', icon: Zap }]
      : []),
    ...(canReadAnalytics
      ? [{ to: `/w/${workspaceId}/analytics`, label: 'Analytics', icon: BarChart3 }]
      : []),
    { to: `/w/${workspaceId}/members`, label: 'Team Members', icon: Users },
    ...(canUpdateSettings
      ? [{ to: `/w/${workspaceId}/settings`, label: 'Settings', icon: Settings }]
      : []),
  ];

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:flex lg:flex-col">
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white">
            <Building2 className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-900">{workspace.name}</p>
            <p className="truncate text-xs text-slate-500">TARUNA ONE AI</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="Workspace navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-3">
          <Link
            to="/workspaces"
            className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <span>Switch workspace</span>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          </Link>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle navigation menu"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-slate-900 lg:hidden">
                {workspace.name}
              </span>
              <Badge tone="brand">{workspace.membership?.role}</Badge>
            </div>
          </div>

          {/* Notifications & Account Menu */}
          <div className="flex items-center gap-2.5">
            {permissions.includes('notifications.read') && (
              <NotificationBell workspaceId={workspaceId} />
            )}
            <div className="relative">
            <button
              type="button"
              onClick={() => setAccountMenuOpen(!accountMenuOpen)}
              className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm hover:bg-slate-50"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-xs font-medium text-white">
                {user?.name?.charAt(0)?.toUpperCase() || 'U'}
              </span>
              <span className="hidden max-w-[140px] truncate font-medium text-slate-700 sm:inline">
                {user?.name}
              </span>
              <ChevronDown className="h-4 w-4 text-slate-400" />
            </button>

            {accountMenuOpen && (
              <div className="absolute right-0 z-30 mt-2 w-60 rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
                <div className="border-b border-slate-100 px-3 py-2">
                  <p className="truncate text-sm font-medium text-slate-900">{user?.name}</p>
                  <p className="truncate text-xs text-slate-500">{user?.email}</p>
                </div>
                <div className="mt-1 space-y-1">
                  <Link
                    to="/workspaces"
                    onClick={() => setAccountMenuOpen(false)}
                    className="block rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100"
                  >
                    All workspaces
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    disabled={logoutMutation.isPending}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign out
                  </button>
                </div>
              </div>
            )}
          </div>
          </div>
        </header>

        {/* Mobile Nav */}
        {mobileMenuOpen && (
          <nav className="border-b border-slate-200 bg-white p-3 lg:hidden">
            <div className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium ${
                        isActive ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </NavLink>
                );
              })}
              <Link
                to="/workspaces"
                onClick={() => setMobileMenuOpen(false)}
                className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
              >
                Switch workspace
              </Link>
            </div>
          </nav>
        )}

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet context={{ workspace }} />
        </main>
      </div>
    </div>
  );
}
