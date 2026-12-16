import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, LogOut } from 'lucide-react';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Card } from '../../../components/ui/Card.jsx';
import { Input } from '../../../components/ui/Input.jsx';
import { Select } from '../../../components/ui/Select.jsx';
import { useCurrentUser, useLogoutMutation } from '../../auth/hooks/useAuth.js';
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

export function OnboardingPage() {
  const navigate = useNavigate();
  const { data: user } = useCurrentUser();
  const { data: existingWorkspaces } = useMyWorkspaces();
  const createMutation = useCreateWorkspaceMutation();
  const logoutMutation = useLogoutMutation();

  const [name, setName] = useState('');
  const [businessType, setBusinessType] = useState('');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [currency, setCurrency] = useState('INR');
  const [logoUrl, setLogoUrl] = useState('');
  const [nameError, setNameError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setNameError('Workspace name must be at least 2 characters');
      return;
    }
    setNameError('');

    try {
      const workspace = await createMutation.mutateAsync({
        name: name.trim(),
        businessType: businessType.trim() || undefined,
        timezone,
        currency,
        logoUrl: logoUrl.trim() || undefined,
      });
      navigate(`/w/${workspace.id}`, { replace: true });
    } catch {
      // handled by mutation.error
    }
  };

  const handleLogout = async () => {
    await logoutMutation.mutateAsync();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-lg">
        <div className="mb-8 flex items-center justify-between">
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

        <Card className="p-6 sm:p-8">
          <h1 className="text-xl font-semibold text-slate-900">Create your business workspace</h1>
          <p className="mt-1 text-sm text-slate-600">
            Signed in as <span className="font-medium text-slate-900">{user?.email}</span>. Set up
            your workspace to start inviting your team.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            {createMutation.error && (
              <Alert variant="error">{createMutation.error.message}</Alert>
            )}

            <Input
              name="name"
              label="Company / workspace name"
              placeholder="e.g. Taruna Manufacturing Pvt Ltd"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              error={nameError || createMutation.error?.details?.name}
            />

            <Input
              name="businessType"
              label="Business type (optional)"
              placeholder="e.g. Consulting, Retail, Agency"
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
              label="Logo URL (optional)"
              placeholder="https://example.com/logo.png"
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              error={createMutation.error?.details?.logoUrl}
            />

            <div className="pt-2">
              <Button type="submit" loading={createMutation.isPending} className="w-full">
                Create workspace
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
