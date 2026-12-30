import { useState, useEffect } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ClockIcon } from 'lucide-react';
import { AppointmentHistory } from '../../components/AppointmentHistory';
import { useApp } from '../../data/store';
import type { ScheduleContext } from './BarberScheduleLayout';
import { getAppointmentCompletionDate, isActiveAppointment } from '../../lib/appointmentStatus';
import { AppointmentSchedule } from './AppointmentSchedule';
import { activeStatuses } from './scheduleStatus';

function ScheduleClock() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="inline-flex items-center gap-2 font-medium text-slate-600">
      <ClockIcon className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
      <span className="sr-only">Current time</span>
      <time className="tabular-nums" dateTime={now.toISOString()}>{now.toLocaleTimeString()}</time>
    </div>
  );
}

export function ProviderDashboard() {
  const { services } = useApp();
  const { today, barber, shopAppointments: providerAppointments } = useOutletContext<ScheduleContext>();

  const activeAppointments = providerAppointments.filter(appointment => isActiveAppointment(appointment.status));
  const todayAppointments = providerAppointments.filter(appointment => appointment.date === today);
  const completedToday = providerAppointments.filter(appointment => getAppointmentCompletionDate(appointment) === today);
  const totalToday = new Set([...todayAppointments, ...completedToday].map(appointment => appointment.id)).size;
  const income = completedToday
    .reduce((total, appointment) => total + (services.find(service => service.id === appointment.serviceId)?.price ?? 0), 0);
  const dailySummary = [
    { label: 'Total', value: totalToday, color: 'text-slate-900' },
    { label: 'Checked in', value: todayAppointments.filter(appointment => appointment.status === 'checked-in').length, color: 'text-blue-700' },
    { label: 'Completed', value: completedToday.length, color: 'text-emerald-700' },
    { label: 'Income', value: `₱${income.toLocaleString('en-PH')}`, color: 'text-green-700' }
  ];

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="admin-home min-w-0 space-y-4">
      <div className="admin-panel admin-dashboard-tools">
        <nav aria-labelledby="active-appointments-heading">
          <header className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="active-appointments-heading">Active appointments</h2>
            <Link to="/provider/appointments/active" className="text-xs text-amber-800 hover:underline">
              View all ({activeAppointments.length})
            </Link>
          </header>
          <div className="grid grid-cols-3 gap-1 sm:gap-2">
            {activeStatuses.map(({ id, label, matches, color }) => (
              <Link key={id} to={`/provider/appointments/${id}`}
                className="flex-col justify-center bg-slate-50 px-1 py-3 text-center hover:bg-amber-50">
                <span className="text-xs font-medium text-slate-700 sm:text-sm">{label}</span>
                <span className={`text-xl font-bold tabular-nums ${color}`}>
                  {activeAppointments.filter(appointment => matches(appointment.status)).length}
                </span>
              </Link>
            ))}
          </div>
        </nav>
        <AppointmentHistory role="provider" />
      </div>

      <section className="admin-panel p-4" aria-labelledby="schedule-summary-title">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="schedule-summary-title">Today’s summary</h2>
          <ScheduleClock />
        </div>
        <dl aria-live="polite" className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {dailySummary.map(({ label, value, color }) => (
            <div key={label} className="min-w-0 rounded-lg bg-slate-50 px-2 py-2.5 sm:px-3">
              <dt className="text-xs font-medium text-slate-600">{label}</dt>
              <dd className={`mt-0.5 break-words text-base font-bold tabular-nums ${color}`}>{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <AppointmentSchedule appointments={activeAppointments} barber={barber.name} today={today} />
    </motion.div>
  );
}
