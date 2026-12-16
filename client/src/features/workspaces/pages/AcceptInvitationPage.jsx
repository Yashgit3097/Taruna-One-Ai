import React from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { Spinner } from '../../../components/feedback/Spinner.jsx';
import { AuthLayout } from '../../../components/layout/AuthLayout.jsx';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { useCurrentUser, useLogoutMutation } from '../../auth/hooks/useAuth.js';
import { useAcceptInvitationMutation, useInvitationPreview } from '../hooks/useWorkspaces.js';

export function AcceptInvitationPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') || '';

  const { data: user, isLoading: userLoading } = useCurrentUser();
  const { data: preview, isLoading: previewLoading, error: previewError } = useInvitationPreview(token);
  const acceptMutation = useAcceptInvitationMutation();
  const logoutMutation = useLogoutMutation();

  const currentPath = `/invitations/accept?token=${encodeURIComponent(token)}`;

  const handleAccept = async () => {
    try {
      const workspace = await acceptMutation.mutateAsync(token);
      navigate(`/w/${workspace.id}`, { replace: true });
    } catch {
      // handled by mutation.error
    }
  };

  const handleSwitchAccount = async () => {
    await logoutMutation.mutateAsync();
    navigate(`/login?redirect=${encodeURIComponent(currentPath)}`, { replace: true });
  };

  if (!token) {
    return (
      <AuthLayout title="Invalid invitation">
        <Alert variant="error">No invitation token was provided in the link.</Alert>
      </AuthLayout>
    );
  }

  if (previewLoading || userLoading) {
    return (
      <AuthLayout title="Workspace invitation">
        <Spinner label="Checking invitation details..." />
      </AuthLayout>
    );
  }

  if (previewError || !preview) {
    return (
      <AuthLayout
        title="Invitation unavailable"
        footer={
          <Link to="/login" className="font-medium text-slate-900 hover:underline">
            Go to sign in
          </Link>
        }
      >
        <Alert variant="error">
          {previewError?.message || 'This invitation link is invalid or no longer available.'}
        </Alert>
      </AuthLayout>
    );
  }

  const isPending = preview.status === 'PENDING';
  const emailMatches =
    user && user.email.toLowerCase() === preview.email.toLowerCase();

  return (
    <AuthLayout
      title={`Join ${preview.workspace.name}`}
      subtitle="You have been invited to collaborate on TARUNA ONE AI"
    >
      <div className="space-y-5">
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-slate-600">Workspace</span>
            <span className="font-semibold text-slate-900">{preview.workspace.name}</span>
          </div>
          <div className="mt-2 flex items-center justify-between">
            <span className="text-slate-600">Invited email</span>
            <span className="font-medium text-slate-900">{preview.email}</span>
          </div>
          <div className="mt-2 flex items-center justify-between">
            <span className="text-slate-600">Assigned role</span>
            <Badge tone="brand">{preview.role}</Badge>
          </div>
          <div className="mt-2 flex items-center justify-between">
            <span className="text-slate-600">Status</span>
            <Badge tone={isPending ? 'warning' : 'danger'}>{preview.status}</Badge>
          </div>
        </div>

        {!isPending ? (
          <Alert variant="error">
            {preview.status === 'ACCEPTED'
              ? 'This invitation has already been accepted.'
              : preview.status === 'REVOKED'
                ? 'This invitation has been revoked by a workspace administrator.'
                : 'This invitation has expired. Please ask your administrator for a new invite.'}
          </Alert>
        ) : !user ? (
          <div className="space-y-3">
            <Alert variant="info">
              Sign in or create an account using <strong>{preview.email}</strong> to accept this
              invitation.
            </Alert>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Link
                to={`/register?email=${encodeURIComponent(preview.email)}&redirect=${encodeURIComponent(currentPath)}`}
              >
                <Button className="w-full">Create account</Button>
              </Link>
              <Link to={`/login?redirect=${encodeURIComponent(currentPath)}`}>
                <Button variant="secondary" className="w-full">
                  Sign in
                </Button>
              </Link>
            </div>
          </div>
        ) : !emailMatches ? (
          <div className="space-y-3">
            <Alert variant="error" title="Email mismatch">
              You are currently signed in as <strong>{user.email}</strong>, but this invitation
              was sent to <strong>{preview.email}</strong>.
            </Alert>
            <Button
              variant="secondary"
              className="w-full"
              loading={logoutMutation.isPending}
              onClick={handleSwitchAccount}
            >
              Sign out and switch account
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {acceptMutation.error && (
              <Alert variant="error">{acceptMutation.error.message}</Alert>
            )}
            <Button
              className="w-full"
              loading={acceptMutation.isPending}
              onClick={handleAccept}
            >
              Accept invitation &amp; enter workspace
            </Button>
          </div>
        )}
      </div>
    </AuthLayout>
  );
}
