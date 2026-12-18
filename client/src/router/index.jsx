import React from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useSearchParams } from 'react-router-dom';
import { Spinner } from '../components/feedback/Spinner.jsx';
import { WorkspaceShell } from '../components/layout/WorkspaceShell.jsx';
import { useCurrentUser } from '../features/auth/hooks/useAuth.js';
import { ForgotPasswordPage } from '../features/auth/pages/ForgotPasswordPage.jsx';
import { LoginPage } from '../features/auth/pages/LoginPage.jsx';
import { RegisterPage } from '../features/auth/pages/RegisterPage.jsx';
import { ResetPasswordPage } from '../features/auth/pages/ResetPasswordPage.jsx';
import { AIWorkspacePage } from '../features/ai/pages/AIWorkspacePage.jsx';
import { AnalyticsPage } from '../features/analytics/pages/AnalyticsPage.jsx';
import { AutomationRulesPage } from '../features/automation/pages/AutomationRulesPage.jsx';
import { FollowUpInboxPage } from '../features/automation/pages/FollowUpInboxPage.jsx';
import { WorkflowBuilderPage } from '../features/automation/pages/WorkflowBuilderPage.jsx';
import { CommunicationsPage } from '../features/communications/pages/CommunicationsPage.jsx';
import { CommunicationSettingsPage } from '../features/communications/pages/CommunicationSettingsPage.jsx';
import { WorkspaceOverviewPage } from '../features/dashboard/pages/WorkspaceOverviewPage.jsx';
import { ContactDetailPage } from '../features/contacts/pages/ContactDetailPage.jsx';
import { ContactsPage } from '../features/contacts/pages/ContactsPage.jsx';
import { LeadDetailPage } from '../features/leads/pages/LeadDetailPage.jsx';
import { LeadsPage } from '../features/leads/pages/LeadsPage.jsx';
import { NotificationsPage } from '../features/notifications/pages/NotificationsPage.jsx';
import { CreateQuotationPage } from '../features/quotations/pages/CreateQuotationPage.jsx';
import { EditQuotationPage } from '../features/quotations/pages/EditQuotationPage.jsx';
import { QuotationDetailsPage } from '../features/quotations/pages/QuotationDetailsPage.jsx';
import { PublicQuotationPage } from '../features/quotations/pages/PublicQuotationPage.jsx';
import { QuotationTemplateBuilderPage } from '../features/quotations/pages/QuotationTemplateBuilderPage.jsx';
import { QuotationTemplatesPage } from '../features/quotations/pages/QuotationTemplatesPage.jsx';
import { QuotationsPage } from '../features/quotations/pages/QuotationsPage.jsx';
import { CalendarPage } from '../features/tasks/pages/CalendarPage.jsx';
import { TaskDetailPage } from '../features/tasks/pages/TaskDetailPage.jsx';
import { TasksPage } from '../features/tasks/pages/TasksPage.jsx';
import { AcceptInvitationPage } from '../features/workspaces/pages/AcceptInvitationPage.jsx';
import { NotFoundPage } from '../features/workspaces/pages/NotFoundPage.jsx';
import { OnboardingPage } from '../features/workspaces/pages/OnboardingPage.jsx';
import { TeamMembersPage } from '../features/workspaces/pages/TeamMembersPage.jsx';
import { WorkspaceEntryPage } from '../features/workspaces/pages/WorkspaceEntryPage.jsx';
import { WorkspaceSelectorPage } from '../features/workspaces/pages/WorkspaceSelectorPage.jsx';
import { WorkspaceSettingsPage } from '../features/workspaces/pages/WorkspaceSettingsPage.jsx';

function ProtectedRoute() {
  const { data: user, isLoading } = useCurrentUser();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Spinner label="Checking session..." />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}

function getSafeRedirect(redirectParam) {
  if (!redirectParam || !redirectParam.startsWith('/') || redirectParam.startsWith('//')) {
    return '/';
  }
  return redirectParam;
}

function PublicOnlyRoute() {
  const { data: user, isLoading } = useCurrentUser();
  const [searchParams] = useSearchParams();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Spinner label="Loading..." />
      </div>
    );
  }

  if (user) {
    const target = getSafeRedirect(searchParams.get('redirect'));
    return <Navigate to={target} replace />;
  }

  return <Outlet />;
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public invitation & customer quotation portal routes */}
        <Route path="/invitations/accept" element={<AcceptInvitationPage />} />
        <Route path="/public/quotations/:token" element={<PublicQuotationPage />} />

        {/* Public auth routes */}
        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
        </Route>

        {/* Protected routes */}
        <Route element={<ProtectedRoute />}>
          <Route path="/" element={<WorkspaceEntryPage />} />
          <Route path="/onboarding" element={<OnboardingPage />} />
          <Route path="/workspaces" element={<WorkspaceSelectorPage />} />

          <Route path="/w/:workspaceId" element={<WorkspaceShell />}>
            <Route index element={<WorkspaceOverviewPage />} />
            <Route path="assistant" element={<AIWorkspacePage />} />
            <Route path="contacts" element={<ContactsPage />} />
            <Route path="contacts/:contactId" element={<ContactDetailPage />} />
            <Route path="leads" element={<LeadsPage />} />
            <Route path="leads/:leadId" element={<LeadDetailPage />} />
            <Route path="quotations" element={<QuotationsPage />} />
            <Route path="quotations/new" element={<CreateQuotationPage />} />
            <Route path="quotations/templates" element={<QuotationTemplatesPage />} />
            <Route path="quotations/templates/:templateId/design" element={<QuotationTemplateBuilderPage />} />
            <Route path="quotations/:quotationId" element={<QuotationDetailsPage />} />
            <Route path="quotations/:quotationId/edit" element={<EditQuotationPage />} />
            <Route path="tasks" element={<TasksPage />} />
            <Route path="follow-ups" element={<FollowUpInboxPage />} />
            <Route path="communications" element={<CommunicationsPage />} />
            <Route path="communications/settings" element={<CommunicationSettingsPage />} />
            <Route path="automation" element={<AutomationRulesPage />} />
            <Route path="automation/:ruleId/builder" element={<WorkflowBuilderPage />} />
            <Route path="analytics" element={<AnalyticsPage />} />
            <Route path="tasks/:taskId" element={<TaskDetailPage />} />
            <Route path="calendar" element={<CalendarPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="members" element={<TeamMembersPage />} />
            <Route path="settings" element={<WorkspaceSettingsPage />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}
