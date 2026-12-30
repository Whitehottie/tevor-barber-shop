import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarDays, Clock, Eye, MessageSquare, Star, Trash2, UserRound } from 'lucide-react';
import { useFeedback } from '../../components/ActionFeedback';
import { useApp } from '../../data/store';
import { canClientCancel, formatQueueNumber, isArchivedAppointment } from '../../lib/appointmentStatus';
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

function AppointmentRow({ booking, open }: { booking: ClientBooking; open: (dialog: OpenDialog) => void }) {
  const { cancelAppointment, removeAppointmentsFromHistory } = useApp();
  const { confirmAction } = useFeedback();
  const { appointment, service, barber, feedback } = booking;
  const { id, date, status, time, queueNumber } = appointment;
  const day = new Date(`${date}T12:00:00`);
  const archived = isArchivedAppointment(status);
  const canRate = status === 'completed' && !feedback;
  const hasQueue = queueNumber != null && Number.isInteger(queueNumber) && queueNumber > 0;

  return (
    <li className="client-visit">
      <div className="visit-status">
        <BookingStatus status={status} />
        {hasQueue && (
          <span className="visit-queue font-mono text-xs font-bold tabular-nums tracking-wide text-amber-900 bg-amber-50 border border-amber-200 rounded-md px-1.5 py-0.5">
            {formatQueueNumber(queueNumber)}
          </span>
        )}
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
            className="visit-btn-receipt border-amber-200 bg-amber-50/70 text-amber-900 hover:bg-amber-100"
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
        {archived && (
          <button
            type="button"
            aria-label="Remove from history"
            title="Remove from history"
            className="visit-btn-remove border-red-200 text-red-600 hover:bg-red-50"
            onClick={() => confirmAction({
              title: 'Remove from history?',
              message: `Remove your ${service?.name || 'appointment'} on ${bookingDate(date)} at ${bookingTime(time)} from your history? The barber and shop owner can still view the record.`,
              cancelLabel: 'Keep',
              label: 'Remove',
              action: () => removeAppointmentsFromHistory([id]),
              success: 'Removed from your history.'
            })}
          >
            <Trash2 size={14} aria-hidden="true" />
          </button>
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
  const selected = dialog && visibleBookings.find(item => item.appointment.id === dialog.id);
  const close = () => setDialog(null);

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
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-3.5 py-2 sm:px-4">
          <span className="text-xs font-medium text-slate-500">
            {visibleBookings.length} {filteringHistory ? historyStatus : 'past'}{' '}
            {visibleBookings.length === 1 ? 'record' : 'records'}
          </span>
          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
            onClick={() => {
              const ids = visibleBookings.map(item => item.appointment.id);
              const label = `${ids.length} ${ids.length === 1 ? 'appointment' : 'appointments'}`;
              confirmAction({
                title: filteringHistory ? `Clear ${historyStatus} history?` : 'Clear appointment history?',
                message: `Remove ${label} from your history? The barber and shop owner can still view the records.`,
                cancelLabel: 'Keep history',
                label: 'Clear history',
                action: () => removeAppointmentsFromHistory(ids),
                success: `Removed ${label} from your history.`
              });
            }}
          >
            <Trash2 size={13} aria-hidden="true" />
            {filteringHistory ? `Clear ${historyStatus}` : 'Clear history'}
          </button>
        </div>
      )}
      {visibleBookings.length ? (
        <ul className="divide-y divide-slate-200">
          {visibleBookings.map(booking => (
            <AppointmentRow key={booking.appointment.id} booking={booking} open={setDialog} />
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
