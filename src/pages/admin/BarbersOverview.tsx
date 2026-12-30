import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Link } from 'react-router-dom';
import { dailyRecordStats, formatBarberIncome } from '../../lib/barberRecords';
import { initials } from './dashboardUtils';
import { DashboardSection } from './DashboardSection';
import { useShopRecords } from './useShopRecords';

const periods = [
  { key: 'today', label: 'Today' },
  { key: 'month', label: 'This month' },
  { key: 'allTime', label: 'All time' }
] as const;

export function BarbersOverview() {
  const { today, summaries, shopEntries, loading, error } = useShopRecords();
  const shop = dailyRecordStats(shopEntries, today);

  return (
    <DashboardSection id="barbers-overview" title="Barbers overview" className="min-w-0 p-4"
      action={<Link to="/admin/barber-records" className="admin-view-all">View barber records</Link>}>

      {loading ? (
        <p className="mt-4 text-slate-600" role="status">Loading barber records…</p>
      ) : (
        <>
          {error && (
            <p className="mt-3 text-sm text-red-700" role="alert">Could not refresh manual Barber Records. Completed bookings are still included.</p>
          )}
          <dl className="mt-4 grid grid-cols-2 divide-x divide-emerald-100 rounded-lg bg-emerald-50">
            <div className="min-w-0 px-3 py-3">
              <dt className="text-sm font-medium text-emerald-900">Shop daily income</dt>
              <dd className="break-words text-lg font-bold tabular-nums text-emerald-950">{formatBarberIncome(shop.today.income)}</dd>
            </div>
            <div className="min-w-0 px-3 py-3">
              <dt className="text-sm font-medium text-emerald-900">Shop monthly income</dt>
              <dd className="break-words text-lg font-bold tabular-nums text-emerald-950">{formatBarberIncome(shop.month.income)}</dd>
            </div>
          </dl>
          <p className="mt-2 text-xs text-slate-600">Totals include recorded walk-ins and completed appointments.</p>
          {summaries.length === 0 ? (
            <p className="mt-4 text-slate-600">No barbers available.</p>
          ) : (
            <table className="barber-overview-list mt-4 w-full table-fixed text-sm tabular-nums" aria-label="Barber client counts and income">
              <colgroup>
                <col className="w-[34%]" />
                <col span={3} />
              </colgroup>
              {summaries.map(barber => (
                <BarberRows key={barber.id} barber={barber} today={today} />
              ))}
            </table>
          )}
        </>
      )}
    </DashboardSection>
  );
}

type BarberSummary = ReturnType<typeof useShopRecords>['summaries'][number];

function BarberRows({ barber, today }: { barber: BarberSummary; today: string }) {
  const [expanded, setExpanded] = useState(false);
  const stats = dailyRecordStats(barber.entries, today);
  const headingId = `barbers-overview-${barber.id}`;
  const incomeId = `${headingId}-income`;
  const rowIds = [...periods.map(({ key }) => `${headingId}-${key}`), incomeId];

  return (
    <tbody aria-labelledby={headingId} className="divide-y divide-slate-100 border-t border-slate-200">
      <tr className="barber-overview-heading relative bg-slate-50 hover:bg-slate-100">
        <th scope="rowgroup" className="text-left">
          <h3 id={headingId}>
            <button type="button" aria-expanded={expanded} aria-controls={rowIds.join(' ')}
              onClick={() => setExpanded(open => !open)}
              className="admin-section-toggle w-full px-2 py-2.5 font-bold after:absolute after:inset-0 sm:px-3">
              {barber.avatarUrl ? (
                <img src={barber.avatarUrl} alt="" className="client-avatar object-cover" />
              ) : (
                <span className="client-avatar" aria-hidden="true">{initials(barber.name)}</span>
              )}
              <span className="min-w-0 [overflow-wrap:anywhere]">{barber.name}</span>
              <ChevronDown className="absolute right-3 text-slate-600" aria-hidden="true" size={18} />
            </button>
          </h3>
        </th>
        <th scope="col">Walk-in</th>
        <th scope="col">Booked</th>
        <th scope="col">Total</th>
      </tr>
      {periods.map(({ key, label }) => {
        const counts = stats[key];
        return (
          <tr key={key} id={`${headingId}-${key}`} hidden={!expanded} className="text-center [overflow-wrap:anywhere]">
            <th scope="row" className="px-2 py-1.5 text-left text-xs font-medium sm:px-3">{label}</th>
            <td>{counts.walkIn}</td>
            <td>{counts.online}</td>
            <td className="font-bold">{counts.total}</td>
          </tr>
        );
      })}
      <tr id={incomeId} hidden={!expanded}>
        <td colSpan={4} className="px-2 py-2 sm:px-3">
          <dl className="ml-auto grid w-full max-w-72 grid-cols-2 gap-2 text-left">
            <div className="min-w-0 rounded-lg bg-amber-100 px-2.5 py-1.5">
              <dt className="text-xs font-medium text-amber-900">Daily income</dt>
              <dd className="break-words font-bold text-amber-950">{formatBarberIncome(stats.today.income)}</dd>
            </div>
            <div className="min-w-0 rounded-lg bg-emerald-100 px-2.5 py-1.5">
              <dt className="text-xs font-medium text-emerald-900">Monthly income</dt>
              <dd className="break-words font-bold text-emerald-950">{formatBarberIncome(stats.month.income)}</dd>
            </div>
          </dl>
        </td>
      </tr>
    </tbody>
  );
}
