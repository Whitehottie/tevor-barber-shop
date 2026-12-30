import { Link, useOutletContext } from 'react-router-dom';
import {
  Calendar, CalendarCheck, ClipboardList, ContactRound, Scissors, UserRound, Users
} from 'lucide-react';
import { useApp } from '../../data/store';
import { AppointmentHistory } from '../../components/AppointmentHistory';
import { BookingCells } from './BookingCells';
import { BarbersOverview } from './BarbersOverview';
import { DashboardSection } from './DashboardSection';
import { useAdminBookings } from './useAdminBookings';
import { isLegacyVetService } from '../../lib/bookingConstants';
import { isActiveAppointment } from '../../lib/appointmentStatus';
import type { AdminContext } from './dashboardUtils';

const actions = [
  { path: 'users', label: 'Users', description: 'Manage users', icon: Users },
  { path: 'users?tab=staff', label: 'Barbers', description: 'Manage barbers', icon: ContactRound },
  { path: 'barber-records', label: 'Records', description: 'Barber records', icon: ClipboardList },
  { path: 'services', label: 'Services', description: 'Manage services', icon: Scissors }
];

function QuickActions() {
  return (
    <nav className="admin-actions" aria-labelledby="quick-actions-heading">
      <h2 id="quick-actions-heading">Quick actions</h2>
      <div>
        {actions.map(({ path, label, description, icon: Icon }) => (
          <Link key={path} to={`/admin/${path}`} aria-label={description} title={description}>
            <Icon size={21} strokeWidth={1.8} aria-hidden="true" />
            {label}
          </Link>
        ))}
      </div>
    </nav>
  );
}

function RecentAppointments() {
  const { loading } = useApp();
  const recent = useAdminBookings().filter(booking => isActiveAppointment(booking.status)).slice(0, 5);

  return (
    <DashboardSection id="recent-appointments" title="Recent appointments" className="admin-recent"
      action={<Link className="admin-view-all" to="/admin/appointments?status=active" aria-label="View all active appointments">View all</Link>}>
      {recent.length === 0 ? (
        <p className="py-12 text-center text-gray-600" role="status">
          {loading ? 'Loading appointments…' : 'No active appointments.'}
        </p>
      ) : (
        <div className="admin-recent-list">
          <table aria-label="Recent appointments">
            <thead>
              <tr>
                <th scope="col">Client</th>
                <th scope="col">Date &amp; time</th>
                <th scope="col">Service</th>
                <th scope="col">Barber</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {recent.map(booking => (
                <tr key={booking.id}>
                  <BookingCells booking={booking} />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </DashboardSection>
  );
}

export function AdminDashboard() {
  const { users, services } = useApp();
  const { today, shopAppointments } = useOutletContext<AdminContext>();
  const stats = [
    { label: 'Today’s bookings', count: shopAppointments.filter(a => a.date === today).length, icon: Calendar, color: 'bg-[#fff0d0] text-[#bc6900]' },
    { label: 'Total clients', count: users.filter(u => u.role === 'client').length, icon: Users, color: 'bg-[#e4efff] text-[#2062dc]' },
    { label: 'Total barbers', count: users.filter(u => u.role === 'provider').length, icon: UserRound, color: 'bg-teal-100 text-teal-800' },
    { label: 'Total bookings', count: shopAppointments.length, icon: CalendarCheck, color: 'bg-[#dff4df] text-[#105c2a]' },
    { label: 'Active services', count: services.filter(s => s.active && !isLegacyVetService(s.name)).length, icon: Scissors, color: 'bg-[#efecff] text-[#422290]' }
  ];

  return (
    <div className="admin-dashboard admin-home">
      <dl className="admin-stats">
        {stats.map(({ label, count, icon: Icon, color }) => (
          <div key={label} className="admin-panel">
            <dt>
              <span className={color}><Icon aria-hidden="true" /></span>
              {label}
            </dt>
            <dd>{count}</dd>
          </div>
        ))}
      </dl>
      <div className="admin-panel admin-dashboard-tools">
        <QuickActions />
        <AppointmentHistory role="admin" />
      </div>
      <BarbersOverview />
      <RecentAppointments />
    </div>
  );
}
