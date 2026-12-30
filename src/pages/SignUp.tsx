import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AlertCircleIcon, ArrowLeftIcon } from 'lucide-react';
import { useApp } from '../data/store';
import { PasswordInput } from '../components/PasswordInput';
import { isValidEmail } from '../lib/validation';
import { BRAND_NAME } from '../lib/bookingConstants';

const field = 'w-full rounded-lg border border-gray-300 px-4 py-3';
const label = 'mb-1 block text-sm font-medium text-gray-700';

export function SignUp() {
  const navigate = useNavigate();
  const { signUp, isConfigured, authReady, currentUser } = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (authReady && currentUser) return <Navigate to="/" replace />;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setError('');
    if (!isConfigured) return setError('Sign up is unavailable. Please contact the shop.');
    if (!name.trim()) return setError('Enter your full name.');
    const address = email.trim().toLowerCase();
    if (!isValidEmail(address)) return setError('Enter a valid email address.');
    if (password.length < 6) return setError('Password must be at least 6 characters.');

    setSubmitting(true);
    try {
      await signUp({ name: name.trim(), email: address, phone: phone.trim(), password, role: 'client' });
      navigate('/client/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign up failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-stone-950 px-4 py-8">
      <section className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl sm:p-8">
        <Link to="/signin" className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-gray-200 px-3 text-sm font-semibold text-slate-700 hover:bg-amber-50">
          <ArrowLeftIcon className="h-4 w-4" aria-hidden="true" /> Back to Sign In
        </Link>
        <div className="mb-6 mt-2 text-center">
          <img src="/tevor-logo.png" alt="" width={112} height={112} className="mx-auto mb-4 h-24 w-24 object-contain sm:h-28 sm:w-28" />
          <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">Create Client Account</h1>
          <p className="mt-2 text-gray-600">Join {BRAND_NAME} to book online</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="name" className={label}>Full Name</label>
            <input id="name" required maxLength={120} autoComplete="name" value={name} disabled={submitting}
              onChange={e => setName(e.target.value)} className={field} placeholder="John Doe" />
          </div>
          <div>
            <label htmlFor="email" className={label}>Email Address</label>
            <input id="email" type="email" required autoComplete="email" autoCapitalize="none" spellCheck={false}
              disabled={submitting} value={email} onChange={e => { setEmail(e.target.value); setError(''); }}
              className={field} placeholder="you@example.com" />
          </div>
          <div>
            <label htmlFor="phone" className={label}>Phone Number <span className="font-normal text-gray-500">(optional)</span></label>
            <input id="phone" type="tel" autoComplete="tel" maxLength={40} value={phone} disabled={submitting}
              onChange={e => setPhone(e.target.value)} className={field} placeholder="+63 917 123 4567" />
          </div>
          <div>
            <label htmlFor="password" className={label}>Password</label>
            <PasswordInput id="password" autoComplete="new-password" required minLength={6} maxLength={256}
              value={password} disabled={submitting} onChange={e => setPassword(e.target.value)} placeholder="••••••••" />
          </div>
          {error && (
            <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              <AlertCircleIcon className="h-5 w-5 shrink-0" aria-hidden="true" />{error}
            </div>
          )}
          <button type="submit" disabled={submitting}
            className="w-full rounded-lg bg-amber-500 py-3 font-semibold text-white transition hover:bg-amber-600 disabled:opacity-60">
            {submitting ? 'Creating account…' : 'Create Account'}
          </button>
        </form>
        <p className="mt-6 text-center text-sm text-gray-600">
          Already have an account? <Link to="/signin" className="font-semibold text-amber-800 hover:underline">Sign in</Link>
        </p>
      </section>
    </main>
  );
}
