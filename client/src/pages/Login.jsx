import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../hooks/useAuth';
import { parseError } from '../api/client';
import { Button, Card, Input } from '../components/ui';
import { DEMO_DONOR_EMAIL, DEMO_PASSWORD, DEMO_RECEIVER_EMAIL } from '../utils/constants';

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/dashboard" replace />;

  const submit = async (creds) => {
    setBusy(true);
    setErrors({});
    try {
      const u = await login(creds);
      toast.success(`Welcome back, ${u.name.split(' ')[0]}`);
      navigate(location.state?.from || '/dashboard', { replace: true });
    } catch (err) {
      const e = parseError(err);
      setErrors(e.fields);
      toast.error(e.message);
      setBusy(false);
    }
  };

  const onSubmit = (e) => {
    e.preventDefault();
    const next = {};
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) next.email = 'Enter a valid email';
    if (!password) next.password = 'Enter your password';
    if (Object.keys(next).length) return setErrors(next);
    return submit({ email: email.trim(), password });
  };

  return (
    <div className="mx-auto max-w-md">
      <Card className="p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-slate-900">Sign in</h1>
        <p className="mt-1 text-sm text-slate-500">Welcome back to PlateRelay.</p>

        <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
          <Input
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={errors.email}
          />
          <Input
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.password}
          />
          <Button type="submit" className="w-full" loading={busy}>
            Sign in
          </Button>
        </form>

        <div className="mt-6 border-t border-slate-200 pt-5">
          <p className="mb-3 text-center text-xs font-medium uppercase tracking-wide text-slate-400">
            Reviewing? Use a demo account
          </p>
          <div className="grid grid-cols-2 gap-3">
            <Button
              variant="secondary"
              size="sm"
              disabled={busy}
              onClick={() => submit({ email: DEMO_DONOR_EMAIL, password: DEMO_PASSWORD })}
            >
              Demo donor
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={busy}
              onClick={() => submit({ email: DEMO_RECEIVER_EMAIL, password: DEMO_PASSWORD })}
            >
              Demo receiver
            </Button>
          </div>
          <p className="mt-3 text-center text-xs text-slate-400">
            The free server can take up to a minute to wake up on first use.
          </p>
        </div>
      </Card>

      <p className="mt-6 text-center text-sm text-slate-500">
        New here?{' '}
        <Link to="/register" className="font-medium text-emerald-700 hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}