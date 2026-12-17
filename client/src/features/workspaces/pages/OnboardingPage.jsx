import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, LogOut, Sparkles } from 'lucide-react';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Card } from '../../../components/ui/Card.jsx';
import { Input } from '../../../components/ui/Input.jsx';
import { Select } from '../../../components/ui/Select.jsx';
import { useCurrentUser, useLogoutMutation } from '../../auth/hooks/useAuth.js';
import { CrmSetupReviewEditor } from '../../crmConfig/components/CrmSetupReviewEditor.jsx';
import { crmConfigService } from '../../crmConfig/services/crmConfigService.js';
import { useCreateWorkspaceMutation, useMyWorkspaces } from '../hooks/useWorkspaces.js';

const TIMEZONES = [
  'Asia/Kolkata',
  'UTC',
  'Asia/Dubai',
  'Asia/Singapore',
  'Europe/London',
  'America/New_York',
];

const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD'];

const INDUSTRIES = [
  { key: 'IT_SERVICES', title: 'IT Services & Software', desc: 'Projects, AMC, tech stacks & retainers' },
  { key: 'SOFTWARE_PRODUCTS', title: 'Software Products / SaaS', desc: 'Subscriptions, demos & renewals' },
  { key: 'MANUFACTURING', title: 'Manufacturing', desc: 'Specs, monthly units & RFQs' },
  { key: 'TRADING', title: 'Trading & Distribution', desc: 'Buyers, SKUs & repeat orders' },
  { key: 'REAL_ESTATE', title: 'Real Estate', desc: 'Locations, budgets & site visits' },
  { key: 'CONSULTANCY', title: 'Consultancy & Advisory', desc: 'Domains, retainers & scopes' },
  { key: 'EDUCATION', title: 'Education & Training', desc: 'Courses, batches & enrollments' },
  { key: 'HEALTHCARE', title: 'Healthcare', desc: 'Clinics, services & appointments' },
  { key: 'OTHER', title: 'Other / Custom Business', desc: 'Tailor fields to your workflow' },
];

export function OnboardingPage() {
  const navigate = useNavigate();
  const { data: user } = useCurrentUser();
  const { data: existingWorkspaces } = useMyWorkspaces();
  const createMutation = useCreateWorkspaceMutation();
  const logoutMutation = useLogoutMutation();

  const [step, setStep] = useState('basics'); // basics | review
  const [createdWorkspace, setCreatedWorkspace] = useState(null);
  const [name, setName] = useState('');
  const [industryKey, setIndustryKey] = useState('IT_SERVICES');
  const [businessType, setBusinessType] = useState('');
  const [businessDescription, setBusinessDescription] = useState('');
  const [productsOrServices, setProductsOrServices] = useState('');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [currency, setCurrency] = useState('INR');
  const [nameError, setNameError] = useState('');

  const [generating, setGenerating] = useState(false);
  const [approving, setApproving] = useState(false);
  const [setupError, setSetupError] = useState('');
  const [proposal, setProposal] = useState(null);
  const [proposalSource, setProposalSource] = useState('');

  const handleGenerateAndContinue = async (e) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setNameError('Workspace name must be at least 2 characters');
      return;
    }
    setNameError('');
    setSetupError('');

    try {
      const ws =
        createdWorkspace ||
        (await createMutation.mutateAsync({
          name: name.trim(),
          businessType: businessType.trim() || industryKey.replace(/_/g, ' '),
          timezone,
          currency,
        }));
      setCreatedWorkspace(ws);

      setGenerating(true);
      const res = await crmConfigService.generateSetup(ws.id, {
        businessName: ws.name,
        industryKey,
        businessType: businessType.trim(),
        businessDescription: businessDescription.trim(),
        productsOrServices: productsOrServices.trim(),
      });
      setProposal(res.proposal);
      setProposalSource(res.source);
      setStep('review');
    } catch (err) {
      setSetupError(err?.message || 'Failed to prepare CRM configuration.');
    } finally {
      setGenerating(false);
    }
  };

  const handleApprove = async () => {
    if (!createdWorkspace || !proposal) return;
    setApproving(true);
    setSetupError('');
    try {
      await crmConfigService.approveSetup(createdWorkspace.id, proposal);
      navigate(`/w/${createdWorkspace.id}`, { replace: true });
    } catch (err) {
      setSetupError(err?.message || 'Unable to save CRM configuration.');
    } finally {
      setApproving(false);
    }
  };

  const handleLogout = async () => {
    await logoutMutation.mutateAsync();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white">
              <Building2 className="h-5 w-5" />
            </div>
            <span className="text-base font-semibold text-slate-900">TARUNA ONE AI</span>
          </div>
          <div className="flex items-center gap-3">
            {existingWorkspaces?.length > 0 && (
              <Link to="/workspaces" className="text-sm font-medium text-slate-600 hover:text-slate-900">
                My workspaces
              </Link>
            )}
            <Button variant="ghost" size="sm" onClick={handleLogout}>
              <LogOut className="h-4 w-4" />
              Sign out
            </Button>
          </div>
        </div>

        {(createMutation.error || setupError) && (
          <Alert variant="error">{createMutation.error?.message || setupError}</Alert>
        )}

        {step === 'basics' ? (
          <Card className="p-6 space-y-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Step 1 of 2 · Business Discovery
              </p>
              <h1 className="mt-1 text-2xl font-semibold text-slate-900">
                Set up your AI-powered CRM{user?.name ? `, ${user.name.split(' ')[0]}` : ''}
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Tell us about your industry and workflow. We will generate tailored customer fields,
                lead stages, and follow-up types for you to review.
              </p>
            </div>

            <form onSubmit={handleGenerateAndContinue} className="space-y-6" noValidate>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Input
                  name="name"
                  label="Business / Workspace Name"
                  required
                  placeholder="e.g. Acme Engineering"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  error={nameError}
                />
                <Select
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

              <div className="space-y-2">
                <label className="block text-sm font-medium text-slate-700">Select Industry</label>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {INDUSTRIES.map((ind) => {
                    const selected = industryKey === ind.key;
                    return (
                      <button
                        key={ind.key}
                        type="button"
                        onClick={() => setIndustryKey(ind.key)}
                        className={`rounded-xl border p-3 text-left transition-colors ${
                          selected
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white text-slate-900 hover:bg-slate-50'
                        }`}
                      >
                        <p className="text-sm font-semibold">{ind.title}</p>
                        <p className={`mt-0.5 text-xs ${selected ? 'text-slate-300' : 'text-slate-500'}`}>
                          {ind.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Business Type (Optional)"
                  placeholder="e.g. B2B SaaS, CNC Job Shop"
                  value={businessType}
                  onChange={(e) => setBusinessType(e.target.value)}
                />
                <Input
                  label="Products or Services (Optional)"
                  placeholder="e.g. Custom CRM, Industrial Valves"
                  value={productsOrServices}
                  onChange={(e) => setProductsOrServices(e.target.value)}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Briefly describe how you handle customers &amp; leads (Optional)
                </label>
                <textarea
                  rows={2}
                  value={businessDescription}
                  onChange={(e) => setBusinessDescription(e.target.value)}
                  placeholder="e.g. We receive website enquiries, schedule technical demos, send proposals, and track annual renewals..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>

              <div className="flex justify-end gap-3">
                <Button type="submit" loading={createMutation.isPending || generating}>
                  <Sparkles className="h-4 w-4" />
                  {generating ? 'AI is designing your CRM...' : 'Generate CRM Setup'}
                </Button>
              </div>
            </form>
          </Card>
        ) : (
          <div className="space-y-6">
            <Card className="p-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Step 2 of 2 · Review &amp; Approve Configuration
                </p>
                <h1 className="mt-1 text-xl font-semibold text-slate-900">
                  Review CRM Setup for {createdWorkspace?.name}
                </h1>
                <p className="mt-1 text-xs text-slate-600">
                  {proposalSource === 'gemini'
                    ? 'Tailored by Gemini AI from your business description. Customize anything before approving.'
                    : 'Prepared from your selected industry starter profile. Customize anything before approving.'}
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => navigate(`/w/${createdWorkspace.id}`, { replace: true })}
              >
                Skip to Workspace
              </Button>
            </Card>

            {proposal && (
              <CrmSetupReviewEditor
                proposal={proposal}
                onChange={setProposal}
                onApprove={handleApprove}
                approving={approving}
                approveLabel="Approve & Create My CRM"
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
