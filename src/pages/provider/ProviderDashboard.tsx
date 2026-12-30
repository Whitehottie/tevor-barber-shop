import { useState, useEffect } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ClockIcon, ChevronRight } from 'lucide-react';
import { useApp } from '../../data/store';
import type { ScheduleContext } from './BarberScheduleLayout';
import { getAppointmentCompletionDate } from '../../lib/appointmentStatus';
import { AppointmentSchedule } from './AppointmentSchedule';
import { scheduleStatuses } from './scheduleStatus';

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
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="min-w-0 space-y-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2>Appointment totals</h2>
        <p className="text-sm text-slate-600">All dates</p>
      </div>
      <nav className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="Appointments by status">
        {scheduleStatuses.map(({ id, label, matches, color }) => (
          <Link key={id} to={`/provider/appointments/${id}`}
            className="admin-panel flex flex-wrap items-center justify-between gap-1 p-3 text-left transition hover:border-amber-400 hover:bg-amber-50 sm:p-4">
            <span className="text-sm font-medium text-slate-700">{label}</span>
            <span className="inline-flex items-center gap-1">
              <span className={`text-2xl font-bold tabular-nums ${color}`}>
                {providerAppointments.filter(appointment => matches(appointment.status)).length}
              </span>
              <ChevronRight aria-hidden="true" size={16} className="shrink-0 text-slate-500" />
            </span>
          </Link>
        ))}
      </nav>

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

      <AppointmentSchedule appointments={providerAppointments} barber={barber.name} today={today} />
    </motion.div>
  );
}
