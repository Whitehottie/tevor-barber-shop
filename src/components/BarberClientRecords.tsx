import type { ReactNode } from 'react';
import { formatDisplayDate } from '../lib/bookingConstants';
import { dailyRecordStats, entryTotal, formatBarberIncome, type DailyOverview } from '../lib/barberRecords';

export function BarberRecordSummary({ entries, today }: {
  entries: DailyOverview[];
  today: string;
}) {
  const stats = dailyRecordStats(entries, today);
  const periods = [['Today', stats.today], ['This month', stats.month], ['All time', stats.allTime]] as const;

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {periods.map(([label, counts]) => (
        <section key={label} className="admin-panel p-3" aria-label={label}>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600">{label}</h3>
          <dl className="grid grid-cols-3 gap-2 text-center tabular-nums">
            <div>
              <dt className="text-xs text-slate-600">Walk-in</dt>
              <dd className="text-lg font-bold text-slate-900">{counts.walkIn}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-600">Booked</dt>
              <dd className="text-lg font-bold text-blue-700">{counts.online}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-600">Total</dt>
              <dd className="text-lg font-bold text-amber-700">{counts.total}</dd>
            </div>
          </dl>
        </section>
      ))}
    </div>
  );
}

export function BarberDailyRecords({ entries, actions }: {
  entries: DailyOverview[];
  actions?: (entry: DailyOverview) => ReactNode;
}) {
  return (
    <section className="admin-panel overflow-hidden" aria-labelledby="barber-daily-records-title">
      <div className="border-b border-slate-100 bg-slate-50 px-4 py-3">
        <h3 id="barber-daily-records-title" className="font-semibold">Daily records</h3>
      </div>
      {entries.length === 0 ? (
        <p className="p-4 text-sm text-slate-600">No daily entries yet.</p>
      ) : (
        <div className="admin-record-table-wrap overflow-x-auto">
          <table aria-labelledby="barber-daily-records-title" className="admin-record-list w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-600">
              <tr>
                <th scope="col">Date</th>
                <th scope="col" className="text-center">Walk-in</th>
                <th scope="col" className="text-center">Booked</th>
                <th scope="col" className="text-center">Total</th>
                <th scope="col">Income</th>
                {actions && <th scope="col" className="w-32 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {entries.map(entry => (
                <tr key={entry.entryDate}>
                  <td className="font-semibold text-slate-900"><time dateTime={entry.entryDate}>{formatDisplayDate(entry.entryDate)}</time></td>
                  <td data-label="Walk-in" className="text-center tabular-nums">{entry.walkInClients}</td>
                  <td data-label="Booked" className="text-center tabular-nums">{entry.onlineClients}</td>
                  <td data-label="Total" className="text-center font-semibold tabular-nums text-amber-700">{entryTotal(entry)}</td>
                  <td data-label="Income" className="tabular-nums">{formatBarberIncome(entry.incomeCentavos ?? null)}</td>
                  {actions && <td className="record-actions text-right">{actions(entry)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
