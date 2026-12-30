import { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, useLocation, useParams } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { useApp } from '../../data/store';
import { resolveProviderBarber } from '../../data/supabaseApi';
import { getAppointmentStatusBadgeClass, getAppointmentStatusLabel } from '../../lib/appointmentStatus';
import { formatDisplayDate, inputValueToTimeLabel, parseTimeLabel } from '../../lib/bookingConstants';
import { appointmentFilters, getScheduleStatus } from './scheduleStatus';
import { AppointmentDetailsDialog } from './AppointmentDetailsDialog';

function displayTime(time: string) {
  return /^\d{1,2}:\d{2}(?::\d{2})?$/.test(time) ? inputValueToTimeLabel(time) : time;
}

const rowClass = 'group flex w-full flex-wrap items-center justify-between gap-3 rounded-lg p-2 text-left hover:bg-amber-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-500';

export function ScheduleStatusPage() {
  const { status } = useParams();
  const { key: locationKey } = useLocation();
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const { currentUser, barbers, appointments, users, services, loading } = useApp();
  const group = getScheduleStatus(status);
  useEffect(() => { setDetailsId(null); }, [locationKey]);
  if (!group) return <Navigate to="/provider/appointments/pending" replace />;

  const barber = resolveProviderBarber(currentUser, barbers);
  const order = group.id === 'pending' || group.id === 'upcoming' ? 1 : -1;
  const rows = appointments
    .filter(appointment => appointment.barberId === barber?.id && group.matches(appointment.status))
    .sort((a, b) => order * (
      a.date.localeCompare(b.date) ||
      (parseTimeLabel(displayTime(a.time)) ?? 0) - (parseTimeLabel(displayTime(b.time)) ?? 0)
    ));
  const completedDetails = rows.find(appointment => appointment.id === detailsId && appointment.status === 'completed');

  return (
    <section className="admin-panel text-slate-900" aria-label={`${group.label} appointments list`}>
      {completedDetails && <AppointmentDetailsDialog appointment={completedDetails} close={() => setDetailsId(null)} />}
      <div className="user-nav">
        <nav aria-label="Appointment status">
          {appointmentFilters.map(item => (
            <NavLink key={item.id} to={`/provider/appointments/${item.id}`}>{item.label}</NavLink>
          ))}
        </nav>
      </div>
      <p className="border-b border-slate-200 px-4 py-3 text-sm text-slate-600">
        {rows.length} {rows.length === 1 ? 'appointment' : 'appointments'}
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
            const row = (
              <>
                <span className="min-w-0 [overflow-wrap:anywhere]">
                  <strong className="block">{client}</strong>
                  <span className="block text-sm text-slate-700">{service}</span>
                  <span className="mt-1 block text-xs text-slate-600">
                    <time dateTime={appointment.date}>{formatDisplayDate(appointment.date)}</time>
                    {' · '}{displayTime(appointment.time)}
                  </span>
                </span>
                <span className="flex flex-wrap items-center gap-2 text-xs">
                  <span className={`rounded-full px-2 py-1 font-medium ${getAppointmentStatusBadgeClass(appointment.status)}`}>
                    {getAppointmentStatusLabel(appointment.status)}
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-800 group-hover:underline">
                    View Details <ArrowUpRight size={14} aria-hidden="true" />
                  </span>
                </span>
              </>
            );
            return (
              <li key={appointment.id} className="py-3">
                {appointment.status === 'completed' ? (
                  <button type="button" className={rowClass} aria-haspopup="dialog"
                    onClick={() => setDetailsId(appointment.id)}>
                    {row}
                  </button>
                ) : (
                  <Link to={`/provider/appointment/${appointment.id}`} state={{ scheduleStatus: group.id }} className={rowClass}>
                    {row}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
