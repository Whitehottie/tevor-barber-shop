import { useState } from 'react';
import { CalendarDays, CalendarRange, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatBarberIncome, getMonthKey, periodSummary } from '../../lib/barberRecords';
import { getLocalDateString } from '../../lib/bookingConstants';
import { initials } from './dashboardUtils';
import { useShopRecords } from './useShopRecords';
import './shopReports.css';

type Period = 'day' | 'month';
type Records = ReturnType<typeof useShopRecords>;

function adjacentPeriod(value: string, period: Period, offset: number) {
  const month = period === 'month';
  const date = new Date((month ? value + '-01' : value) + 'T12:00:00');
  if (month) date.setMonth(date.getMonth() + offset);
  else date.setDate(date.getDate() + offset);
  const key = getLocalDateString(date);
  return month ? getMonthKey(key) : key;
}

function Figures({ stats }: { stats: ReturnType<typeof periodSummary> }) {
  return (
    <>
      <td data-label="Walk-in">{stats.walkIn}</td>
      <td data-label="Booked">{stats.online}</td>
      <td data-label="Total" className="font-bold">{stats.total}</td>
      <td data-label="Income" className="font-bold">{formatBarberIncome(stats.income)}</td>
    </>
  );
}

function Report({ period, records }: { period: Period; records: Records }) {
  const { today, summaries, shopEntries } = records;
  const daily = period === 'day';
  const current = daily ? today : getMonthKey(today);
  const [selected, setSelected] = useState<string | null>(null);
  const value = selected ?? current;
  const title = daily ? 'Daily summary' : 'Monthly summary';
  const Icon = daily ? CalendarDays : CalendarRange;
  const shop = periodSummary(shopEntries, value);
  const headingId = 'report-' + period;

  function selectPeriod(next: string) {
    if (!next || next >= current) setSelected(null);
    else setSelected(next);
  }

  return (
    <section className="admin-panel shop-report" aria-labelledby={headingId}>
      <header className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-center gap-2.5">
          <span className={daily ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900'}>
            <Icon className="m-2" size={18} aria-hidden="true" />
          </span>
          <h2 id={headingId}>{title}</h2>
        </div>
        <div className="report-controls">
          {selected && (
            <button type="button" className="font-semibold text-amber-900 hover:underline" onClick={() => setSelected(null)}>
              {daily ? 'Today' : 'This month'}
            </button>
          )}
          <div className="report-picker">
            <button type="button" aria-label={'Previous ' + period}
              onClick={() => selectPeriod(adjacentPeriod(value, period, -1))}>
              <ChevronLeft size={17} aria-hidden="true" />
            </button>
            <input type={daily ? 'date' : 'month'} aria-label={'Report ' + period}
              value={value} max={current} onChange={event => selectPeriod(event.target.value)} />
            <button type="button" aria-label={'Next ' + period} disabled={value >= current}
              onClick={() => selectPeriod(adjacentPeriod(value, period, 1))}>
              <ChevronRight size={17} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>
      <table aria-labelledby={headingId} className="w-full table-fixed tabular-nums">
        <thead className="border-y border-slate-200 bg-slate-50 text-xs text-slate-600">
          <tr>
            <th scope="col" className="w-[34%]">Barber</th>
            <th scope="col">Walk-in</th>
            <th scope="col">Booked</th>
            <th scope="col">Total</th>
            <th scope="col" className="w-[23%]">Income</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          <tr className={daily ? 'bg-amber-50 font-semibold text-amber-950' : 'bg-emerald-50 font-semibold text-emerald-950'}>
            <th scope="row">Shop total</th>
            <Figures stats={shop} />
          </tr>
          {summaries.map(barber => (
            <tr key={barber.id}>
              <th scope="row">
                <div className="flex items-center gap-2.5">
                  {barber.avatarUrl ? (
                    <img src={barber.avatarUrl} alt="" className="client-avatar shrink-0 object-cover" />
                  ) : (
                    <span aria-hidden="true" className="client-avatar shrink-0">{initials(barber.name)}</span>
                  )}
                  {barber.name}
                </div>
              </th>
              <Figures stats={periodSummary(barber.entries, value)} />
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export function ShopReports() {
  const records = useShopRecords();
  if (records.loading) return <p role="status" className="admin-panel p-5">Loading reports…</p>;
  return (
    <div className="space-y-4">
      {records.error && (
        <p role="alert" className="admin-panel p-4 text-red-700">Walk-in records could not be refreshed. Totals may be incomplete.</p>
      )}
      <Report period="day" records={records} />
      <Report period="month" records={records} />
      <p className="text-xs text-slate-600">Walk-ins use the recorded date. Bookings count on the day they are completed.</p>
    </div>
  );
}
