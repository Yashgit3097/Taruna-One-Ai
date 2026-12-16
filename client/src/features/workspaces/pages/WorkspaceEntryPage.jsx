import React from 'react';
import { Navigate } from 'react-router-dom';
import { Spinner } from '../../../components/feedback/Spinner.jsx';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { useMyWorkspaces } from '../hooks/useWorkspaces.js';

export function WorkspaceEntryPage() {
  const { data: workspaces, isLoading, error } = useMyWorkspaces();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Spinner label="Checking your workspaces..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <div className="w-full max-w-md">
          <Alert variant="error" title="Could not load workspaces">
            {error.message}
          </Alert>
        </div>
      </div>
    );
  }

  if (!workspaces || workspaces.length === 0) {
    return <Navigate to="/onboarding" replace />;
  }

  if (workspaces.length === 1) {
    return <Navigate to={`/w/${workspaces[0].id}`} replace />;
  }

  return <Navigate to="/workspaces" replace />;
}
