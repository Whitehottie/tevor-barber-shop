import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarDays, CheckSquare, Clock, Eye, MessageSquare, Square, Star, Trash2, UserRound } from 'lucide-react';
import { useFeedback } from '../../components/ActionFeedback';
import { useApp } from '../../data/store';
import { canClientCancel, isArchivedAppointment } from '../../lib/appointmentStatus';
import { parseTimeLabel } from '../../lib/bookingConstants';
import { bookingDate, bookingTime } from '../admin/dashboardUtils';
import { BookingStatus, DetailsDialog, FeedbackDialog, type ClientBooking } from './AppointmentDialogs';
import { ReceiptButton } from './BookingReceipt';
import './myAppointments.css';

const filters = ['Active', 'History'] as const;
type Filter = typeof filters[number];
type OpenDialog = { id: string; kind: 'details' | 'feedback' };

function compareBookings(a: ClientBooking, b: ClientBooking) {
  return a.appointment.date.localeCompare(b.appointment.date) ||
    (parseTimeLabel(bookingTime(a.appointment.time)) ?? 0) - (parseTimeLabel(bookingTime(b.appointment.time)) ?? 0);
}

function AppointmentRow({
  booking,
  open,
  selectable = false,
  selected = false,
  onToggleSelect
}: {
  booking: ClientBooking;
  open: (dialog: OpenDialog) => void;
  selectable?: boolean;
  selected?: boolean;
  onToggleSelect?: () => void;
}) {
  const { cancelAppointment } = useApp();
  const { confirmAction } = useFeedback();
  const { appointment, service, barber, feedback } = booking;
  const { id, date, status, time } = appointment;
  const day = new Date(`${date}T12:00:00`);
  const canRate = status === 'completed' && !feedback;

  return (
    <li className={`client-visit${selectable ? ' is-selecting' : ''}${selected ? ' is-selected' : ''}`}>
      {selectable && (
        <button
          type="button"
          className="visit-select"
          aria-label={selected ? 'Deselect appointment' : 'Select appointment'}
          aria-pressed={selected}
          onClick={onToggleSelect}
        >
          {selected
            ? <CheckSquare size={18} className="text-amber-600" aria-hidden="true" />
            : <Square size={18} className="text-slate-400" aria-hidden="true" />}
        </button>
      )}
      <div className="visit-status">
        <BookingStatus status={status} />
      </div>
      <time dateTime={date} aria-label={bookingDate(date)} className="visit-date">
        <span className="visit-date-month">
          {day.toLocaleDateString('en-US', { month: 'short' })}
        </span>
        <span className="visit-date-day">{day.getDate()}</span>
      </time>
      <div className="visit-service min-w-0">
        <h2 className="truncate text-[0.9375rem] font-bold leading-snug text-slate-950">
          {service?.name || 'Appointment'}
        </h2>
        <p className="mt-0.5 flex items-center gap-1 text-[0.8125rem] text-slate-600">
          <UserRound size={13} aria-hidden="true" className="shrink-0 text-slate-400" />
          <span className="truncate">{barber?.name || 'Barber unavailable'}</span>
        </p>
      </div>
      <div className="visit-time">
        <span className="inline-flex items-center gap-1 text-[0.8125rem] font-semibold text-slate-800">
          <Clock size={13} aria-hidden="true" className="shrink-0 text-slate-400" />
          {bookingTime(time)}
        </span>
        {service && <span className="text-xs text-slate-500">{service.duration} min</span>}
      </div>
      <div className="visit-actions">
        {status !== 'cancelled' && (
          <ReceiptButton
            id={id}
            label="Receipt"
            className="visit-btn-receipt border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          />
        )}
        <button type="button" aria-haspopup="dialog" onClick={() => open({ id, kind: 'details' })}
          className="border-slate-200 text-slate-700 hover:bg-slate-50">
          <Eye size={14} aria-hidden="true" />Details
        </button>
        {canRate && (
          <button type="button" aria-haspopup="dialog" onClick={() => open({ id, kind: 'feedback' })}
            className="border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100">
            <MessageSquare size={14} aria-hidden="true" />Rate
          </button>
        )}
        {canClientCancel(status) && (
          <button type="button" className="border-red-200 text-red-700 hover:bg-red-50"
            onClick={() => confirmAction({
              title: 'Cancel appointment?',
              message: `Cancel your appointment on ${bookingDate(date)} at ${bookingTime(time)}?`,
              cancelLabel: 'Keep appointment',
              label: 'Cancel appointment',
              action: () => cancelAppointment(id),
              success: 'Appointment cancelled.'
            })}>
            Cancel
          </button>
        )}
        {feedback && (
          <span className="inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-slate-50 px-2.5 text-xs font-semibold text-slate-600">
            <Star size={13} aria-hidden="true" className="fill-amber-400 text-amber-500" />
            {feedback.rating}/5
          </span>
        )}
      </div>
    </li>
  );
}

export function MyAppointments() {
  const { currentUser, appointments, services, barbers, appointmentFeedback, removeAppointmentsFromHistory } = useApp();
  const { confirmAction } = useFeedback();
  const [filter, setFilter] = useState<Filter>('Active');
  const [historyStatus, setHistoryStatus] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const [params, setParams] = useSearchParams();
  const bookingId = params.get('booking');
  const target = appointments.find(item => item.id === bookingId && item.ownerId === currentUser?.id);

  useEffect(() => {
    if (!target || (params.has('rate') && target.status !== 'completed')) return;
    setFilter(isArchivedAppointment(target.status) ? 'History' : 'Active');
    setHistoryStatus('');
    setDialog({ id: target.id, kind: params.has('rate') ? 'feedback' : 'details' });
    setParams({}, { replace: true });
  }, [params, setParams, target]);

  useEffect(() => {
    setSelectedIds(new Set());
  }, [filter, historyStatus]);

  const feedbackById = new Map(appointmentFeedback.map(item => [item.appointmentId, item]));
  const active: ClientBooking[] = [];
  const history: ClientBooking[] = [];
  for (const appointment of appointments) {
    if (appointment.ownerId !== currentUser?.id) continue;
    const archived = isArchivedAppointment(appointment.status);
    if (archived && appointment.hiddenFromClient) continue;
    const group = archived ? history : active;
    group.push({
      appointment,
      service: services.find(service => service.id === appointment.serviceId),
      barber: barbers.find(barber => barber.id === appointment.barberId),
      feedback: feedbackById.get(appointment.id)
    });
  }
  active.sort(compareBookings);
  history.sort((a, b) => compareBookings(b, a));
  const groups = { Active: active, History: history };
  const filteringHistory = filter === 'History' && historyStatus !== '';
  const visibleBookings = filteringHistory
    ? history.filter(item => item.appointment.status === historyStatus)
    : groups[filter];
  const visibleIds = visibleBookings.map(item => item.appointment.id);
  const activeSelectedIds = visibleIds.filter(id => selectedIds.has(id));
  const allSelected = visibleIds.length > 0 && activeSelectedIds.length === visibleIds.length;
  const selected = dialog && visibleBookings.find(item => item.appointment.id === dialog.id);
  const close = () => setDialog(null);

  function toggleOne(id: string) {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setSelectedIds(allSelected ? new Set() : new Set(visibleIds));
  }

  function confirmDeleteSelected() {
    if (!activeSelectedIds.length) return;
    const count = activeSelectedIds.length;
    const label = `${count} ${count === 1 ? 'appointment' : 'appointments'}`;
    confirmAction({
      title: `Delete ${label} from history?`,
      message: `Remove ${label} from your history? The barber and shop owner can still view the records.`,
      cancelLabel: 'Keep',
      label: 'Delete',
      action: async () => {
        await removeAppointmentsFromHistory(activeSelectedIds);
        setSelectedIds(new Set());
      },
      success: `Removed ${label} from your history.`
    });
  }

  return (
    <section className="admin-panel client-appointments [overflow-wrap:anywhere]" aria-label="Appointments">
      <div role="group" aria-label="Filter appointments" className="visit-filters">
        {filters.map(label => (
          <button type="button" key={label} aria-pressed={filter === label} onClick={() => setFilter(label)}>
            {label}<span>{groups[label].length}</span>
          </button>
        ))}
        {filter === 'History' && (
          <select aria-label="Filter history by status" value={historyStatus}
            onChange={event => setHistoryStatus(event.target.value)}
            className="ml-auto min-h-8 cursor-pointer rounded-lg border border-slate-300 bg-white pl-2.5 pr-1 text-xs font-medium text-slate-800 sm:text-sm">
            <option value="">All statuses</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        )}
      </div>
      {filter === 'History' && visibleBookings.length > 0 && (
        <div
          className={`flex min-h-11 items-center justify-between gap-3 border-b border-slate-200 px-3.5 sm:px-[1.125rem] ${
            activeSelectedIds.length > 0 ? 'bg-amber-50' : 'bg-slate-50/70'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleAll}
              aria-pressed={allSelected}
              className="inline-flex items-center gap-2 rounded-md py-1 text-xs font-semibold text-slate-700 hover:text-slate-950"
            >
              {allSelected
                ? <CheckSquare size={18} className="text-amber-600" aria-hidden="true" />
                : <Square size={18} className="text-slate-400" aria-hidden="true" />}
              {activeSelectedIds.length > 0 ? `${activeSelectedIds.length} selected` : 'Select all'}
            </button>
            {activeSelectedIds.length > 0 ? (
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="text-xs font-medium text-slate-500 hover:text-slate-800 hover:underline"
              >
                Clear
              </button>
            ) : (
              <span className="text-xs text-slate-500">
                {visibleBookings.length} {visibleBookings.length === 1 ? 'record' : 'records'}
              </span>
            )}
          </div>
          {activeSelectedIds.length > 0 && (
            <button
              type="button"
              onClick={confirmDeleteSelected}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
            >
              <Trash2 size={14} aria-hidden="true" />
              Delete ({activeSelectedIds.length})
            </button>
          )}
        </div>
      )}
      {visibleBookings.length ? (
        <ul className="divide-y divide-slate-200">
          {visibleBookings.map(booking => (
            <AppointmentRow
              key={booking.appointment.id}
              booking={booking}
              open={setDialog}
              selectable={filter === 'History'}
              selected={selectedIds.has(booking.appointment.id)}
              onToggleSelect={() => toggleOne(booking.appointment.id)}
            />
          ))}
        </ul>
      ) : (
        <div className="px-4 py-12 text-center" role="status">
          <CalendarDays size={36} className="mx-auto mb-3 text-slate-400" aria-hidden="true" />
          {filteringHistory ? (
            <>
              <h2>No {historyStatus} appointments</h2>
              <button type="button" onClick={() => setHistoryStatus('')} className="mt-2 font-medium text-amber-800 hover:underline">
                Show full history
              </button>
            </>
          ) : (
            <>
              <h2>{filter === 'History' ? 'No appointment history' : 'No active appointments'}</h2>
              <p className="mt-1 text-slate-600">
                {filter === 'History' ? 'Completed and cancelled appointments will appear here.' : 'Book an appointment to choose your barber and time.'}
              </p>
            </>
          )}
        </div>
      )}
      {selected && (dialog?.kind === 'details' || selected.feedback) && <DetailsDialog booking={selected} close={close} />}
      {selected && dialog?.kind === 'feedback' && selected.appointment.status === 'completed' && !selected.feedback && (
        <FeedbackDialog booking={selected} close={close} />
      )}
    </section>
  );
}
