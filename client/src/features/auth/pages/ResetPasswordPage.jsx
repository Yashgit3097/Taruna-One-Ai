import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { AuthLayout } from '../../../components/layout/AuthLayout.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Input } from '../../../components/ui/Input.jsx';
import { useResetPasswordMutation } from '../hooks/useAuth.js';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const resetMutation = useResetPasswordMutation();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldError, setFieldError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!token) {
      setFieldError('Reset token is missing from the URL.');
      return;
    }
    if (password.length < 8) {
      setFieldError('Password must be at least 8 characters');
      return;
    }
    if (password !== confirmPassword) {
      setFieldError('Passwords do not match');
      return;
    }
    setFieldError('');
    try {
      await resetMutation.mutateAsync({ token, password });
    } catch {
      // handled by mutation.error
    }
  };

  return (
    <AuthLayout
      title="Set a new password"
      subtitle="Choose a strong password for your account"
      footer={
        <Link to="/login" className="font-medium text-slate-900 hover:underline">
          Return to sign in
        </Link>
      }
    >
      {!token ? (
        <Alert variant="error" title="Invalid reset link">
          The password reset token is missing. Please request a new reset link.
        </Alert>
      ) : resetMutation.isSuccess ? (
        <div className="space-y-4">
          <Alert variant="success">
            {resetMutation.data?.message || 'Your password has been reset.'}
          </Alert>
          <Link to="/login" className="block">
            <Button className="w-full">Continue to sign in</Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {(resetMutation.error || fieldError) && (
            <Alert variant="error">{fieldError || resetMutation.error?.message}</Alert>
          )}

          <Input
            name="password"
            type="password"
            label="New password"
            placeholder="At least 8 characters"
            autoComplete="new-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          <Input
            name="confirmPassword"
            type="password"
            label="Confirm new password"
            placeholder="Re-enter your new password"
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />

          <Button
            type="submit"
            loading={resetMutation.isPending}
            className="w-full"
          >
            Reset password
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
