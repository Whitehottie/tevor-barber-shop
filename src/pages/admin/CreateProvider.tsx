import React, { useState } from 'react';
import { ArrowLeft, ContactRound, Info, KeyRound, UserRoundPlus } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../../data/store';
import { PasswordInput } from '../../components/PasswordInput';
import { BARBER_SPECIALTIES } from '../../lib/bookingConstants';
import { useFeedback } from '../../components/ActionFeedback';

export function CreateProvider() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [specialty, setSpecialty] = useState<string>(BARBER_SPECIALTIES[0]);
  const [customSpecialty, setCustomSpecialty] = useState('');
  const isOther = specialty === 'Others';
  const { error, success } = useFeedback();
  const [submitting, setSubmitting] = useState(false);
  const { createProvider } = useApp();
  const navigate = useNavigate();
  const { state } = useLocation();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    if (isOther && !customSpecialty.trim()) {
      error('Enter the barber’s specialty.');
      return;
    }

    if (password.length < 6) {
      error('Password must be at least 6 characters');
      return;
    }

    setSubmitting(true);
    try {
      await createProvider({
        name,
        email,
        password,
        phone,
        role: 'provider',
        specialty: isOther ? customSpecialty.trim() : specialty
      });

      success(`Barber account created for ${name}.`);
      navigate('/admin/users?tab=staff', { replace: true });
    } catch (err) {
      error(err instanceof Error ? err.message : 'Could not create the barber account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="admin-page admin-panel barber-account" onSubmit={handleSubmit} aria-busy={submitting}>
      <div className="barber-account-fields">
        <fieldset disabled={submitting}>
          <legend>
            <span><ContactRound size={18} aria-hidden="true" />Barber profile</span>
          </legend>
          <div className="barber-account-group">
            <div className="col-span-full">
              <label htmlFor="name">Full name</label>
              <input id="name" type="text" required autoComplete="name" placeholder="e.g. Trevor Santos"
                value={name} onChange={e => setName(e.target.value)} />
            </div>
            <div>
              <label htmlFor="phone">Phone number</label>
              <input id="phone" type="tel" required autoComplete="tel" placeholder="+63 917 123 4567"
                value={phone} onChange={e => setPhone(e.target.value)} />
            </div>
            <div>
              <label htmlFor="specialty">Specialty</label>
              <select id="specialty" value={specialty} onChange={e => setSpecialty(e.target.value)}>
                {BARBER_SPECIALTIES.map(option => (
                  <option key={option} value={option}>{option}</option>
                ))}
                <option value="Others">Others</option>
              </select>
            </div>
            {isOther && (
              <div className="col-span-full">
                <label htmlFor="custom-specialty">Specify specialty</label>
                <input id="custom-specialty" type="text" required placeholder="e.g. Hair designs"
                  value={customSpecialty} onChange={e => setCustomSpecialty(e.target.value)} />
              </div>
            )}
          </div>
        </fieldset>

        <fieldset disabled={submitting}>
          <legend>
            <span><KeyRound size={18} aria-hidden="true" />Sign-in details</span>
          </legend>
          <div className="barber-account-group">
            <div>
              <label htmlFor="email">Email address</label>
              <input id="email" type="email" required autoComplete="username" placeholder="barber@shop.com"
                value={email} onChange={e => setEmail(e.target.value)} />
            </div>
            <div>
              <label htmlFor="password">Temporary password</label>
              <PasswordInput id="password" visibilityLabel="temporary password" required autoComplete="new-password"
                value={password} onChange={e => setPassword(e.target.value)} className="py-2"
                placeholder="At least 6 characters" aria-describedby="barber-password-hint" />
              <p id="barber-password-hint">
                <Info size={15} aria-hidden="true" />
                The barber can change this password after signing in.
              </p>
            </div>
          </div>
        </fieldset>
      </div>

      <footer>
        <button type="button" className="barber-dashboard-back" disabled={submitting}
          onClick={() => navigate('/admin/dashboard')}>
          <ArrowLeft size={17} aria-hidden="true" />
          Back to dashboard
        </button>
        <div>
          <button type="button" disabled={submitting}
            onClick={() => navigate(state?.fromStaff ? '/admin/users?tab=staff' : '/admin/dashboard', { replace: true })}>
            Cancel
          </button>
          <button type="submit" disabled={submitting}>
            <UserRoundPlus size={17} aria-hidden="true" />
            {submitting ? 'Creating…' : 'Create account'}
          </button>
        </div>
      </footer>
    </form>
  );
}
