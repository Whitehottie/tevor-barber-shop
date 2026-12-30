import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Calendar, CalendarCheck, CalendarPlus, ChartColumn, ChevronLeft, ChevronRight, ChevronUp, ClipboardList, LayoutDashboard,
  LogOut, Menu, MessageSquareText, Plus, Scissors, Settings, UserRoundPlus, Users
} from 'lucide-react';
import { useApp } from '../data/store';
import type { UserRole } from '../data/types';
import { resolveProviderBarber } from '../data/supabaseApi';
import { needsBarberConfirmation } from '../lib/appointmentStatus';
import { formatDisplayDate, getLocalDateString, isLegacyVetService } from '../lib/bookingConstants';
import { roleDisplayName } from '../lib/routing';
import type { AdminContext } from '../pages/admin/dashboardUtils';
import { AccountAvatar } from './AccountAvatar';
import { Notifications } from './Notifications';
import { getScheduleStatus } from '../pages/provider/scheduleStatus';
import '../pages/admin/admin.css';

const accountGroup = { title: 'Account', links: [{ path: 'settings', label: 'Settings', icon: Settings }] };
const adminGroups = [
  { title: 'Workspace', links: [
    { path: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { path: 'appointments', label: 'Appointments', icon: Calendar },
    { path: 'users', label: 'Manage Users', icon: Users }
  ] },
  { title: 'Management', links: [
    { path: 'services', label: 'Services', icon: Scissors },
    { path: 'barber-records', label: 'Barber Records', icon: ClipboardList },
    { path: 'reports', label: 'Shop Reports', icon: ChartColumn },
    { path: 'feedback', label: 'Feedback', icon: MessageSquareText }
  ] },
  accountGroup
];

const barberGroups = [
  { title: 'Workspace', links: [
    { path: 'dashboard', label: 'Dashboard', icon: Calendar },
    { path: 'appointments', label: 'Appointments', icon: ClipboardList },
    { path: 'schedule', label: 'Availability', icon: CalendarCheck },
    { path: 'client-records', label: 'My Client Records', icon: ClipboardList },
    { path: 'feedback', label: 'Feedback', icon: MessageSquareText }
  ] },
  accountGroup
];

const customerGroups = [
  { title: 'Workspace', links: [
    { path: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { path: 'book', label: 'Book Appointment', icon: CalendarPlus },
    { path: 'appointments', label: 'My Appointments', icon: CalendarCheck }
  ] },
  accountGroup
];

const pageHeadings: Record<string, { title: string; subtitle: ReactNode }> = {
  dashboard: { title: 'Dashboard', subtitle: 'A quick look at your shop today.' },
  'create-provider': {
    title: 'Create Barber Account',
    subtitle: 'Add a new barber to your team.'
  },
  appointments: {
    title: 'Appointments',
    subtitle: 'Review bookings and manage appointment status.'
  },
  users: {
    title: 'Manage Users',
    subtitle: 'Browse client, barber, and admin accounts.'
  },
  services: {
    title: 'Manage Services',
    subtitle: 'Configure shop services, durations, and pricing.'
  },
  'barber-records': {
    title: 'Barber Client Records',
    subtitle: 'Review walk-ins, completed appointments, and daily income.'
  },
  reports: {
    title: 'Shop Reports',
    subtitle: 'Daily and monthly client counts and income by barber.'
  },
  feedback: {
    title: 'Feedback',
    subtitle: 'Review client ratings from completed visits.'
  },
  settings: {
    title: 'Settings',
    subtitle: 'Manage your account and security.'
  }
};

const barberHeadings: typeof pageHeadings = {
  dashboard: { title: 'Barber Schedule', subtitle: 'View and manage your bookings by date.' },
  schedule: { title: 'Availability', subtitle: 'Set your booking status, hours and off-duty dates.' },
  'client-records': { title: 'My Client Records', subtitle: 'Record walk-ins. Completed bookings and income are counted automatically.' },
  feedback: { title: 'Feedback', subtitle: 'View ratings and feedback from clients you served.' },
  appointment: { title: 'Appointment Details', subtitle: 'Review the booking and client information.' },
  settings: pageHeadings.settings
};

const customerHeadings: typeof pageHeadings = {
  dashboard: { title: 'Dashboard', subtitle: 'Book your next cut and manage your appointments.' },
  book: { title: 'Book Appointment', subtitle: 'Choose a service, barber, date and time.' },
  appointments: { title: 'My Appointments', subtitle: 'View visits and rate completed appointments.' },
  settings: pageHeadings.settings
};

const dashboards = {
  admin: { label: 'Admin', groups: adminGroups, headings: pageHeadings, bookingsPath: '/admin/appointments' },
  provider: { label: 'Barber', groups: barberGroups, headings: barberHeadings, bookingsPath: '/provider/dashboard' },
  client: { label: roleDisplayName('client'), groups: customerGroups, headings: customerHeadings, bookingsPath: '/client/appointments' }
};

type SidebarProps = { role: UserRole } & (
  | { collapsed: boolean; toggle: () => void; close?: never }
  | { collapsed?: never; toggle?: never; close: () => void });

function Sidebar({ role, collapsed = false, toggle, close }: SidebarProps) {
  const { currentUser, signOut, accountAvatar } = useApp();
  const navigate = useNavigate();
  const { pathname, state } = useLocation();
  const { groups, label: menuLabel } = dashboards[role];
  const detailParent = role === 'provider' && pathname.startsWith('/provider/appointment/')
    ? (getScheduleStatus(state?.scheduleStatus) ? 'appointments' : 'dashboard')
    : undefined;
  const roleLabel = roleDisplayName(role);
  const [error, setError] = useState(false);
  const name = currentUser?.name.trim() || roleLabel;
  const toggleLabel = close ? 'Close navigation' : collapsed ? 'Expand sidebar' : 'Collapse sidebar';

  async function handleSignOut() {
    try {
      await signOut();
      navigate('/');
    } catch {
      setError(true);
    }
  }

  return (
    <div className="admin-sidebar">
      <div className="admin-brand">
        <Link to="/" className="flex items-center" aria-label="Tevor’s Barbershop home">
          <img className="admin-brand-logo" src="/tevor-logo.png" alt="" />
          {!collapsed && <span>Tevor’s<small>Barbershop</small></span>}
        </Link>
        <button type="button" onClick={close ?? toggle} aria-label={toggleLabel}
          title={toggleLabel} aria-expanded={close ? undefined : !collapsed}>
          {collapsed ? <ChevronRight aria-hidden="true" /> : <ChevronLeft aria-hidden="true" />}
        </button>
      </div>
      <nav aria-label={`${menuLabel} navigation`}>
        {groups.map(({ title, links }) => (
          <div key={title} className="admin-nav-group">
            {!collapsed && <h2>{title}</h2>}
            {links.map(({ path, label, icon: Icon }) => (
              <NavLink key={path} onClick={close} to={`/${role}/${path}`}
                className={path === detailParent ? 'active' : undefined}
                title={collapsed ? label : undefined}>
                <Icon aria-hidden="true" /><span className={collapsed ? 'sr-only' : undefined}>{label}</span>
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <details className="admin-account">
        <summary aria-label={collapsed ? `Account menu for ${name}` : undefined}
          title={collapsed ? name : undefined}>
          <AccountAvatar name={name} avatarUrl={accountAvatar.url} />
          <span className={collapsed ? 'sr-only' : 'min-w-0 flex-1'}>
            <strong className="block truncate">{name}</strong>
            <small>{roleLabel}</small>
          </span>
          {!collapsed && <ChevronUp aria-hidden="true" />}
        </summary>
        <div className="admin-account-menu">
          <button type="button" onClick={handleSignOut}><LogOut />Sign out</button>
          {error && <p role="alert">Unable to sign out. Try again.</p>}
        </div>
      </details>
    </div>
  );
}

export function DashboardLayout({ role }: { role: UserRole }) {
  const { appointments, services, currentUser, barbers, loadError, loading, refreshData } = useApp();
  const location = useLocation();
  const { key } = location;
  const [, , page = 'dashboard', statusId] = location.pathname.split('/');
  const isBarber = role === 'provider';
  const { headings, bookingsPath, label: menuLabel } = dashboards[role];
  const bookingGroup = isBarber && page === 'appointments' ? getScheduleStatus(statusId) : undefined;
  const heading = bookingGroup
    ? { title: `${bookingGroup.label} appointments`, subtitle: 'Select an appointment to view its details.' }
    : headings[page] ?? headings.dashboard;
  const [collapsed, setCollapsed] = useState(false);
  const [today, setToday] = useState(getLocalDateString);
  const drawer = useRef<HTMLDialogElement>(null);
  const legacyIds = new Set(services.filter(s => isLegacyVetService(s.name)).map(s => s.id));
  const barberId = isBarber ? resolveProviderBarber(currentUser, barbers)?.id : undefined;
  const shopAppointments = appointments.filter(appointment => {
    if (legacyIds.has(appointment.serviceId)) return false;
    if (role === 'client') return appointment.ownerId === currentUser?.id;
    if (role === 'provider') return Boolean(barberId) && appointment.barberId === barberId;
    return role === 'admin';
  });
  const pending = shopAppointments.filter(a => needsBarberConfirmation(a.status)).length;

  useEffect(() => {
    let timer: number;
    function updateDate() {
      const now = new Date();
      setToday(getLocalDateString(now));
      const midnight = new Date(now);
      midnight.setHours(24, 0, 0, 0);
      window.clearTimeout(timer);
      timer = window.setTimeout(updateDate, midnight.getTime() - now.getTime());
    }
    updateDate();
    // A sleeping device or a restored page can miss the midnight timer.
    window.addEventListener('focus', updateDate);
    window.addEventListener('pageshow', updateDate);
    document.addEventListener('visibilitychange', updateDate);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('focus', updateDate);
      window.removeEventListener('pageshow', updateDate);
      document.removeEventListener('visibilitychange', updateDate);
    };
  }, []);

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1024px)');
    const closeDrawer = () => drawer.current?.close();
    desktop.addEventListener('change', closeDrawer);
    return () => desktop.removeEventListener('change', closeDrawer);
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
    drawer.current?.close();
    const dismiss = (event?: Event) => {
      document.querySelectorAll<HTMLDetailsElement>('.admin-account[open], .admin-notifications[open], .booking-menu[open], .review-menu[open]').forEach(menu => {
        if (!event || !menu.contains(event.target as Node)) menu.open = false;
      });
    };
    dismiss();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismiss();
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [key]);

  return (
    <div className="admin-shell" data-collapsed={collapsed}>
      <aside>
        <Sidebar role={role} collapsed={collapsed} toggle={() => setCollapsed(value => !value)} />
      </aside>
      <dialog ref={drawer} aria-label={`${menuLabel} menu`} className="admin-drawer"
        onClick={event => { if (event.target === event.currentTarget) drawer.current?.close(); }}>
        <Sidebar role={role} close={() => drawer.current?.close()} />
      </dialog>
      <header className="admin-topbar">
        <button type="button" className="grid lg:hidden" aria-label="Open navigation"
          onClick={() => drawer.current?.showModal()}>
          <Menu />
        </button>
        <div className="admin-intro admin-page-heading">
          <div>
            <h1>{heading.title}</h1>
            <p>{heading.subtitle}</p>
          </div>
          {role === 'admin' && page === 'dashboard' && (
            <Link to="/admin/create-provider" title="Create New Barber Account">
              <Plus className="hidden sm:block" aria-hidden="true" />
              <UserRoundPlus className="sm:hidden" aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">Create New Barber Account</span>
            </Link>
          )}
        </div>
        <time dateTime={today}><Calendar aria-hidden="true" />{formatDisplayDate(today)}</time>
        {currentUser && <Notifications key={currentUser.id} userId={currentUser.id}
          role={role} pending={pending} bookingsPath={bookingsPath} />}
      </header>
      <main>
        {loadError && (
          <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
            <span>{loadError}</span>
            <button type="button" className="font-semibold underline" disabled={loading} onClick={() => void refreshData()}>
              {loading ? 'Retrying…' : 'Retry'}
            </button>
          </div>
        )}
        <Outlet context={{ today, shopAppointments } satisfies AdminContext} />
      </main>
    </div>
  );
}
