import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import { Eye, Trash2 } from 'lucide-react';
import { useFeedback } from '../../components/ActionFeedback';
import { BookingMenu } from '../../components/BookingMenu';
import { useApp } from '../../data/store';
import type { ScheduleContext } from './BarberScheduleLayout';
import { getAppointmentStatusBadgeClass, getAppointmentStatusLabel, isArchivedAppointment } from '../../lib/appointmentStatus';
import { formatDisplayDate, inputValueToTimeLabel, parseTimeLabel } from '../../lib/bookingConstants';
import { appointmentFilters, getScheduleStatus } from './scheduleStatus';
import { AppointmentDetailsDialog } from './AppointmentDetailsDialog';

function displayTime(time: string) {
  return /^\d{1,2}:\d{2}(?::\d{2})?$/.test(time) ? inputValueToTimeLabel(time) : time;
}

export function ScheduleStatusPage() {
  const { status } = useParams();
  const { key: locationKey } = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const { users, services, loading, deleteAppointments } = useApp();
  const { confirmAction } = useFeedback();
  const { shopAppointments } = useOutletContext<ScheduleContext>();
  const group = getScheduleStatus(status);
  const requestedBooking = searchParams.get('booking');
  useEffect(() => { setDetailsId(null); }, [locationKey]);
  useEffect(() => {
    if (requestedBooking) setDetailsId(requestedBooking);
  }, [requestedBooking]);
  if (status === 'upcoming') return <Navigate to="/provider/appointments/active" replace />;
  if (!group) return <Navigate to="/provider/appointments/pending" replace />;

  const order = group.id === 'all' || group.id === 'completed' || group.id === 'cancelled' ? -1 : 1;
  const rows = shopAppointments
    .filter(appointment => group.matches(appointment.status))
    .sort((a, b) => order * (
      a.date.localeCompare(b.date) ||
      (parseTimeLabel(displayTime(a.time)) ?? 0) - (parseTimeLabel(displayTime(b.time)) ?? 0)
    ));
  const selected = rows.find(appointment => appointment.id === detailsId);

  function closeDetails() {
    setDetailsId(null);
    if (requestedBooking) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('booking');
      setSearchParams(nextParams, { replace: true });
    }
  }

  return (
    <section className="admin-panel text-slate-900" aria-label={`${group.label} appointments list`}>
      {selected && <AppointmentDetailsDialog appointment={selected} close={closeDetails} />}
      <div className="user-nav barber-appointment-tabs">
        <nav aria-label="Appointment status">
          {appointmentFilters.map(item => (
            <Link key={item.id} to={`/provider/appointments/${item.id}`}
              aria-current={group.id === item.id ? 'page' : undefined}>{item.label}</Link>
          ))}
        </nav>
      </div>
      <p className="border-b border-slate-200 px-4 py-3 text-sm text-slate-600">
        {rows.length} {group.id === 'active' && 'active '}{rows.length === 1 ? 'appointment' : 'appointments'}
      </p>
      {rows.length === 0 ? (
        <p className="p-6 text-center text-sm text-slate-600" role="status">
          {loading ? 'Loading appointments…' :
            group.id === 'all' ? 'No appointments yet.' : `No ${group.label.toLowerCase()} appointments.`}
        </p>
      ) : (
        <ul className="divide-y divide-slate-100 px-4">
          {rows.map(appointment => {
            const client = users.find(user => user.id === appointment.ownerId)?.name || 'Client';
            const service = services.find(item => item.id === appointment.serviceId)?.name || 'Service unavailable';
            return (
              <li key={appointment.id} className="relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:gap-4 sm:py-5">
                <span className="col-span-2 min-w-0 [overflow-wrap:anywhere] sm:col-span-1 sm:pl-2">
                  <strong className="block">{client}</strong>
                  <span className="block text-sm text-slate-700">{service}</span>
                  <span className="mt-1 block text-xs text-slate-600">
                    <time dateTime={appointment.date}>{formatDisplayDate(appointment.date)}</time>
                    {' · '}{displayTime(appointment.time)}
                  </span>
                </span>
                <span className={`justify-self-start rounded-full px-2 py-1 text-center text-xs font-medium sm:justify-self-center ${getAppointmentStatusBadgeClass(appointment.status)}`}>
                  {getAppointmentStatusLabel(appointment.status)}
                </span>
                <div className="grid grid-flow-col items-center justify-self-end gap-2 sm:grid-cols-[auto_2.625rem]">
                  <button type="button" aria-haspopup="dialog" aria-label={`View Details for ${client}`}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-lg text-xs font-semibold text-amber-800 after:absolute after:inset-0 hover:underline"
                    onClick={() => setDetailsId(appointment.id)}>
                    <Eye size={15} aria-hidden="true" /> View Details
                  </button>
                  {isArchivedAppointment(appointment.status) && (
                    <BookingMenu client={client}>{closeMenu => (
                      <button type="button" className="booking-delete" onClick={() => {
                        closeMenu();
                        confirmAction({
                          title: 'Delete appointment?',
                          message: `This will permanently delete the appointment for ${client} on ${formatDisplayDate(appointment.date)} at ${displayTime(appointment.time)}.`,
                          label: 'Delete appointment',
                          success: 'Appointment deleted.',
                          action: () => deleteAppointments([appointment.id])
                        });
                      }}>
                        <Trash2 aria-hidden="true" />Delete
                      </button>
                    )}</BookingMenu>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
