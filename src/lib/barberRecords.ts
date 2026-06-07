import { getLocalDateString } from './bookingConstants';

export interface BarberRecordProfile {
  id: string;
  name: string;
  recordStartDate: string;
  createdAt: string;
}

export interface BarberRecordEntry {
  id: string;
  profileId: string;
  entryDate: string;
  walkInClients: number;
  onlineClients: number;
  notes?: string;
  createdAt: string;
}

export interface BarberRecordStats {
  walkIn: number;
  online: number;
  total: number;
}

export function entryTotal(entry: Pick<BarberRecordEntry, 'walkInClients' | 'onlineClients'>): number {
  return entry.walkInClients + entry.onlineClients;
}

export function sumEntries(
  entries: BarberRecordEntry[],
  filter: (entry: BarberRecordEntry) => boolean
): BarberRecordStats {
  let walkIn = 0;
  let online = 0;
  for (const e of entries) {
    if (!filter(e)) continue;
    walkIn += e.walkInClients;
    online += e.onlineClients;
  }
  return { walkIn, online, total: walkIn + online };
}

export function getMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7);
}

export function statsForProfile(
  profile: BarberRecordProfile,
  entries: BarberRecordEntry[],
  today = getLocalDateString()
): {
  today: BarberRecordStats;
  month: BarberRecordStats;
  allTime: BarberRecordStats;
} {
  const inRange = (e: BarberRecordEntry) => e.entryDate >= profile.recordStartDate;
  const profileEntries = entries.filter((e) => e.profileId === profile.id && inRange(e));
  const monthKey = getMonthKey(today);

  return {
    today: sumEntries(profileEntries, (e) => e.entryDate === today),
    month: sumEntries(
      profileEntries,
      (e) => getMonthKey(e.entryDate) === monthKey
    ),
    allTime: sumEntries(profileEntries, () => true)
  };
}
