import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useApp } from '../../data/store';
import { compareAppointmentsByDateTime, isActiveAppointment } from '../../lib/appointmentStatus';
import { ArrowRight, Calendar, CalendarPlus, Clock, Scissors } from 'lucide-react';
import { ReceiptButton } from './BookingReceipt';

export function ClientDashboard() {
  const { currentUser, appointments, services, barbers } = useApp();
  const upcomingAppointments = appointments
    .filter((a) => a.ownerId === currentUser?.id && isActiveAppointment(a.status))
    .sort(compareAppointmentsByDateTime);
  const [next] = upcomingAppointments;
  const nextDate = next && new Date(`${next.date}T12:00:00`);
  const service = next && services.find((s) => s.id === next.serviceId);
  const barber = next && barbers.find((b) => b.id === next.barberId);
  const name = currentUser?.name.trim();

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="admin-dashboard [overflow-wrap:anywhere]">
      <div className="grid gap-[var(--admin-gap)] min-[880px]:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,2fr)_minmax(20rem,1fr)]">
        <section className="admin-panel flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-900">
              <Scissors aria-hidden="true" />
            </span>
            <div className="min-w-0 space-y-1">
              <h2>{name ? `Welcome, ${name}!` : 'Welcome!'}</h2>
              <p className="text-slate-600">
                {next ? 'You already have an active appointment.' : 'Choose a barber and time.'}
              </p>
            </div>
          </div>
          {!next && (
            <Link
              to="/client/book"
              className="inline-flex min-h-[var(--admin-control)] shrink-0 items-center justify-center gap-2 rounded-lg bg-[var(--admin-gold)] px-4 py-2 font-semibold hover:bg-amber-500">
              <CalendarPlus size={18} aria-hidden="true" />
              Book Appointment
            </Link>
          )}
        </section>

        <Link to="/client/appointments"
          className="admin-panel group flex items-center gap-3 p-4 hover:border-amber-400 xl:gap-4 xl:px-5">
          <span className="grid h-12 min-w-12 shrink-0 place-items-center rounded-xl bg-amber-100 px-2 text-2xl font-bold tabular-nums text-amber-900">
            {upcomingAppointments.length}
          </span>
          <div className="space-y-1">
            <h2>My Appointments</h2>
            <span className="flex items-center gap-1.5 font-medium text-amber-800 group-hover:underline">
              View All <ArrowRight size={16} aria-hidden="true" />
            </span>
          </div>
        </Link>
      </div>

      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex items-center justify-between gap-2 border-b border-gray-200 bg-gray-50 p-4 sm:px-5">
          <h2>Next Appointment</h2>
          <Link to="/client/appointments" className="shrink-0 font-medium text-amber-800 hover:underline">
            View All
          </Link>
        </div>
        <div className="p-4 sm:p-5">
          {nextDate ? (
            <div className="flex flex-wrap items-center gap-4">
              <time dateTime={next.date} className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-amber-100 font-bold text-amber-900">
                <span className="text-xs uppercase">{nextDate.toLocaleDateString('en-US', { month: 'short' })}</span>
                <span className="text-xl leading-none">{nextDate.getDate()}</span>
              </time>
              <div className="min-w-0 flex-1 basis-40 space-y-1">
                <h3 className="font-semibold">{service?.name || 'Appointment'}</h3>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-600">
                  {barber && <p>with {barber.name}</p>}
                  <span className="inline-flex items-center gap-1.5">
                    <Clock size={15} aria-hidden="true" />{next.time}
                  </span>
                </div>
              </div>
              <ReceiptButton key={next.id} id={next.id} />
            </div>
          ) : (
            <div className="py-8 text-center text-gray-500">
              <Calendar className="mx-auto mb-3 h-12 w-12 text-gray-300" aria-hidden="true" />
              <p>No upcoming appointments.</p>
              <Link to="/client/book" className="mt-2 inline-block font-medium text-amber-800 hover:underline">
                Book one now
              </Link>
            </div>
          )}
        </div>
      </section>
    </motion.div>
  );
}
