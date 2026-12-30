import { useFeedback } from '../../components/ActionFeedback';
import { useState } from 'react';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import { CalendarDays, ChevronLeft, ChevronRight, History, Search, Trash2 } from 'lucide-react';
import { useApp } from '../../data/store';
import { useAppointmentSelection } from '../../components/AppointmentHistoryToolbar';
import { isActiveAppointment, needsBarberConfirmation } from '../../lib/appointmentStatus';
import { getLocalDateString } from '../../lib/bookingConstants';
import { BookingActions } from './BookingActions';
import { RescheduleDialog } from '../../components/RescheduleDialog';
import { ClientHistory } from './ClientHistory';
import { BookingCells } from './BookingCells';
import { bookingDate, type AdminContext } from './dashboardUtils';
import { useAdminBookings } from './useAdminBookings';
import './appointments.css';

const pageSize = 10;
const statusLabels = {
  all: 'All statuses',
  active: 'Active',
  pending: 'Pending',
  confirmed: 'Confirmed',
  'checked-in': 'Checked in',
  completed: 'Completed',
  cancelled: 'Cancelled'
};

export function ManageAppointments() {
  const [params] = useSearchParams();
  const history = params.get('tab') === 'history';

  return (
    <div className="admin-dashboard admin-appointments">
      <section className="admin-panel" aria-label="Manage appointments">
        <div className="user-nav">
          <nav aria-label="Appointment views">
            <Link to="/admin/appointments" aria-current={!history ? 'page' : undefined}>
              <CalendarDays aria-hidden="true" />All Bookings
            </Link>
            <Link to="?tab=history" aria-current={history ? 'page' : undefined}>
              <History aria-hidden="true" />Client History
            </Link>
          </nav>
        </div>
        {history ? <ClientHistory /> : <AllBookings key={params.get('booking')} />}
      </section>
    </div>
  );
}

function AllBookings() {
  const { loading, deleteAppointments } = useApp();
  const { today } = useOutletContext<AdminContext>();
  const bookings = useAdminBookings();
  const [search, setSearch] = useState('');
  const [date, setDate] = useState('all');
  const [params, setParams] = useSearchParams();
  const requestedStatus = params.get('status');
  const target = params.get('booking');
  const status = requestedStatus && Object.keys(statusLabels).includes(requestedStatus) ? requestedStatus : 'all';
  const [page, setPage] = useState(1);
  const [editingId, setEditing] = useState<string | null>(null);
  const editing = bookings.find(row => row.id === editingId && isActiveAppointment(row.status));
  const [busy, setBusy] = useState(false);
  const { run, confirmAction } = useFeedback();

  const tomorrow = new Date(today + 'T12:00:00');
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowDate = getLocalDateString(tomorrow);
  const dates = new Set(bookings.map(booking => booking.date));
  if (date.includes('-')) dates.add(date);
  const query = search.trim().toLowerCase();
  const filtered = bookings.filter(booking => {
    if (target && booking.id !== target) return false;
    const matchesStatus = status === 'all' || booking.status === status ||
      (status === 'active' && isActiveAppointment(booking.status)) ||
      (status === 'pending' && needsBarberConfirmation(booking.status));
    const matchesDate = date === 'all' || date === booking.date ||
      (date === 'today' && booking.date === today) ||
      (date === 'tomorrow' && booking.date === tomorrowDate) ||
      (date === 'future' && booking.date > today) ||
      (date === 'past' && booking.date < today);
    return matchesDate && matchesStatus && [booking.client, booking.service, booking.barber]
      .some(value => value.toLowerCase().includes(query));
  });

  const total = filtered.length;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(page, pages);
  const start = (current - 1) * pageSize;
  const rows = filtered.slice(start, start + pageSize);
  const selection = useAppointmentSelection(rows.map(row => row.id));
  const firstPage = Math.max(1, Math.min(current - 2, pages - 4));
  const pageNumbers = Array.from({ length: Math.min(5, pages) }, (_, index) => firstPage + index);

  function goToPage(next: number) {
    selection.clearSelection();
    setPage(next);
  }

  async function updateBooking(action: () => Promise<void>, message: string) {
    setBusy(true);
    if (await run(action, message)) selection.clearSelection();
    setBusy(false);
  }

  function removeBookings(ids: string[], label: string) {
    const count = `${ids.length} ${label} booking${ids.length === 1 ? '' : 's'}`;
    confirmAction({
      title: 'Delete bookings?',
      message: `This will permanently delete ${count}. This cannot be undone.`,
      label: 'Delete',
      success: `${count} deleted.`,
      action: async () => {
        await deleteAppointments(ids);
        selection.clearSelection();
      }
    });
  }

  const cancelled = filtered.filter(booking => booking.status === 'cancelled');
  const selected = rows.filter(row => selection.isSelected(row.id));

  return (
    <>
      <div className="booking-panel">
        {target && <Link to="/admin/appointments" className="mb-3 inline-flex items-center gap-1 font-semibold text-amber-800 hover:underline">
          <ChevronLeft size={16} aria-hidden="true" />Show all appointments
        </Link>}
        <div className="booking-filters">
          <label className="admin-search-field">
            <Search aria-hidden="true" />
            <input type="search" aria-label="Search client, service or barber"
              placeholder="Search client, service or barber" value={search}
              className="admin-search"
              onChange={event => { setSearch(event.target.value); goToPage(1); }} />
          </label>
          <label>
            <select aria-label="Filter by date" value={date}
              onChange={event => { setDate(event.target.value); goToPage(1); }}>
              <option value="all">All dates</option>
              <option value="today">Today</option>
              <option value="tomorrow">Tomorrow</option>
              <option value="future">Future dates</option>
              <option value="past">Past dates</option>
              <optgroup label="Booking dates">
                {[...dates].sort().map(day => <option key={day} value={day}>{bookingDate(day)}</option>)}
              </optgroup>
            </select>
          </label>
          <label>
            <select aria-label="Filter by status" value={status}
              onChange={event => {
                const next = new URLSearchParams(params);
                if (event.target.value === 'all') next.delete('status');
                else next.set('status', event.target.value);
                setParams(next, { replace: true });
                goToPage(1);
              }}>
              {Object.entries(statusLabels).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
        </div>

        {selected.length > 0 && (
          <div className="booking-bulk">
            <strong>{selected.length} selected</strong>
            <button type="button" onClick={selection.clearSelection}>Clear selection</button>
            <button type="button" disabled={busy} onClick={() => removeBookings(selected.map(row => row.id), 'selected')}>
              <Trash2 aria-hidden="true" />Delete selected
            </button>
            {cancelled.length > 0 && (
              <button type="button" disabled={busy} onClick={() => removeBookings(cancelled.map(row => row.id), 'cancelled')}>
                Delete all cancelled ({cancelled.length})
              </button>
            )}
            {total > selected.length && (
              <button type="button" disabled={busy} onClick={() => removeBookings(filtered.map(row => row.id), 'matching')}>
                Delete all matching ({total})
              </button>
            )}
          </div>
        )}

        <div className="booking-list">
          <table aria-label="Appointments">
            <thead>
              <tr>
                <th scope="col" className="booking-select">
                  <input type="checkbox" aria-label="Select all bookings on this page"
                    checked={selection.allVisibleSelected} disabled={!rows.length || busy}
                    ref={input => { if (input) input.indeterminate = selected.length > 0 && selected.length < rows.length; }}
                    onChange={event => event.target.checked ? selection.selectAllVisible() : selection.clearSelection()} />
                </th>
                <th scope="col">Client</th>
                <th scope="col">Date &amp; time</th>
                <th scope="col">Service</th>
                <th scope="col">Barber</th>
                <th scope="col">Status</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(booking => (
                <tr key={booking.id} className={selection.isSelected(booking.id) ? 'is-selected' : ''}>
                  <td className="booking-select">
                    <input type="checkbox" aria-label={`Select booking for ${booking.client}`}
                      checked={selection.isSelected(booking.id)} disabled={busy}
                      onChange={() => selection.toggleOne(booking.id)} />
                  </td>
                  <BookingCells booking={booking} />
                  <td>
                    <BookingActions booking={booking} busy={busy} run={updateBooking} clearSelection={selection.clearSelection} onReschedule={() => setEditing(booking.id)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!total && <p role="status" className="py-12 text-center text-gray-600">
            {loading ? 'Loading appointments…' : 'No appointments match your filters.'}
          </p>}
        </div>

        <footer className="booking-footer">
          <span aria-live="polite">{total ? `Showing ${start + 1}–${start + rows.length} of ${total}` : 'Showing 0 of 0'}</span>
          <nav aria-label="Appointment pages">
            <button type="button" aria-label="Previous page" disabled={current === 1} onClick={() => goToPage(current - 1)}>
              <ChevronLeft />
            </button>
            {pageNumbers.map(number => (
              <button type="button" key={number} aria-current={number === current ? 'page' : undefined}
                onClick={() => goToPage(number)}>
                {number}
              </button>
            ))}
            <button type="button" aria-label="Next page" disabled={current === pages} onClick={() => goToPage(current + 1)}>
              <ChevronRight />
            </button>
          </nav>
        </footer>
      </div>
      {editing && <RescheduleDialog booking={editing} close={() => {
        setEditing(null);
        selection.clearSelection();
      }} />}
    </>
  );
}
