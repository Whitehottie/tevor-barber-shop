import { useEffect, useRef, useState } from 'react';
import { CalendarCheck, Power, Trash2, X } from 'lucide-react';
import { useFeedback } from '../../components/ActionFeedback';
import { BarberAvatar } from '../../components/BarberAvatar';
import { useApp } from '../../data/store';
import type { Barber, User } from '../../data/types';
import {
  DEFAULT_BARBER_AVAILABILITY,
  getAvailabilityLabel,
  isBarberListedForBooking
} from '../../lib/bookingConstants';
import { initials } from './dashboardUtils';

export function ManageStaff({ providers }: { providers: User[] }) {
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
                  <button type="button" className="min-h-10 font-semibold text-amber-800 hover:underline"
                    aria-label={`View details for ${name}`} onClick={() => setSelectedId(provider.id)}>
                    View Details
                  </button>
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
  const { barbers, loading, loadError, linkBarberProfile, addBarber, updateBarber, deleteBarberAccount } = useApp();
  const unassigned = barbers.filter(row => !row.userId);
  const [listingId, setListingId] = useState('');
  const listing = unassigned.find(row => row.id === listingId);
  const { confirmAction } = useFeedback();
  const dialog = useRef<HTMLDialogElement>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ error?: string; success?: string }>({});
  const name = provider.name.trim() || 'Unnamed barber';
  const listed = barber && isBarberListedForBooking(barber.availability);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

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

  function setAvailability(acceptingBookings: boolean) {
    if (!barber) return;
    void save(
      () => updateBarber(barber.id, {
        availability: { ...barber.availability, acceptingBookings }
      }),
      `Booking status changed to ${acceptingBookings ? 'Available' : 'On Leave'}.`
    );
  }

  function deleteAccount() {
    close();
    confirmAction({
      title: 'Delete barber account?',
      message: `This will permanently delete the login and linked barber profile for ${name} (${provider.email}).`,
      label: 'Delete account',
      success: `Barber account deleted for ${name}.`,
      action: () => deleteBarberAccount(provider.id)
    });
  }

  return (
    <dialog ref={dialog} aria-labelledby="staff-details-title"
      onCancel={event => { event.preventDefault(); if (!saving) close(); }}
      className="m-auto max-h-[85dvh] w-[min(30rem,92vw)] rounded-xl bg-white p-5 shadow-xl backdrop:bg-slate-950/50">
      <header className="flex items-start justify-between gap-3">
        <div className="client-identity">
          <BarberAvatar name={name} avatarUrl={barber?.avatarUrl} size="sm" />
          <div className="min-w-0 [overflow-wrap:anywhere]">
            <h2 id="staff-details-title">{name}</h2>
            <p className="text-sm text-slate-600">Barber account</p>
          </div>
        </div>
        <button type="button" aria-label="Close barber details" className="shrink-0 rounded-lg p-2 hover:bg-slate-100"
          disabled={saving} onClick={close}>
          <X size={18} aria-hidden="true" />
        </button>
      </header>

      <dl className="mt-4 grid gap-3 rounded-lg bg-slate-50 p-3 text-sm [overflow-wrap:anywhere] sm:grid-cols-2">
        <div className="min-w-0">
          <dt className="text-xs text-slate-600">Email Address</dt>
          <dd className="mt-1 font-medium">{provider.email}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs text-slate-600">Phone Number</dt>
          <dd className="mt-1 font-medium">{provider.phone || 'No phone number'}</dd>
        </div>
      </dl>

      <section className="mt-4 border-t border-slate-200 pt-4">
        <h3 className="font-semibold">Barber profile</h3>
        {barber ? (
          <>
            <dl className="mt-2 grid gap-3 text-sm sm:grid-cols-2">
              <div className="min-w-0">
                <dt className="text-xs text-slate-600">Specialty</dt>
                <dd className="mt-1 break-words font-medium">{barber.specialty}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-600">Booking status</dt>
                <dd className={`mt-1 inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${listed
                  ? 'bg-green-100 text-green-800'
                  : 'bg-slate-100 text-slate-700'}`}>
                  {getAvailabilityLabel(barber.availability)}
                </dd>
              </div>
            </dl>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" disabled={saving || listed}
                onClick={() => setAvailability(true)}
                className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 px-3 text-sm font-semibold hover:bg-amber-50 disabled:opacity-50">
                <CalendarCheck size={16} aria-hidden="true" /> Set as available
              </button>
              <button type="button" disabled={saving || !listed}
                onClick={() => setAvailability(false)}
                className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 px-3 text-sm font-semibold hover:bg-amber-50 disabled:opacity-50">
                <Power size={16} aria-hidden="true" /> Set on leave
              </button>
            </div>
          </>
        ) : loading || loadError ? (
          <p role="status" className="mt-2 text-sm text-slate-600">
            {loadError ? 'Barber profiles unavailable. Please retry.' : 'Loading barber profiles…'}
          </p>
        ) : (
          <>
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
              name,
              specialty: 'Classic Cuts',
              userId: provider.id,
              availability: DEFAULT_BARBER_AVAILABILITY
            }), 'Barber profile created.')}
              className="mt-3 min-h-10 rounded-lg border border-slate-300 px-3 text-sm font-semibold hover:bg-amber-50 disabled:opacity-50">
              Create profile
            </button>
          </>
        )}
        {saving && <p className="mt-2 text-sm text-slate-600" role="status">Saving changes…</p>}
        {message.success && <p className="mt-2 text-sm text-green-800" role="status">{message.success}</p>}
        {message.error && <p className="mt-2 text-sm text-red-700" role="alert">{message.error}</p>}
      </section>

      <footer className="mt-4 border-t border-slate-200 pt-3">
        <button type="button" disabled={saving} onClick={deleteAccount}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
          <Trash2 size={16} aria-hidden="true" /> Delete barber account
        </button>
      </footer>
    </dialog>
  );
}
