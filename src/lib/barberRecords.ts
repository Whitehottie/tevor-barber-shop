import { getLocalDateString } from './bookingConstants';
import type { Appointment, Barber, BarberRecordEntry, Service, WalkInRecord, WalkInService } from '../data/types';
import { getAppointmentCompletionDate } from './appointmentStatus';

export function barberNameKey(name: string) {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

export interface BarberRecordStats {
  walkIn: number;
  online: number;
  total: number;
}

const pesoFormatter = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });

export function formatBarberIncome(centavos: number | null) {
  return centavos === null ? 'Not recorded' : pesoFormatter.format(centavos / 100);
}

export function walkInTotals(services: WalkInService[]) {
  let walkInClients = 0;
  let incomeCentavos = 0;
  for (const service of services) {
    walkInClients += service.count;
    incomeCentavos += service.count * service.priceCentavos;
  }
  return { walkInClients, incomeCentavos };
}

// Store the service breakdown and original rates in the existing text column.
// Unstructured notes from older records remain readable and survive edits.
const walkInPrefix = 'walk-ins:v1:';

export function walkInFields(record: WalkInRecord) {
  const { walkInServices } = record;
  const totals = walkInTotals(walkInServices);
  if (!walkInServices.length || walkInServices.some(item =>
    !Number.isInteger(item.count) || item.count < 1 ||
    !Number.isInteger(item.priceCentavos) || item.priceCentavos < 0
  )) throw new Error('Enter a positive whole number of walk-ins for each service.');
  if (totals.incomeCentavos > 2_147_483_647 || totals.walkInClients > 2_147_483_647) {
    throw new Error('The daily total is too large. Please check the walk-in counts.');
  }
  return {
    walk_in_clients: totals.walkInClients,
    online_clients: 0,
    income_centavos: totals.incomeCentavos,
    notes: walkInPrefix + JSON.stringify({ walkInServices, notes: record.notes })
  };
}

export function readWalkInNotes(value: string | null): Partial<WalkInRecord> {
  if (value?.startsWith(walkInPrefix)) {
    try {
      const record = JSON.parse(value.slice(walkInPrefix.length));
      if (Array.isArray(record?.walkInServices) && record.walkInServices.every((item: WalkInService) =>
        typeof item?.serviceId === 'string' && typeof item.name === 'string' &&
        Number.isInteger(item.priceCentavos) && item.priceCentavos >= 0 &&
        Number.isInteger(item.count) && item.count > 0
      )) return { walkInServices: record.walkInServices, notes: record.notes };
    } catch {
      // An older note may happen to start with the prefix.
    }
  }
  return { notes: value ?? undefined };
}

export function sumRecordedIncome(amounts: (number | null | undefined)[]): number | null {
  return amounts.reduce<number | null>(
    (total, amount) => amount == null ? total : (total ?? 0) + amount,
    null
  );
}

export function entryTotal(entry: Pick<BarberRecordEntry, 'walkInClients' | 'onlineClients'>): number {
  return entry.walkInClients + entry.onlineClients;
}

function sumEntries(entries: DailyOverview[]): BarberRecordStats {
  let walkIn = 0;
  let online = 0;
  for (const e of entries) {
    walkIn += e.walkInClients;
    online += e.onlineClients;
  }
  return { walkIn, online, total: walkIn + online };
}

export function getMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7);
}

export type DailyOverview = Pick<BarberRecordEntry, 'entryDate' | 'walkInClients' | 'onlineClients' | 'incomeCentavos'>;
type CompletedBooking = { completedAt?: string; incomeCentavos?: number };

export function completedBookingsByAccount(appointments: Appointment[], barbers: Barber[], services: Service[], today: string) {
  const linkedAccounts = new Map(barbers.map(barber => [barber.id, barber.userId]));
  const prices = new Map(services.map(service => [service.id, Math.round(service.price * 100)]));
  const byAccount = new Map<string, Map<string, CompletedBooking[]>>();

  for (const appointment of appointments) {
    const accountId = linkedAccounts.get(appointment.barberId);
    const date = getAppointmentCompletionDate(appointment);
    if (!accountId || !date || date > today) continue;

    const days = byAccount.get(accountId) ?? new Map<string, CompletedBooking[]>();
    const sessions = days.get(date) ?? [];
    sessions.push({ completedAt: appointment.completedAt, incomeCentavos: prices.get(appointment.serviceId) });
    days.set(date, sessions);
    byAccount.set(accountId, days);
  }

  return byAccount;
}

export function mergeDailyEntries(manual: BarberRecordEntry[], completed?: Map<string, CompletedBooking[]>): DailyOverview[] {
  const manualByDate = new Map(manual.map(entry => [entry.entryDate, entry]));
  const days = new Map<string, DailyOverview>(manualByDate);
  for (const [date, sessions] of completed ?? []) {
    const entry = manualByDate.get(date);
    const enteredAt = entry ? Date.parse(entry.createdAt) : NaN;
    const earlier: CompletedBooking[] = [];
    const additional: CompletedBooking[] = [];
    for (const session of sessions) {
      const afterManualEntry = session.completedAt && Date.parse(session.completedAt) > enteredAt;
      // A legacy booked tally can include earlier sessions. Completions after it are additional.
      if (entry?.onlineClients && !afterManualEntry) earlier.push(session);
      else additional.push(session);
    }

    const manualIncome = entry?.incomeCentavos;
    const earlierIncome = sumRecordedIncome(earlier.map(session => session.incomeCentavos));
    const baseIncome = manualIncome != null && earlierIncome != null
      ? Math.max(manualIncome, earlierIncome)
      : manualIncome ?? earlierIncome;
    days.set(date, {
      entryDate: date,
      walkInClients: entry?.walkInClients ?? 0,
      onlineClients: Math.max(entry?.onlineClients ?? 0, earlier.length) + additional.length,
      incomeCentavos: sumRecordedIncome([baseIncome, ...additional.map(session => session.incomeCentavos)])
    });
  }
  return [...days.values()];
}

/** A local calendar day (YYYY-MM-DD) or month (YYYY-MM). */
export function periodSummary(entries: DailyOverview[], period: string) {
  const matching = entries.filter(entry => entry.entryDate.startsWith(period));
  return {
    ...sumEntries(matching),
    // An empty period earned zero. Older entries may have no recorded amount.
    income: matching.length ? sumRecordedIncome(matching.map(entry => entry.incomeCentavos)) : 0
  };
}

export function dailyRecordStats(entries: DailyOverview[], today = getLocalDateString()) {
  const recorded = entries.filter(entry => entry.entryDate <= today);
  return {
    today: periodSummary(recorded, today),
    month: periodSummary(recorded, getMonthKey(today)),
    allTime: sumEntries(recorded)
  };
}
