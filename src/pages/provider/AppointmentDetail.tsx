import { useId } from 'react';
import { useOutletContext, useParams } from 'react-router-dom';
import type { ScheduleContext } from './BarberScheduleLayout';
import { CalendarDays, UserIcon } from 'lucide-react';
import { useFeedback } from '../../components/ActionFeedback';
import { useApp } from '../../data/store';
import type { Appointment } from '../../data/types';
import { getLocalDateString } from '../../lib/bookingConstants';
import {
  canBarberCheckIn,
  formatQueueNumber,
  getAppointmentStatusBadgeClass,
  getAppointmentStatusLabel,
  needsBarberConfirmation
} from '../../lib/appointmentStatus';
import { bookingDate, bookingTime } from '../admin/dashboardUtils';

export function AppointmentDetail() {
  const { id } = useParams<{ id: string }>();
  const { loading } = useApp();
  const { shopAppointments } = useOutletContext<ScheduleContext>();
  const appointment = shopAppointments.find(item => item.id === id);

  if (!appointment) {
    return (
      <p className="admin-panel p-5 text-center text-slate-600" role="status">
        {loading ? 'Loading appointment…' : 'Appointment not found.'}
      </p>
    );
  }

  return <div className="admin-panel"><AppointmentDetailsCard appointment={appointment} /></div>;
}

export function AppointmentDetailsCard({ appointment, onAction }: { appointment: Appointment; onAction?: () => void }) {
  const { appointmentFeedback } = useApp();
  const review = appointmentFeedback.find(item => item.appointmentId === appointment.id);
  return <>
    <AppointmentInformation appointment={appointment} onAction={onAction} />
    {review && <section className="border-t border-slate-200 p-4 sm:p-5">
      <h2>Client feedback <span className="ml-2 text-amber-800">★ {review.rating}/5</span></h2>
      {review.comment && <p className="mt-2 whitespace-pre-wrap break-words text-slate-700">{review.comment}</p>}
    </section>}
  </>;
}

function AppointmentInformation({ appointment, onAction }: { appointment: Appointment; onAction?: () => void }) {
  const { run, confirmAction } = useFeedback();
  const { users, services, updateAppointment, recordAppointmentCompletedToday } = useApp();
  const clientHeading = useId();
  const summaryHeading = useId();
  const owner = users.find(user => user.id === appointment.ownerId);
  const service = services.find(item => item.id === appointment.serviceId);
  const { status, date, time, notes, completedAt } = appointment;
  const action = needsBarberConfirmation(status)
    ? { label: 'Confirm', status: 'confirmed' as const, message: 'Appointment confirmed.' }
    : canBarberCheckIn(status)
      ? { label: 'Check in', status: 'checked-in' as const, message: 'Client checked in.' }
      : status === 'checked-in'
        ? { label: 'Done Session', status: 'completed' as const, message: 'Appointment completed.' }
        : null;
  const fields = 'grid grid-cols-[6rem_minmax(0,1fr)] items-baseline gap-x-3 gap-y-2.5 self-start [&>dt]:text-slate-600 [&>dd]:font-medium';
  const column = 'min-w-0 p-4 sm:p-5 md:row-span-2 md:grid md:grid-rows-subgrid';

  return (
    <div className="grid divide-y divide-slate-200 [overflow-wrap:anywhere] md:grid-cols-2 md:divide-x md:divide-y-0">
      <section className={column} aria-labelledby={clientHeading}>
        <div className="mb-3 flex min-h-9 items-center gap-2">
          <UserIcon size={18} className="shrink-0 text-amber-700" aria-hidden="true" />
          <h2 id={clientHeading}>Client Information</h2>
        </div>
        <dl className={fields}>
          <dt>Name</dt>
          <dd>{owner?.name || 'Unavailable'}</dd>
          <dt>Phone</dt>
          <dd>{owner?.phone || 'Unavailable'}</dd>
          <dt>Email</dt>
          <dd>{owner?.email || 'Unavailable'}</dd>
        </dl>
      </section>

      <section className={column} aria-labelledby={summaryHeading}>
        <div className="mb-3 flex min-h-9 flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarDays size={18} className="shrink-0 text-amber-700" aria-hidden="true" />
            <h2 id={summaryHeading}>Appointment Summary</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${getAppointmentStatusBadgeClass(status)}`}>
              {getAppointmentStatusLabel(status)}
            </span>
            {action && (
              <button type="button" className="booking-primary min-h-9 px-3"
                onClick={() => {
                  onAction?.();
                  void run(() => updateAppointment(appointment.id, { status: action.status }), action.message);
                }}>
                {action.label}
              </button>
            )}
          </div>
        </div>
        <dl className={fields}>
          <dt>Queue no.</dt>
          <dd>
            <span className="inline-flex items-center rounded-md border border-amber-300 bg-amber-100 px-2.5 py-0.5 font-mono text-base font-bold tabular-nums tracking-wider text-amber-950">
              {formatQueueNumber(appointment.queueNumber)}
            </span>
          </dd>
          <dt>Date &amp; time</dt>
          <dd><time dateTime={date}>{bookingDate(date)}</time> · {bookingTime(time)}</dd>
          <dt>Service</dt>
          <dd>{service?.name || 'Unavailable'}</dd>
          {status === 'completed' && (
            <>
              <dt>Completed on</dt>
              <dd>
                {completedAt ? (
                  <time dateTime={completedAt}>{bookingDate(getLocalDateString(new Date(completedAt)))}</time>
                ) : (
                  <>
                    <span className="block">Date not recorded</span>
                    <button type="button" className="mt-1 rounded-md text-left text-sm font-semibold text-amber-800 hover:underline"
                      onClick={() => confirmAction({
                        title: 'Record as completed today?',
                        message: 'Confirm this session was completed today. Its service price will be included in today’s income.',
                        label: 'Record completion date',
                        action: () => recordAppointmentCompletedToday(appointment.id),
                        success: 'Completion date recorded.'
                      })}>
                      Record as completed today
                    </button>
                  </>
                )}
              </dd>
            </>
          )}
          {notes?.trim() && (
            <>
              <dt>Client notes</dt>
              <dd className="whitespace-pre-wrap">{notes}</dd>
            </>
          )}
        </dl>
      </section>
    </div>
  );
}
