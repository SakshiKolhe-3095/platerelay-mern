import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../hooks/useAuth';
import { parseError } from '../api/client';
import { Button, Card, Input } from '../components/ui';
import { cx } from '../utils/cx';

const EMPTY = { name: '', email: '', password: '', role: 'donor', orgName: '', phone: '', address: '' };

const ROLE_OPTIONS = [
  { value: 'donor', title: 'I have surplus food', text: 'Restaurant, caterer, hostel, event host' },
  { value: 'receiver', title: 'I need food', text: 'NGO, shelter, community kitchen' },
];

function validate(f) {
  const e = {};
  if (f.name.trim().length < 2) e.name = 'Enter your name';
  if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) e.email = 'Enter a valid email';
  if (f.password.length < 8 || !/[A-Za-z]/.test(f.password) || !/[0-9]/.test(f.password)) {
    e.password = 'At least 8 characters, with a letter and a number';
  }
  if (f.orgName.trim().length < 2) e.orgName = 'Enter your organisation or business name';
  if (!/^[0-9]{10}$/.test(f.phone.trim())) e.phone = 'Enter a 10-digit phone number';
  if (!f.address.trim()) e.address = 'Enter your address';
  return e;
}

export default function Register() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/dashboard" replace />;

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    const found = validate(form);
    if (Object.keys(found).length) return setErrors(found);

    setBusy(true);
    setErrors({});
    try {
      await register({
        ...form,
        name: form.name.trim(),
        email: form.email.trim(),
        orgName: form.orgName.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
      });
      toast.success('Account created. Welcome to PlateRelay!');
      return navigate('/dashboard', { replace: true });
    } catch (err) {
      const parsed = parseError(err);
      setErrors(parsed.fields);
      toast.error(parsed.message);
      return setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl">
      <Card className="p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-slate-900">Create your account</h1>
        <p className="mt-1 text-sm text-slate-500">Join as a donor or a receiver. It takes a minute.</p>

        <form onSubmit={onSubmit} noValidate className="mt-6 space-y-5">
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-slate-700">I am registering as</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {ROLE_OPTIONS.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  aria-pressed={form.role === o.value}
                  onClick={() => setForm((f) => ({ ...f, role: o.value }))}
                  className={cx(
                    'rounded-lg border p-3 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600',
                    form.role === o.value
                      ? 'border-emerald-600 bg-emerald-50 ring-1 ring-emerald-600'
                      : 'border-slate-300 bg-white hover:bg-slate-50'
                  )}
                >
                  <span className="block text-sm font-semibold text-slate-900">{o.title}</span>
                  <span className="block text-xs text-slate-500">{o.text}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Your name" name="name" autoComplete="name" value={form.name} onChange={set('name')} error={errors.name} />
            <Input label="Organisation" name="orgName" autoComplete="organization" value={form.orgName} onChange={set('orgName')} error={errors.orgName} />
            <Input label="Email" name="email" type="email" autoComplete="email" value={form.email} onChange={set('email')} error={errors.email} />
            <Input label="Phone" name="phone" inputMode="numeric" maxLength={10} autoComplete="tel" value={form.phone} onChange={set('phone')} error={errors.phone} hint="10 digits. Shared only after a claim." />
          </div>
          <Input label="Address" name="address" autoComplete="street-address" value={form.address} onChange={set('address')} error={errors.address} />
          <Input
            label="Password"
            name="password"
            type="password"
            autoComplete="new-password"
            value={form.password}
            onChange={set('password')}
            error={errors.password}
            hint="At least 8 characters, with a letter and a number."
          />

          <Button type="submit" className="w-full" loading={busy}>
            Create account
          </Button>
        </form>
      </Card>

      <p className="mt-6 text-center text-sm text-slate-500">
        Already registered?{' '}
        <Link to="/login" className="font-medium text-emerald-700 hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}