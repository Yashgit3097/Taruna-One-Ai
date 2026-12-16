import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { AuthLayout } from '../../../components/layout/AuthLayout.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Input } from '../../../components/ui/Input.jsx';
import { useForgotPasswordMutation } from '../hooks/useAuth.js';

export function ForgotPasswordPage() {
  const forgotMutation = useForgotPasswordMutation();
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !email.includes('@')) {
      setEmailError('Please enter a valid email address');
      return;
    }
    setEmailError('');
    try {
      await forgotMutation.mutateAsync({ email: email.trim() });
    } catch {
      // handled by mutation.error
    }
  };

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Enter your account email and we'll send you a reset link"
      footer={
        <Link to="/login" className="font-medium text-slate-900 hover:underline">
          Back to sign in
        </Link>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {forgotMutation.error && (
          <Alert variant="error">{forgotMutation.error.message}</Alert>
        )}
        {forgotMutation.isSuccess && (
          <Alert variant="success">
            {forgotMutation.data?.message ||
              'If an account exists with that email, a password reset link has been sent.'}
          </Alert>
        )}

        <Input
          name="email"
          type="email"
          label="Work email"
          placeholder="you@company.com"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={emailError}
        />

        <Button
          type="submit"
          loading={forgotMutation.isPending}
          className="w-full"
        >
          Send reset link
        </Button>
      </form>
    </AuthLayout>
  );
}
