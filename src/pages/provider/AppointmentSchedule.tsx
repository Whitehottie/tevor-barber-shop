import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, CalendarDays, CalendarIcon, CircleX, Trash2 } from 'lucide-react';
import { useFeedback } from '../../components/ActionFeedback';
import { BookingMenu } from '../../components/BookingMenu';
import { RescheduleDialog } from '../../components/RescheduleDialog';
import { useApp } from '../../data/store';
import type { Appointment } from '../../data/types';
import { canBarberCheckIn, isArchivedAppointment, needsBarberConfirmation } from '../../lib/appointmentStatus';
import { formatDisplayDate, parseTimeLabel } from '../../lib/bookingConstants';
import { BookingCells } from '../admin/BookingCells';
import { bookingDate, bookingTime } from '../admin/dashboardUtils';
import { AppointmentDetailsDialog } from './AppointmentDetailsDialog';
import '../admin/appointments.css';

export function AppointmentSchedule({ appointments, barber, today }: {
  appointments: Appointment[];
  barber: string;
  today: string;
}) {
  const { users, services, loading, updateAppointment, cancelAppointment, deleteAppointments } = useApp();
  const { confirmAction, run } = useFeedback();
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const rescheduling = appointments.find(appointment => appointment.id === rescheduleId);
  const completedDetails = appointments.find(appointment => appointment.id === detailsId && appointment.status === 'completed');
  const days = useMemo(() => {
    const byDate = new Map<string, Appointment[]>();
    for (const appointment of appointments) {
      const day = byDate.get(appointment.date);
      if (day) day.push(appointment);
      else byDate.set(appointment.date, [appointment]);
    }

    return [...byDate].sort(([a], [b]) => {
      if (a < today && b < today) return b.localeCompare(a);
      if (a < today) return 1;
      if (b < today) return -1;
      return a.localeCompare(b);
    }).map(([date, rows]) => ({
      date,
      rows: rows.sort((a, b) =>
        (parseTimeLabel(bookingTime(a.time)) ?? Number.MAX_SAFE_INTEGER) -
        (parseTimeLabel(bookingTime(b.time)) ?? Number.MAX_SAFE_INTEGER)
      )
    }));
  }, [appointments, today]);
  const clients = new Map(users.map(user => [user.id, user.name.trim()]));
  const serviceNames = new Map(services.map(service => [service.id, service.name]));

  function confirmCancel(appointment: Appointment, client: string) {
    confirmAction({
      title: 'Cancel appointment?',
      message: `Cancel the appointment for ${client} on ${bookingDate(appointment.date)} at ${bookingTime(appointment.time)}?`,
      cancelLabel: 'Keep appointment',
      label: 'Cancel appointment',
      action: () => cancelAppointment(appointment.id),
      success: 'Appointment cancelled.'
    });
  }

  function confirmDelete(appointment: Appointment, client: string) {
    confirmAction({
      title: 'Delete appointment?',
      message: `This will permanently delete the appointment for ${client} on ${bookingDate(appointment.date)}.`,
      label: 'Delete appointment',
      success: 'Appointment deleted.',
      action: () => deleteAppointments([appointment.id])
    });
  }

  return (
    <section className="admin-panel appointment-schedule p-4" aria-labelledby="schedule-appointments-title">
      <h2 id="schedule-appointments-title" className="mb-3">Appointments</h2>
      {rescheduling && <RescheduleDialog booking={rescheduling} close={() => setRescheduleId(null)} />}
      {completedDetails && <AppointmentDetailsDialog appointment={completedDetails} close={() => setDetailsId(null)} />}
      {days.length > 0 ? (
        <div className="booking-list">
          <table aria-labelledby="schedule-appointments-title">
            <thead>
              <tr>
                <th scope="col">Client</th>
                <th scope="col">Time</th>
                <th scope="col">Service</th>
                <th scope="col">Barber</th>
                <th scope="col">Status</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            {days.map(({ date, rows }) => (
              <tbody key={date}>
                <tr className="schedule-date-row">
                  <th scope="rowgroup" colSpan={6}>
                    {date === today && <span className="mr-2 text-amber-800">Today</span>}
                    <time dateTime={date}>{formatDisplayDate(date)}</time>
                  </th>
                </tr>
                {rows.map(appointment => {
                  const client = clients.get(appointment.ownerId) || 'Client';
                  const service = serviceNames.get(appointment.serviceId) || 'Service unavailable';
                  const { id, status } = appointment;
                  const pending = needsBarberConfirmation(status);
                  const canCheckIn = canBarberCheckIn(status);
                  const archived = isArchivedAppointment(status);
                  const primary = pending
                    ? { label: 'Confirm', status: 'confirmed' as const, message: 'Appointment confirmed.' }
                    : canCheckIn
                      ? { label: 'Check in', status: 'checked-in' as const, message: 'Client checked in.' }
                      : status === 'checked-in'
                        ? { label: 'Done Session', status: 'completed' as const, message: 'Appointment completed.' }
                        : null;

                  return (
                    <tr key={id}>
                      <BookingCells booking={{ ...appointment, client, service, barber }} showDate={false} />
                      <td>
                        <div className="booking-actions">
                          {primary && (
                            <button type="button" className="booking-primary"
                              onClick={() => run(() => updateAppointment(id, { status: primary.status }), primary.message)}>
                              {primary.label}
                            </button>
                          )}
                          <BookingMenu client={client}>{closeMenu => (
                            <>
                              {status === 'completed' ? (
                                <button type="button" aria-haspopup="dialog" onClick={() => {
                                  closeMenu();
                                  setDetailsId(id);
                                }}>
                                  <ArrowUpRight aria-hidden="true" />View Details
                                </button>
                              ) : (
                                <Link to={`/provider/appointment/${id}`} onClick={closeMenu}>
                                  <ArrowUpRight aria-hidden="true" />View Details
                                </Link>
                              )}
                              {(pending || canCheckIn) && (
                                <>
                                  <button type="button" onClick={() => {
                                    closeMenu();
                                    setRescheduleId(id);
                                  }}>
                                    <CalendarDays aria-hidden="true" />Reschedule
                                  </button>
                                  <button type="button" onClick={() => {
                                    closeMenu();
                                    confirmCancel(appointment, client);
                                  }}>
                                    <CircleX aria-hidden="true" />Cancel
                                  </button>
                                </>
                              )}
                              {archived && (
                                <button type="button" className="booking-delete" onClick={() => {
                                  closeMenu();
                                  confirmDelete(appointment, client);
                                }}>
                                  <Trash2 aria-hidden="true" />Delete
                                </button>
                              )}
                            </>
                          )}</BookingMenu>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            ))}
          </table>
        </div>
      ) : (
        <div className="px-4 py-7 text-center text-slate-600" role="status">
          <CalendarIcon aria-hidden="true" className="mx-auto mb-3 h-8 w-8 text-slate-300" />
          {loading ? 'Loading appointments…' : 'No appointments yet.'}
        </div>
      )}
    </section>
  );
}
