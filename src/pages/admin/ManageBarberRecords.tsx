import { useEffect, useState, type FormEvent } from 'react';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import { ClipboardList, Plus, Trash2 } from 'lucide-react';
import { useFeedback } from '../../components/ActionFeedback';
import { BarberDailyRecords, BarberRecordSummary } from '../../components/BarberClientRecords';
import { useApp } from '../../data/store';
import { formatDisplayDate } from '../../lib/bookingConstants';
import { useBarberRecords, useDailyRecords } from '../../lib/useBarberRecords';
import { initials, type AdminContext } from './dashboardUtils';

export function ManageBarberRecords() {
  const { users, barbers, barberRecordProfiles, addBarberRecordProfile, deleteBarberRecordProfile } = useApp();
  const { today, shopAppointments } = useOutletContext<AdminContext>();
  const { run, confirmAction } = useFeedback();
  const [params] = useSearchParams();
  const [selectedId, setSelectedId] = useState(params.get('profile'));
  useEffect(() => { setSelectedId(params.get('profile')); }, [params]);
  const [staffId, setStaffId] = useState('');
  const [startDate, setStartDate] = useState(today);
  const [saving, setSaving] = useState(false);
  const status = useBarberRecords();
  const staff = users.filter(user => user.role === 'provider').sort((a, b) => a.name.localeCompare(b.name));
  const trackedIds = new Set(barberRecordProfiles.map(profile => profile.ownerId));
  const eligible = staff.filter(user => !trackedIds.has(user.id));
  const chosen = eligible.find(user => user.id === staffId);
  const roster = [...barberRecordProfiles].sort((a, b) => a.name.localeCompare(b.name));

  const selected = roster.find(profile => profile.id === selectedId) ?? roster[0];
  const { entries } = useDailyRecords(selected, shopAppointments, today);

  async function addBarber(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!chosen || !startDate || saving) return;
    setSaving(true);
    try {
      await run(async () => {
        const added = await addBarberRecordProfile(chosen, startDate);
        setSelectedId(added.id);
        setStaffId('');
        setStartDate(today);
      }, 'Barber added to records.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-page space-y-4">
      {status === 'error' && (
        <p className="admin-panel p-4 text-sm text-red-700" role="alert">Could not refresh barber records. The page will try again automatically.</p>
      )}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(14rem,1fr)_minmax(0,2fr)]">
        <div className="min-w-0 space-y-4">
          <form onSubmit={addBarber} className="admin-panel space-y-3 p-4" aria-labelledby="add-barber-record-title">
            <h2 id="add-barber-record-title" className="flex items-center gap-2">
              <Plus size={18} className="text-amber-700" aria-hidden="true" /> Add barber
            </h2>
            <label className="block text-sm font-medium text-slate-700">
              Barber name
              <select value={chosen?.id ?? ''} onChange={event => setStaffId(event.target.value)}
                required disabled={saving || status === 'loading' || !eligible.length}
                className="mt-1 block min-h-10 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 disabled:bg-slate-100">
                <option value="" disabled>{eligible.length ? 'Select a barber' : 'No barbers available to add'}</option>
                {eligible.map(user => (
                  <option key={user.id} value={user.id}>
                    {user.name || 'Barber'}{staff.some(other => other.id !== user.id && other.name === user.name) ? ` (${user.email})` : ''}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Start recording from
              <input type="date" value={startDate} onChange={event => setStartDate(event.target.value)} required disabled={saving}
                className="mt-1 block min-h-10 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3" />
            </label>
            <button type="submit" disabled={saving || !chosen || !startDate}
              className="min-h-10 w-full rounded-lg bg-amber-400 px-3 text-sm font-semibold text-slate-950 hover:bg-amber-500 disabled:opacity-50">
              {saving ? 'Adding…' : 'Add to barber records'}
            </button>
            {!staff.length && status === 'ready' && (
              <Link to="/admin/users?tab=staff" className="block text-sm font-semibold text-amber-800 hover:underline">Manage barber accounts</Link>
            )}
          </form>

          <section className="admin-panel overflow-hidden" aria-labelledby="barber-record-roster-title">
            <header className="border-b border-slate-100 px-4 py-3">
              <h2 id="barber-record-roster-title">Barbers ({roster.length})</h2>
            </header>
            {roster.length > 0 ? (
              <ul className="barber-record-roster divide-y divide-slate-100">
                {roster.map(profile => {
                  const avatar = profile.ownerId
                    ? barbers.find(barber => barber.userId === profile.ownerId)?.avatarUrl
                    : undefined;
                  const active = selected?.id === profile.id;
                  return (
                    <li key={profile.id}>
                      <button type="button" aria-pressed={active} onClick={() => setSelectedId(profile.id)}
                        className={`flex w-full items-center gap-3 px-4 py-3 text-left ${active ? 'bg-amber-50' : 'hover:bg-slate-50'}`}>
                        {avatar ? <img src={avatar} alt="" className="client-avatar object-cover" /> : (
                          <span className="client-avatar" aria-hidden="true">{initials(profile.name.trim() || '?')}</span>
                        )}
                        <span className="min-w-0 [overflow-wrap:anywhere]">
                          <span className="block font-semibold text-slate-900">{profile.name}</span>
                          <span className="block text-xs text-slate-600">
                            {profile.ownerId === null ? 'Unlinked record' : `Since ${formatDisplayDate(profile.recordStartDate)}`}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="p-4 text-sm text-slate-600" role="status">
                {status === 'loading' ? 'Loading barbers…' : 'No barber records yet.'}
              </p>
            )}
          </section>
        </div>
        {selected ? (
          <div className="min-w-0 space-y-4">
            <header className="admin-panel flex flex-wrap items-center justify-between gap-3 p-4 [overflow-wrap:anywhere]">
              <div className="min-w-0">
                <h2>{selected.name}</h2>
                <p className="mt-1 text-sm text-slate-600">Tracking since {formatDisplayDate(selected.recordStartDate)}</p>
              </div>
              <button type="button" className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-red-700 hover:bg-red-50"
                onClick={() => confirmAction({
                  title: 'Remove barber from records?',
                  message: `This permanently deletes the daily records for ${selected.name}. Their login and appointments will remain available.`,
                  label: 'Remove barber',
                  success: 'Barber removed from records.',
                  action: async () => {
                    await deleteBarberRecordProfile(selected.id);
                    setSelectedId(previous => previous === selected.id ? null : previous);
                  }
                })}>
                <Trash2 size={16} aria-hidden="true" /> Remove barber
              </button>
            </header>
            <BarberRecordSummary entries={entries} today={today} />
            <BarberDailyRecords entries={entries} />
          </div>
        ) : (
          <p className="admin-panel px-4 py-8 text-center text-sm text-slate-600">
            <ClipboardList className="mx-auto mb-2 h-7 w-7 text-slate-400" aria-hidden="true" />
            Daily entries will appear here when a barber saves a record.
          </p>
        )}
      </div>
    </div>
  );
}
