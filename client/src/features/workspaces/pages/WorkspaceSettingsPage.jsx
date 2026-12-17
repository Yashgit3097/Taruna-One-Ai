import React, { useState } from 'react';
import { useOutletContext, useParams } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Card } from '../../../components/ui/Card.jsx';
import { Input } from '../../../components/ui/Input.jsx';
import { Select } from '../../../components/ui/Select.jsx';
import { CrmSetupReviewEditor } from '../../crmConfig/components/CrmSetupReviewEditor.jsx';
import {
  useApproveCrmSetup,
  useGenerateCrmSetup,
  useWorkspaceCrmConfig,
} from '../../crmConfig/hooks/useCrmConfig.js';
import { useUpdateWorkspaceMutation } from '../hooks/useWorkspaces.js';

const TIMEZONES = [
  'Asia/Kolkata',
  'UTC',
  'Asia/Dubai',
  'Asia/Singapore',
  'Europe/London',
  'America/New_York',
];

const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD'];

export function WorkspaceSettingsPage() {
  const { workspaceId } = useParams();
  const { workspace } = useOutletContext();
  const permissions = workspace.membership?.permissions || [];
  const canUpdate = permissions.includes('workspace.update');

  const updateMutation = useUpdateWorkspaceMutation(workspaceId);
  const { data: crmConfig } = useWorkspaceCrmConfig(workspaceId);
  const generateSetupMutation = useGenerateCrmSetup(workspaceId);
  const approveSetupMutation = useApproveCrmSetup(workspaceId);

  const [draftProposal, setDraftProposal] = useState(null);
  const [crmSavedMsg, setCrmSavedMsg] = useState('');

  const activeProposal =
    draftProposal ||
    (crmConfig
      ? {
          industryKey: crmConfig.profile?.industryKey || 'OTHER',
          businessType: crmConfig.profile?.businessType || '',
          businessDescription: crmConfig.profile?.businessDescription || '',
          productsOrServices: crmConfig.profile?.productsOrServices || '',
          terminology: crmConfig.terminology || {},
          aiContext: crmConfig.profile?.aiContext || '',
          contactFields: crmConfig.contactFields || [],
          leadFields: crmConfig.leadFields || [],
          quotationFields: crmConfig.quotationFields || [],
          leadStages: crmConfig.leadStages || [],
          activityTypes: crmConfig.activityTypes || [],
        }
      : null);

  const handleRegenerateAi = async () => {
    setCrmSavedMsg('');
    try {
      const res = await generateSetupMutation.mutateAsync({
        businessName: workspace.name,
        industryKey: activeProposal?.industryKey || 'OTHER',
        businessType: activeProposal?.businessType || workspace.businessType || '',
        businessDescription: activeProposal?.businessDescription || '',
        productsOrServices: activeProposal?.productsOrServices || '',
      });
      setDraftProposal(res.proposal);
    } catch {
      // handled by mutation.error
    }
  };

  const handleApproveCrm = async () => {
    if (!activeProposal) return;
    setCrmSavedMsg('');
    try {
      await approveSetupMutation.mutateAsync(activeProposal);
      setDraftProposal(null);
      setCrmSavedMsg('CRM configuration approved and saved.');
    } catch {
      // handled by mutation.error
    }
  };

  const [name, setName] = useState(workspace.name || '');
  const [businessType, setBusinessType] = useState(workspace.businessType || '');
  const [timezone, setTimezone] = useState(workspace.timezone || 'Asia/Kolkata');
  const [currency, setCurrency] = useState(workspace.currency || 'INR');
  const [logoUrl, setLogoUrl] = useState(workspace.logoUrl || '');
  const [nameError, setNameError] = useState('');

  if (!canUpdate) {
    return (
      <Alert variant="error" title="Access denied">
        Only workspace Owners and Admins can modify workspace settings.
      </Alert>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setNameError('Workspace name must be at least 2 characters');
      return;
    }
    setNameError('');

    try {
      await updateMutation.mutateAsync({
        name: name.trim(),
        businessType: businessType.trim(),
        timezone,
        currency,
        logoUrl: logoUrl.trim(),
      });
    } catch {
      // handled by mutation.error
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Workspace Settings
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Update basic profile and regional defaults for {workspace.name}.
        </p>
      </div>

      <Card className="max-w-2xl p-6">
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {updateMutation.error && (
            <Alert variant="error">{updateMutation.error.message}</Alert>
          )}
          {updateMutation.isSuccess && (
            <Alert variant="success">Workspace settings updated successfully.</Alert>
          )}

          <Input
            name="name"
            label="Workspace name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={nameError || updateMutation.error?.details?.name}
          />

          <Input
            name="businessType"
            label="Business type"
            placeholder="e.g. Consulting, Manufacturing, Retail"
            value={businessType}
            onChange={(e) => setBusinessType(e.target.value)}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              name="timezone"
              label="Timezone"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
            >
              {TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </Select>

            <Select
              name="currency"
              label="Currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
            >
              {CURRENCIES.map((cur) => (
                <option key={cur} value={cur}>
                  {cur}
                </option>
              ))}
            </Select>
          </div>

          <Input
            name="logoUrl"
            type="url"
            label="Logo URL"
            placeholder="https://example.com/logo.png"
            value={logoUrl}
            onChange={(e) => setLogoUrl(e.target.value)}
            error={updateMutation.error?.details?.logoUrl}
          />

          <div className="pt-2">
            <Button type="submit" loading={updateMutation.isPending}>
              Save changes
            </Button>
          </div>
        </form>
      </Card>

      {/* CRM Configuration & AI Setup */}
      {activeProposal && (
        <div className="space-y-4 border-t border-slate-200 pt-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">
                Industry-Aware CRM Configuration
              </h2>
              <p className="text-sm text-slate-600">
                Customize contact fields, lead fields, pipeline stages, follow-up types, and terminology.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Select
                value={activeProposal.industryKey}
                onChange={(e) =>
                  setDraftProposal({ ...activeProposal, industryKey: e.target.value })
                }
              >
                <option value="IT_SERVICES">IT Services</option>
                <option value="SOFTWARE_PRODUCTS">Software / SaaS</option>
                <option value="MANUFACTURING">Manufacturing</option>
                <option value="TRADING">Trading</option>
                <option value="DISTRIBUTION">Distribution</option>
                <option value="REAL_ESTATE">Real Estate</option>
                <option value="CONSULTANCY">Consultancy</option>
                <option value="EDUCATION">Education</option>
                <option value="HEALTHCARE">Healthcare</option>
                <option value="OTHER">Other / Custom</option>
              </Select>
              <Button
                type="button"
                variant="secondary"
                onClick={handleRegenerateAi}
                loading={generateSetupMutation.isPending}
              >
                <Sparkles className="h-4 w-4" />
                Regenerate Proposal
              </Button>
            </div>
          </div>

          {crmSavedMsg && <Alert variant="success">{crmSavedMsg}</Alert>}
          {(generateSetupMutation.error || approveSetupMutation.error) && (
            <Alert variant="error">
              {generateSetupMutation.error?.message || approveSetupMutation.error?.message}
            </Alert>
          )}

          <CrmSetupReviewEditor
            proposal={activeProposal}
            onChange={setDraftProposal}
            onApprove={handleApproveCrm}
            approving={approveSetupMutation.isPending}
            approveLabel="Approve & Save CRM Configuration"
          />
        </div>
      )}
    </div>
  );
}
