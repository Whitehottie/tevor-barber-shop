import { useEffect, useState } from 'react';
import { Outlet, useOutletContext } from 'react-router-dom';
import { useApp, type Barber } from '../../data/store';
import { resolveProviderBarber } from '../../data/supabaseApi';
import type { AdminContext } from '../admin/dashboardUtils';

export type ScheduleContext = AdminContext & { barber: Barber };

export function BarberScheduleLayout() {
  const context = useOutletContext<AdminContext>();
  const { currentUser, barbers, loading, loadError, ensureMyBarberProfile } = useApp();
  const barber = resolveProviderBarber(currentUser, barbers);
  const [attempt, setAttempt] = useState(0);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (loading || loadError || barber || !currentUser) return;
    let active = true;
    setMessage('');
    void ensureMyBarberProfile().then(linked => {
      if (active && !linked) setMessage('Ask the shop owner to link your barber profile in Manage Users.');
    }).catch(() => {
      if (active) setMessage('We couldn’t load your barber profile. Try again or contact the shop owner.');
    });
    return () => { active = false; };
  }, [loading, loadError, barber, currentUser, ensureMyBarberProfile, attempt]);

  if (barber && !loading) return <Outlet context={{ ...context, barber } satisfies ScheduleContext} />;
  // DashboardLayout already reports failed reads and offers a retry.
  if (loadError) return null;
  if (loading || !message) {
    return <p className="admin-panel p-4 text-sm text-slate-600" role="status">Loading schedule…</p>;
  }
  return (
    <div role="alert" className="admin-panel flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
      <span>{message}</span>
      <button type="button" className="font-semibold text-amber-800 hover:underline"
        onClick={() => setAttempt(value => value + 1)}>Retry</button>
    </div>
  );
}
