import React from 'react';
import { useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { QuotationEditorForm } from '../components/QuotationEditorForm.jsx';
import { useCreateQuotation } from '../hooks/useQuotations.js';

export function CreateQuotationPage() {
  const { workspaceId } = useParams();
  const navigate = useNavigate();
  const { workspace } = useOutletContext();
  const permissions = workspace.membership?.permissions || [];
  const canCreate = permissions.includes('quotations.create');
  const canAssign = permissions.includes('quotations.assign');

  const createMutation = useCreateQuotation(workspaceId);

  if (!canCreate) {
    return (
      <Alert variant="error" title="Permission denied">
        You do not have permission to create quotations in this workspace.
      </Alert>
    );
  }

  const handleSubmit = async (payload) => {
    const result = await createMutation.mutateAsync(payload);
    navigate(`/w/${workspaceId}/quotations/${result.quotation.id}`, {
      replace: true,
      state: { createdNumber: result.quotation.quotationNumber },
    });
  };

  return (
    <QuotationEditorForm
      workspaceId={workspaceId}
      workspace={workspace}
      mode="create"
      canAssign={canAssign}
      onSubmit={handleSubmit}
      submitting={createMutation.isPending}
      serverError={createMutation.error}
      backTo={`/w/${workspaceId}/quotations`}
    />
  );
}
