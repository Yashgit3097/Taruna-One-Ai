import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { AuthLayout } from '../../../components/layout/AuthLayout.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Input } from '../../../components/ui/Input.jsx';
import { useRegisterMutation } from '../hooks/useAuth.js';

export function RegisterPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = searchParams.get('redirect');
  const prefilledEmail = searchParams.get('email') || '';
  const registerMutation = useRegisterMutation();

  const [name, setName] = useState('');
  const [email, setEmail] = useState(prefilledEmail);
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errors = {};
    if (name.trim().length < 2) errors.name = 'Name must be at least 2 characters';
    if (!email.trim() || !email.includes('@')) errors.email = 'Please enter a valid email address';
    if (password.length < 8) errors.password = 'Password must be at least 8 characters';
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    try {
      await registerMutation.mutateAsync({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        password,
      });
      navigate(redirect || '/', { replace: true });
    } catch {
      // handled by mutation.error
    }
  };

  const loginLink = redirect
    ? `/login?redirect=${encodeURIComponent(redirect)}`
    : '/login';

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Get started with TARUNA ONE AI for your business"
      footer={
        <>
          Already have an account?{' '}
          <Link to={loginLink} className="font-medium text-slate-900 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {registerMutation.error && (
          <Alert variant="error">
            {registerMutation.error.message}
          </Alert>
        )}

        <Input
          name="name"
          type="text"
          label="Full name"
          placeholder="Aarav Sharma"
          autoComplete="name"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={fieldErrors.name || registerMutation.error?.details?.name}
        />

        <Input
          name="email"
          type="email"
          label="Work email"
          placeholder="you@company.com"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={fieldErrors.email || registerMutation.error?.details?.email}
        />

        <Input
          name="phone"
          type="tel"
          label="Phone number (optional)"
          placeholder="+91 98765 43210"
          autoComplete="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />

        <Input
          name="password"
          type="password"
          label="Password"
          placeholder="At least 8 characters"
          autoComplete="new-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fieldErrors.password || registerMutation.error?.details?.password}
        />

        <Button
          type="submit"
          loading={registerMutation.isPending}
          className="w-full"
        >
          Create account
        </Button>
      </form>
    </AuthLayout>
  );
}
