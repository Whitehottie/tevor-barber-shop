import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarDays, Clock, Eye, MessageSquare, Star, UserRound } from 'lucide-react';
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

function AppointmentRow({ booking, open }: { booking: ClientBooking; open: (dialog: OpenDialog) => void }) {
  const { cancelAppointment } = useApp();
  const { confirmAction } = useFeedback();
  const { appointment, service, barber, feedback } = booking;
  const { id, date, status, time } = appointment;
  const day = new Date(`${date}T12:00:00`);
  const canRate = status === 'completed' && !feedback;

  return (
    <li className="client-visit">
      <time dateTime={date} aria-label={bookingDate(date)}
        className="w-14 overflow-hidden rounded-lg border border-slate-200 bg-white text-center font-bold">
        <span className="block bg-amber-100 py-1 text-xs uppercase tracking-wide text-amber-950">
          {day.toLocaleDateString('en-US', { month: 'short' })}
        </span>
        <span className="block py-1 text-xl leading-6">{day.getDate()}</span>
      </time>
      <div className="visit-service min-w-0">
        <h2>{service?.name || 'Appointment'}</h2>
        <p className="mt-1 flex items-center gap-1.5 text-slate-600">
          <UserRound size={15} aria-hidden="true" className="shrink-0" />
          {barber?.name || 'Barber unavailable'}
        </p>
      </div>
      <div className="visit-time">
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <Clock size={15} aria-hidden="true" className="text-slate-500" />{bookingTime(time)}
        </span>
        {service && <span className="text-slate-600">{service.duration} min</span>}
      </div>
      <div className="visit-status flex flex-col items-start">
        <BookingStatus status={status} />
        {status !== 'cancelled' && <ReceiptButton id={id} />}
      </div>
      <div className="visit-actions">
        <button type="button" aria-haspopup="dialog" onClick={() => open({ id, kind: 'details' })}
          className="border-slate-300 text-slate-800 hover:bg-slate-50">
          <Eye size={16} aria-hidden="true" />View Details
        </button>
        {canRate && (
          <button type="button" aria-haspopup="dialog" onClick={() => open({ id, kind: 'feedback' })}
            className="border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100">
            <MessageSquare size={16} aria-hidden="true" />Leave feedback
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
            Cancel appointment
          </button>
        )}
        {feedback && (
          <span className="inline-flex items-center justify-center gap-1.5 font-medium text-slate-600">
            <Star size={16} aria-hidden="true" className="fill-amber-400 text-amber-500" />
            Your rating {feedback.rating}/5
          </span>
        )}
      </div>
    </li>
  );
}

export function MyAppointments() {
  const { currentUser, appointments, services, barbers, appointmentFeedback } = useApp();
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
            className="ml-auto min-h-10 cursor-pointer rounded-lg border border-slate-300 bg-white pl-3 text-sm font-medium text-slate-800">
            <option value="">All statuses</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        )}
      </div>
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
