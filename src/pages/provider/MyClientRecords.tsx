import { useRef, useState, type FormEvent } from 'react';
import { useOutletContext } from 'react-router-dom';
import { BarberDailyRecords, BarberRecordSummary } from '../../components/BarberClientRecords';
import { useFeedback } from '../../components/ActionFeedback';
import { useApp } from '../../data/store';
import type { BarberRecordEntry } from '../../data/types';
import { formatDisplayDate } from '../../lib/bookingConstants';
import { formatBarberIncome, walkInTotals } from '../../lib/barberRecords';
import { useBarberRecords, useDailyRecords } from '../../lib/useBarberRecords';
import type { AdminContext } from '../admin/dashboardUtils';

export function MyClientRecords() {
  const { currentUser, services, barberRecordProfiles, addBarberRecordEntry, updateBarberRecordEntry, deleteBarberRecordEntry } = useApp();
  const { today, shopAppointments } = useOutletContext<AdminContext>();
  const { run, confirmAction } = useFeedback();
  const status = useBarberRecords();
  const profile = barberRecordProfiles.find(record => record.ownerId === currentUser?.id);
  const { entries, manual } = useDailyRecords(profile, shopAppointments, today);
  const formRef = useRef<HTMLFormElement>(null);
  const [date, setDate] = useState<string | null>(null);
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  if (status === 'loading' || status === 'error' || !profile) {
    return (
      <p className="admin-panel p-5 text-sm text-slate-700" role={status === 'error' ? 'alert' : 'status'}>
        {status === 'loading' ? 'Loading your daily records…' : status === 'error'
          ? 'Could not load your daily records. Try opening this page again.'
          : 'Ask the shop owner to add you in Barber Records to start entering daily records.'}
      </p>
    );
  }

  const entryDate = date ?? today;
  const recordsByDate = new Map(manual.map(entry => [entry.entryDate, entry]));
  const existing = recordsByDate.get(entryDate);
  const savedServices = existing?.walkInServices ?? [];
  const options = [
    ...savedServices,
    ...services.filter(service => service.active && !savedServices.some(item => item.serviceId === service.id))
      .map(service => ({ serviceId: service.id, name: service.name, priceCentavos: Math.round(service.price * 100), count: 0 }))
  ];
  const walkInServices = options.map(item => ({
    ...item, count: Number(counts[item.serviceId] ?? item.count)
  })).filter(item => item.count !== 0);
  const { walkInClients, incomeCentavos } = walkInTotals(walkInServices);
  const invalidCounts = walkInServices.some(item => !Number.isInteger(item.count) || item.count < 0)
    || walkInClients > 2_147_483_647 || incomeCentavos > 2_147_483_647;
  const dirty = Object.keys(counts).length > 0;
  const canRecord = today >= profile.recordStartDate;

  function chooseDate(value: string) {
    setDate(value);
    setCounts({});
  }

  function removeWalkIns(record: BarberRecordEntry) {
    confirmAction({
      title: 'Delete walk-ins?',
      message: `Remove the walk-in record for ${formatDisplayDate(record.entryDate)}? Completed appointments will remain.`,
      label: 'Delete record',
      success: 'Walk-ins removed.',
      action: async () => {
        await deleteBarberRecordEntry(record.id);
        if (entryDate === record.entryDate) setCounts({});
      }
    });
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile || saving || !dirty || invalidCounts || !entryDate) return;
    if (!walkInClients) {
      if (existing) removeWalkIns(existing);
      return;
    }
    setSaving(true);
    try {
      const saved = await run(async () => {
        const fields = { walkInServices, notes: existing?.notes };
        if (existing) await updateBarberRecordEntry(existing.id, fields);
        else await addBarberRecordEntry({ profileId: profile.id, entryDate, ...fields });
      }, existing ? 'Walk-ins updated.' : 'Walk-ins saved.');
      if (saved) setCounts({});
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-page min-w-0 space-y-4">
      <BarberRecordSummary entries={entries} today={today} />
      <form ref={formRef} className="admin-panel overflow-hidden" onSubmit={save} aria-labelledby="daily-record-form-title">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
          <h2 id="daily-record-form-title">{existing ? 'Edit walk-ins' : 'Add walk-ins'}</h2>
          <label className="flex min-w-0 items-center gap-2 text-sm font-medium text-slate-700">
            Date
            <input type="date" required min={profile.recordStartDate} max={today} value={entryDate}
              disabled={saving || !canRecord} onChange={event => chooseDate(event.target.value)}
              className="w-40 max-w-full rounded-lg border border-slate-300 bg-white px-3 text-slate-900" />
          </label>
        </div>
        {!canRecord ? (
          <p className="p-4 text-slate-600">Recording starts on {formatDisplayDate(profile.recordStartDate)}.</p>
        ) : !options.length ? (
          <p className="p-4 text-slate-600">No services available. Ask the shop owner to add a service and its price.</p>
        ) : (
          <>
            {existing && !existing.walkInServices && (
              <p role="status" className="bg-amber-50 px-4 py-3 text-sm text-amber-950">
                This older record has {existing.walkInClients} walk-ins without a service breakdown.
                Enter all counts by service to replace the manual totals. Only completed appointments will count as booked.
              </p>
            )}
            <div className="grid gap-3 p-4 md:grid-cols-2">
              {options.map(item => (
                <label key={item.serviceId} className="flex min-w-0 items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2">
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    <span className="block font-semibold">{item.name}</span>
                    <span className="block text-sm text-slate-600">{formatBarberIncome(item.priceCentavos)} each</span>
                  </span>
                  <input type="number" inputMode="numeric" min={0} step={1} max={2147483647}
                    aria-label={item.name + ' walk-ins'} disabled={saving} placeholder="0"
                    value={counts[item.serviceId] ?? (item.count || '')}
                    onChange={event => setCounts({ ...counts, [item.serviceId]: event.target.value })}
                    className="w-20 shrink-0 rounded-lg border border-slate-300 px-2 text-center font-semibold tabular-nums" />
                </label>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50 px-4 py-3">
              {invalidCounts ? (
                <p role="alert" className="text-sm text-red-700">Check the counts. Use whole numbers starting at zero.</p>
              ) : (
                <output className="text-sm text-slate-600">
                  {walkInClients} {walkInClients === 1 ? 'walk-in' : 'walk-ins'} · <strong className="text-base tabular-nums text-emerald-800">{formatBarberIncome(incomeCentavos)}</strong>
                </output>
              )}
              <div className="flex flex-wrap items-center gap-2">
                {dirty && (
                  <button type="button" disabled={saving} onClick={() => setCounts({})}
                    className="min-h-10 rounded-lg px-3 font-semibold text-slate-700 hover:bg-slate-200">
                    Reset
                  </button>
                )}
                <button type="submit" disabled={saving || !dirty || invalidCounts || (!walkInClients && !existing) || !entryDate}
                  className="min-h-10 rounded-lg bg-amber-400 px-4 font-semibold text-slate-950 hover:bg-amber-500 disabled:opacity-50">
                  {saving ? 'Saving…' : existing ? 'Save changes' : 'Save walk-ins'}
                </button>
              </div>
            </div>
          </>
        )}
      </form>

      <BarberDailyRecords entries={entries} actions={day => {
        const record = recordsByDate.get(day.entryDate);
        return (
          <div className="flex justify-end gap-3 whitespace-nowrap">
            <button type="button" disabled={saving} className="font-semibold text-amber-800 hover:underline"
              onClick={() => {
                chooseDate(day.entryDate);
                formRef.current?.scrollIntoView({ block: 'nearest' });
                formRef.current?.querySelector<HTMLInputElement>('input[type="number"]')?.focus();
              }}>
              {record ? 'Edit' : 'Add walk-ins'}
            </button>
            {record && (
              <button type="button" disabled={saving} className="font-semibold text-red-700 hover:underline"
                onClick={() => removeWalkIns(record)}>
                Delete
              </button>
            )}
          </div>
        );
      }} />
    </div>
  );
}
