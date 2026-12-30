import { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { useApp } from '../../data/store';
import { parseTimeLabel } from '../../lib/bookingConstants';
import { BookingStatus } from './BookingCells';
import { bookingDate, bookingTime, initials } from './dashboardUtils';
import { useAdminBookings, type AdminBooking } from './useAdminBookings';

const batchSize = 10;

export function ClientHistory() {
  const { users, loading } = useApp();
  const bookings = useAdminBookings();
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(batchSize);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const profiles = new Map(users.map(user => [user.id, user]));
  const byClient = new Map<string, AdminBooking[]>();
  for (const booking of bookings) {
    const group = byClient.get(booking.ownerId);
    if (group) group.push(booking);
    else byClient.set(booking.ownerId, [booking]);
  }
  const query = search.trim().toLowerCase();
  const clients = Array.from(byClient, ([id, records]) => ({
    id, name: records[0].client, email: profiles.get(id)?.email, count: records.length
  })).filter(({ name, email }) => [name, email].some(value => value?.toLowerCase().includes(query)))
    .sort((a, b) => a.name.localeCompare(b.name));
  const selected = selectedId && byClient.get(selectedId);

  return (
    <div className="booking-panel">
      <label className="admin-search-field mb-4 max-w-lg">
        <Search aria-hidden="true" />
        <input type="search" className="admin-search" placeholder="Search by name or email"
          aria-label="Search client history by name or email" value={search}
          onChange={event => { setSearch(event.target.value); setLimit(batchSize); }} />
      </label>
      {clients.length ? (
        <table className="admin-client-list" aria-label="Bookings by client">
          <thead>
            <tr>
              <th scope="col">Client</th>
              <th scope="col">Email Address</th>
              <th scope="col">Bookings</th>
              <th scope="col" className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {clients.slice(0, limit).map(client => (
              <tr key={client.id}>
                <td>
                  <div className="client-identity">
                    <span className="client-avatar" aria-hidden="true">{initials(client.name)}</span>
                    <strong>{client.name}</strong>
                  </div>
                </td>
                <td className="client-contact">{client.email || 'Email unavailable'}</td>
                <td data-label="Bookings"><strong>{client.count}</strong></td>
                <td data-label="Actions">
                  <button type="button" className="min-h-10 font-semibold text-amber-800 hover:underline"
                    aria-label={`View details for ${client.email || client.name}`}
                    onClick={() => setSelectedId(client.id)}>
                    View Details
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p role="status" className="client-empty">
          {loading ? 'Loading bookings…' : query ? 'No matching clients.' : 'No bookings yet.'}
        </p>
      )}
      {clients.length > limit && (
        <button type="button" className="mx-auto mt-3 block p-2 font-semibold text-amber-800 hover:underline"
          onClick={() => setLimit(limit + batchSize)}>Show more clients</button>
      )}
      {selected && (
        <HistoryDialog records={selected} email={profiles.get(selected[0].ownerId)?.email}
          close={() => setSelectedId(null)} />
      )}
    </div>
  );
}

function HistoryDialog({ records, email, close }: {
  records: AdminBooking[];
  email?: string;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  const ordered = [...records].sort((a, b) => b.date.localeCompare(a.date) ||
    (parseTimeLabel(bookingTime(b.time)) ?? 0) - (parseTimeLabel(bookingTime(a.time)) ?? 0));

  return (
    <dialog ref={dialog} onCancel={close} aria-labelledby="history-title"
      className="m-auto max-h-[85dvh] w-[min(32rem,92vw)] rounded-xl bg-white p-0 shadow-xl backdrop:bg-slate-950/50">
      <div className="sticky top-0 flex items-start justify-between gap-3 border-b bg-white p-4">
        <div className="min-w-0 [overflow-wrap:anywhere]">
          <h2 id="history-title">{records[0].client}</h2>
          {email && <p className="text-sm text-slate-600">{email}</p>}
          <p className="mt-2 text-sm font-semibold">Booking history ({records.length})</p>
        </div>
        <button type="button" className="rounded-lg p-2 hover:bg-slate-100"
          onClick={close} aria-label="Close booking history"><X size={20} /></button>
      </div>
      <ol className="divide-y px-4 text-sm [overflow-wrap:anywhere]">
        {ordered.map(booking => (
          <li key={booking.id} className="space-y-1 py-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong>{booking.service}</strong>
              <BookingStatus status={booking.status} />
            </div>
            <p>{bookingDate(booking.date)} · {bookingTime(booking.time)}</p>
            <p className="text-slate-600">Barber: {booking.barber}</p>
          </li>
        ))}
      </ol>
    </dialog>
  );
}
