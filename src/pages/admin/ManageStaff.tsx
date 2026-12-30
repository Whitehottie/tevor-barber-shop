import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Pencil, Trash2, X } from 'lucide-react';
import { useFeedback } from '../../components/ActionFeedback';
import { BarberAvatar } from '../../components/BarberAvatar';
import { useApp } from '../../data/store';
import type { Barber, User } from '../../data/types';
import {
  BARBER_SPECIALTIES,
  DEFAULT_BARBER_AVAILABILITY
} from '../../lib/bookingConstants';
import { initials } from './dashboardUtils';

export function ManageStaff({ providers, selectedIds, onToggleSelection }: {
  providers: User[];
  selectedIds: Set<string>;
  onToggleSelection: (id: string) => void;
}) {
  const { barbers } = useApp();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = providers.find(provider => provider.id === selectedId);

  function profileFor(provider: User) {
    return barbers.find(barber => barber.userId === provider.id);
  }

  return (
    <div className="client-table-wrap">
      <table className="admin-client-list client-accounts" aria-label="Barber accounts">
        <thead>
          <tr>
            <th scope="col">Full Name</th>
            <th scope="col">Email Address</th>
            <th scope="col">Phone Number</th>
            <th scope="col">Role</th>
            <th scope="col">Actions</th>
          </tr>
        </thead>
        <tbody>
          {providers.map(provider => {
            const name = provider.name.trim() || 'Unnamed barber';
            const avatarUrl = profileFor(provider)?.avatarUrl;
            return (
              <tr key={provider.id}>
                <td>
                  <div className="client-identity">
                    <input type="checkbox" className="h-4 w-4 shrink-0 accent-amber-500"
                      aria-label={`Select barber ${name}`}
                      checked={selectedIds.has(provider.id)}
                      onChange={() => onToggleSelection(provider.id)} />
                    {avatarUrl ? (
                      <img src={avatarUrl} alt="" className="client-avatar object-cover" />
                    ) : (
                      <span className="client-avatar" aria-hidden="true">{initials(name)}</span>
                    )}
                    <strong>{name}</strong>
                  </div>
                </td>
                <td data-label="Email Address" className="client-contact">{provider.email}</td>
                <td data-label="Phone Number">{provider.phone || 'No phone number'}</td>
                <td data-label="Role">
                  <span className="inline-block rounded-xl bg-amber-50 px-2 py-1 text-center text-xs font-semibold text-amber-900">
                    Barber
                  </span>
                </td>
                <td data-label="Actions">
                  <div className="client-actions">
                    <button type="button" aria-label={`Edit ${name}`}
                      onClick={() => setSelectedId(provider.id)}>
                      <Pencil aria-hidden="true" /> Edit
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {selected && (
        <StaffDetails key={selected.id} provider={selected} barber={profileFor(selected)}
          close={() => setSelectedId(null)} />
      )}
    </div>
  );
}

function StaffDetails({ provider, barber, close }: { provider: User; barber?: Barber; close: () => void }) {
  const { barbers, loading, loadError, linkBarberProfile, addBarber, updateBarber, updateUser, deleteBarberAccount } = useApp();
  const unassigned = barbers.filter(row => !row.userId);
  const [listingId, setListingId] = useState('');
  const listing = unassigned.find(row => row.id === listingId);
  const { confirmAction } = useFeedback();
  const dialog = useRef<HTMLDialogElement>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ error?: string; success?: string }>({});
  const [name, setName] = useState(provider.name);
  const [phone, setPhone] = useState(provider.phone);
  const [specialty, setSpecialty] = useState(barber?.specialty ?? BARBER_SPECIALTIES[0]);
  const [acceptingBookings, setAcceptingBookings] = useState(
    barber?.availability.acceptingBookings ?? DEFAULT_BARBER_AVAILABILITY.acceptingBookings
  );
  const displayName = provider.name.trim() || 'Unnamed barber';

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  useEffect(() => {
    if (!barber) return;
    setSpecialty(barber.specialty);
    setAcceptingBookings(barber.availability.acceptingBookings);
  }, [barber]);

  async function save(action: () => Promise<unknown>, success: string) {
    if (saving) return;
    setSaving(true);
    setMessage({});
    try {
      await action();
      setMessage({ success });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Could not save changes. Please try again.';
      setMessage({ error: errorMessage });
    } finally {
      setSaving(false);
    }
  }

  async function saveDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setMessage({ error: 'Enter a full name.' });
      return;
    }
    if (phone && !/^(?:09|\+639)\d{9}$/.test(phone.replace(/[\s-]/g, ''))) {
      setMessage({ error: 'Enter a Philippine mobile number, such as 0917 123 4567.' });
      return;
    }
    if (saving) return;

    setSaving(true);
    setMessage({});
    try {
      await updateUser(provider.id, { name: trimmedName, phone });
      if (barber) {
        try {
          await updateBarber(barber.id, {
            name: trimmedName,
            specialty,
            availability: { ...barber.availability, acceptingBookings }
          });
        } catch (error) {
          const detail = error instanceof Error ? error.message : 'Unknown profile update error.';
          throw new Error(`Account details were saved, but barber profile changes failed: ${detail}`);
        }
      }
      setMessage({
        success: barber
          ? 'Barber account and profile updated.'
          : 'Account details updated. Link or create a barber profile to edit its specialty and booking availability.'
      });
    } catch (error) {
      setMessage({
        error: error instanceof Error ? error.message : 'Could not save changes. Please try again.'
      });
    } finally {
      setSaving(false);
    }
  }

  function deleteAccount() {
    close();
    confirmAction({
      title: 'Delete barber account?',
      message: `This will permanently delete the login and linked barber profile for ${displayName} (${provider.email}).`,
      label: 'Delete account',
      success: `Barber account deleted for ${displayName}.`,
      action: () => deleteBarberAccount(provider.id)
    });
  }

  return (
    <dialog ref={dialog} aria-labelledby="staff-details-title"
      onCancel={event => { event.preventDefault(); if (!saving) close(); }}
      className="m-auto max-h-[85dvh] w-[min(30rem,92vw)] rounded-xl bg-white p-5 shadow-xl backdrop:bg-slate-950/50">
      <header className="flex items-start justify-between gap-3">
        <div className="client-identity">
          <BarberAvatar name={displayName} avatarUrl={barber?.avatarUrl} size="sm" />
          <div className="min-w-0 [overflow-wrap:anywhere]">
            <h2 id="staff-details-title">Edit barber account</h2>
            <p className="text-sm text-slate-600">{displayName}</p>
          </div>
        </div>
        <button type="button" aria-label="Close barber details" className="shrink-0 rounded-lg p-2 hover:bg-slate-100"
          disabled={saving} onClick={close}>
          <X size={18} aria-hidden="true" />
        </button>
      </header>

      <form className="mt-4 grid gap-3 text-sm" onSubmit={saveDetails} noValidate>
        <label className="grid gap-1 font-medium" htmlFor="barber-edit-name">Full Name
          <input id="barber-edit-name" value={name} disabled={saving}
            onChange={event => setName(event.target.value)}
            className="min-h-10 rounded-lg border border-slate-300 px-3 font-normal" required />
        </label>
        <label className="grid gap-1 font-medium" htmlFor="barber-edit-email">Email Address
          <input id="barber-edit-email" value={provider.email} disabled
            className="min-h-10 rounded-lg border border-slate-300 bg-slate-100 px-3 font-normal text-slate-600" />
        </label>
        <label className="grid gap-1 font-medium" htmlFor="barber-edit-phone">Phone Number
          <input id="barber-edit-phone" type="tel" value={phone} disabled={saving}
            onChange={event => setPhone(event.target.value)}
            placeholder="+63 917 123 4567"
            className="min-h-10 rounded-lg border border-slate-300 px-3 font-normal" />
        </label>
        <label className="grid gap-1 font-medium" htmlFor="barber-edit-specialty">Specialty
          <select id="barber-edit-specialty" value={specialty} disabled={saving || !barber}
            onChange={event => setSpecialty(event.target.value)}
            className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 font-normal">
            {!BARBER_SPECIALTIES.some(option => option === specialty) && <option value={specialty}>{specialty}</option>}
            {BARBER_SPECIALTIES.map(option => <option key={option} value={option}>{option}</option>)}
          </select>
        </label>
        <label className="grid gap-1 font-medium" htmlFor="barber-edit-availability">Booking availability
          <select id="barber-edit-availability" value={acceptingBookings ? 'available' : 'on-leave'}
            disabled={saving || !barber}
            onChange={event => setAcceptingBookings(event.target.value === 'available')}
            className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 font-normal">
            <option value="available">Available</option>
            <option value="on-leave">On Leave</option>
          </select>
        </label>
        {!barber && (loading || loadError) && (
          <p role="status" className="text-sm text-slate-600">
            {loadError ? 'Barber profiles unavailable. Please retry.' : 'Loading barber profiles…'}
          </p>
        )}
        {message.success && <p className="text-sm text-green-800" role="status">{message.success}</p>}
        {message.error && <p className="text-sm text-red-700" role="alert">{message.error}</p>}
        <button type="submit" disabled={saving || loading || !!loadError}
          className="min-h-10 rounded-lg bg-amber-400 px-3 font-semibold hover:bg-amber-500 disabled:opacity-50">
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      </form>

      {!barber && !loading && !loadError && (
        <section className="mt-4 border-t border-slate-200 pt-4">
          <h3 className="font-semibold">Barber profile</h3>
            <p className="mt-2 text-sm text-slate-600">No profile linked to this account.</p>
            {unassigned.length > 0 && (
              <div className="mt-3 space-y-2 text-sm">
                <label htmlFor="barber-listing" className="block font-medium">Link an existing profile</label>
                <select id="barber-listing" className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  value={listing?.id ?? ''} disabled={saving} onChange={event => setListingId(event.target.value)}>
                  <option value="">Choose an unlinked profile</option>
                  {unassigned.map(row => (
                    <option key={row.id} value={row.id}>{row.name} · {row.specialty} · {row.id.slice(0, 8)}</option>
                  ))}
                </select>
                <p className="text-slate-600">This account will have access to the selected profile’s appointments.</p>
                <button type="button" disabled={saving || !listing}
                  onClick={() => listing && void save(() => linkBarberProfile(listing.id, provider.id), 'Barber profile linked.')}
                  className="min-h-10 rounded-lg bg-amber-400 px-3 font-semibold hover:bg-amber-500 disabled:opacity-50">
                  Link profile
                </button>
              </div>
            )}
            <button type="button" disabled={saving || !!listing} onClick={() => void save(() => addBarber({
              name: name.trim() || displayName,
              specialty,
              userId: provider.id,
              availability: { ...DEFAULT_BARBER_AVAILABILITY, acceptingBookings }
            }), 'Barber profile created.')}
              className="mt-3 min-h-10 rounded-lg border border-slate-300 px-3 text-sm font-semibold hover:bg-amber-50 disabled:opacity-50">
              Create profile
            </button>
        </section>
      )}

      <footer className="mt-4 border-t border-slate-200 pt-3">
        <button type="button" disabled={saving} onClick={deleteAccount}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
          <Trash2 size={16} aria-hidden="true" /> Delete barber account
        </button>
      </footer>
    </dialog>
  );
}
