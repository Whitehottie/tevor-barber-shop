import { Link, useOutletContext } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { useApp } from '../data/store';
import type { AdminContext } from '../pages/admin/dashboardUtils';

const historyLinks = [
  { status: 'completed', label: 'Completed' },
  { status: 'cancelled', label: 'Cancelled' }
] as const;

export function AppointmentHistory({ role }: { role: 'admin' | 'provider' }) {
  const { shopAppointments } = useOutletContext<AdminContext>();
  const { loading } = useApp();
  const pending = loading && !shopAppointments.length;
  const counts = { completed: 0, cancelled: 0 };
  for (const { status } of shopAppointments) {
    if (status === 'completed' || status === 'cancelled') counts[status]++;
  }
  const total = counts.completed + counts.cancelled;

  return (
    <section className="admin-history" aria-labelledby="appointment-history-heading" aria-busy={pending}>
      <header>
        <h2 id="appointment-history-heading">Appointment history</h2>
        <span><strong>{pending ? '…' : total}</strong> total</span>
      </header>
      <div>
        {historyLinks.map(({ status, label }) => (
          <Link key={status} data-status={status}
            to={role === 'admin' ? `/admin/appointments?status=${status}` : `/provider/appointments/${status}`}>
            {label}
            <strong>{pending ? '…' : counts[status]}</strong>
            <ChevronRight size={16} aria-hidden="true" />
          </Link>
        ))}
      </div>
    </section>
  );
}
