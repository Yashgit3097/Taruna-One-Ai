import React from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { Spinner } from '../../../components/feedback/Spinner.jsx';
import { useCurrentUser } from '../../auth/hooks/useAuth.js';
import { QuotationEditorForm } from '../components/QuotationEditorForm.jsx';
import { useQuotationDetails, useUpdateQuotation } from '../hooks/useQuotations.js';

export function EditQuotationPage() {
  const { workspaceId, quotationId } = useParams();
  const navigate = useNavigate();
  const { workspace } = useOutletContext();
  const { data: currentUser } = useCurrentUser();
  const permissions = workspace.membership?.permissions || [];
  const role = workspace.membership?.role;

  const canUpdate = permissions.includes('quotations.update');
  const canAssign = permissions.includes('quotations.assign');

  const { data, isLoading, error } = useQuotationDetails(workspaceId, quotationId);
  const updateMutation = useUpdateQuotation(workspaceId, quotationId);

  if (isLoading) return <Spinner label="Loading quotation..." />;

  if (error || !data?.quotation) {
    return (
      <div className="space-y-4">
        <Link
          to={`/w/${workspaceId}/quotations`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Quotations
        </Link>
        <Alert variant="error" title="Quotation not found">
          {error?.message || 'This quotation does not exist or you do not have access.'}
        </Alert>
      </div>
    );
  }

  const q = data.quotation;
  const isOwnerOrAssignee =
    role !== 'MEMBER' || q.createdBy === currentUser?.id || q.assignedTo === currentUser?.id;

  if (!canUpdate || !isOwnerOrAssignee) {
    return (
      <Alert variant="error" title="Permission denied">
        You do not have permission to edit this quotation.
      </Alert>
    );
  }

  if (q.status !== 'DRAFT') {
    return (
      <div className="space-y-4">
        <Link
          to={`/w/${workspaceId}/quotations/${quotationId}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Quotation
        </Link>
        <Alert variant="error" title="Quotation cannot be edited">
          Quotations with status <strong>{q.status}</strong> are locked and cannot be edited directly.
        </Alert>
      </div>
    );
  }

  const handleSubmit = async (payload) => {
    await updateMutation.mutateAsync(payload);
    navigate(`/w/${workspaceId}/quotations/${quotationId}`, {
      replace: true,
      state: { updated: true },
    });
  };

  return (
    <QuotationEditorForm
      workspaceId={workspaceId}
      workspace={workspace}
      mode="edit"
      initialData={data}
      canAssign={canAssign}
      onSubmit={handleSubmit}
      submitting={updateMutation.isPending}
      serverError={updateMutation.error}
      backTo={`/w/${workspaceId}/quotations/${quotationId}`}
    />
  );
}
