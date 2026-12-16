import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Building2, LogOut, Plus } from 'lucide-react';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { EmptyState } from '../../../components/feedback/EmptyState.jsx';
import { Spinner } from '../../../components/feedback/Spinner.jsx';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Card } from '../../../components/ui/Card.jsx';
import { useCurrentUser, useLogoutMutation } from '../../auth/hooks/useAuth.js';
import { useMyWorkspaces } from '../hooks/useWorkspaces.js';

export function WorkspaceSelectorPage() {
  const navigate = useNavigate();
  const { data: user } = useCurrentUser();
  const { data: workspaces, isLoading, error } = useMyWorkspaces();
  const logoutMutation = useLogoutMutation();

  const handleLogout = async () => {
    await logoutMutation.mutateAsync();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-2xl">
        <div className="mb-8 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">TARUNA ONE AI</p>
              <p className="text-xs text-slate-500">{user?.email}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link to="/onboarding">
              <Button size="sm">
                <Plus className="h-4 w-4" />
                New workspace
              </Button>
            </Link>
            <Button variant="ghost" size="sm" onClick={handleLogout}>
              <LogOut className="h-4 w-4" />
              Sign out
            </Button>
          </div>
        </div>

        <h1 className="text-xl font-semibold text-slate-900">Select a workspace</h1>
        <p className="mt-1 text-sm text-slate-600">
          Choose which business workspace you want to open.
        </p>

        <div className="mt-6">
          {isLoading ? (
            <Spinner label="Loading your workspaces..." />
          ) : error ? (
            <Alert variant="error">{error.message}</Alert>
          ) : !workspaces || workspaces.length === 0 ? (
            <EmptyState
              icon={Building2}
              title="No workspaces yet"
              description="Create your first business workspace to get started."
              action={
                <Link to="/onboarding">
                  <Button>Create workspace</Button>
                </Link>
              }
            />
          ) : (
            <div className="space-y-3">
              {workspaces.map((ws) => (
                <Card key={ws.id} className="p-4 transition-colors hover:border-slate-300">
                  <Link
                    to={`/w/${ws.id}`}
                    className="flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2.5">
                        <h2 className="truncate text-base font-semibold text-slate-900">
                          {ws.name}
                        </h2>
                        <Badge tone="brand">{ws.membership?.role}</Badge>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {ws.businessType || 'Business Workspace'} · {ws.timezone} · {ws.currency}
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                  </Link>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
