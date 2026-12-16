import React from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import { Building2, Settings, Users } from 'lucide-react';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Card } from '../../../components/ui/Card.jsx';

export function WorkspaceOverviewPage() {
  const { workspaceId } = useParams();
  const { workspace } = useOutletContext();
  const permissions = workspace.membership?.permissions || [];
  const canUpdateSettings = permissions.includes('workspace.update');

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              {workspace.name}
            </h1>
            <Badge tone="brand">{workspace.membership?.role}</Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            {workspace.businessType || 'Business Workspace'} · {workspace.timezone} ·{' '}
            {workspace.currency}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card className="p-5">
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-slate-100 p-2.5 text-slate-700">
              <Users className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <h2 className="text-base font-semibold text-slate-900">Team Members</h2>
              <p className="mt-1 text-sm text-slate-600">
                View active workspace members, roles, and pending email invitations.
              </p>
              <div className="mt-4">
                <Link to={`/w/${workspaceId}/members`}>
                  <Button variant="secondary" size="sm">
                    Manage team
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-slate-100 p-2.5 text-slate-700">
              {canUpdateSettings ? (
                <Settings className="h-5 w-5" />
              ) : (
                <Building2 className="h-5 w-5" />
              )}
            </div>
            <div className="flex-1">
              <h2 className="text-base font-semibold text-slate-900">Workspace Profile</h2>
              <p className="mt-1 text-sm text-slate-600">
                Slug: <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">{workspace.slug}</code>
              </p>
              {canUpdateSettings && (
                <div className="mt-4">
                  <Link to={`/w/${workspaceId}/settings`}>
                    <Button variant="secondary" size="sm">
                      Workspace settings
                    </Button>
                  </Link>
                </div>
              )}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
