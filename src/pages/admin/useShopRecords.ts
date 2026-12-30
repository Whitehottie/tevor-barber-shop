import { useOutletContext } from 'react-router-dom';
import { useApp } from '../../data/store';
import type { BarberRecordEntry } from '../../data/types';
import { barberNameKey, completedBookingsByAccount, mergeDailyEntries } from '../../lib/barberRecords';
import { useBarberRecords } from '../../lib/useBarberRecords';
import type { AdminContext } from './dashboardUtils';

// The dashboard and reports must attribute walk-ins and completions identically.
export function useShopRecords() {
  const { users, barbers, services, barberRecordProfiles, barberRecordEntries, loading } = useApp();
  const { today, shopAppointments } = useOutletContext<AdminContext>();
  const status = useBarberRecords();

  const recordsById = new Map(barberRecordProfiles.map(profile => [profile.id, profile]));
  const entriesByProfile = new Map<string, BarberRecordEntry[]>();
  for (const entry of barberRecordEntries) {
    const profile = recordsById.get(entry.profileId);
    if (!profile || entry.entryDate < profile.recordStartDate || entry.entryDate > today) continue;
    const entries = entriesByProfile.get(entry.profileId) ?? [];
    entries.push(entry);
    entriesByProfile.set(entry.profileId, entries);
  }

  const completedByAccount = completedBookingsByAccount(shopAppointments, barbers, services, today);
  const staff = users.filter(user => user.role === 'provider');
  const summaries = staff.map(user => {
    const barber = barbers.find(profile => profile.userId === user.id) ??
      barbers.find(profile => !profile.userId && profile.name === user.name);
    const name = user.name.trim();
    const nameKey = barberNameKey(name);
    const matches = barberRecordProfiles.filter(record => record.ownerId === undefined && barberNameKey(record.name) === nameKey);
    // Before the ownership migration, only unambiguous legacy names can be matched.
    const hasSharedName = staff.some(account => account.id !== user.id && barberNameKey(account.name) === nameKey);
    const record = barberRecordProfiles.find(profile => profile.ownerId === user.id) ??
      (nameKey && !hasSharedName && matches.length === 1 ? matches[0] : undefined);
    const manual = record ? entriesByProfile.get(record.id) ?? [] : [];
    const entries = mergeDailyEntries(manual, completedByAccount.get(user.id));
    return { id: user.id, name: name || barber?.name || 'Unnamed barber', avatarUrl: barber?.avatarUrl, record, entries };
  }).sort((a, b) => a.name.localeCompare(b.name));

  const matched = new Set(summaries.map(summary => summary.record?.id));
  // Keep historical rows without a matching staff account in the shop totals.
  for (const [id, entries] of entriesByProfile) {
    if (matched.has(id)) continue;
    const record = recordsById.get(id);
    if (record) summaries.push({
      id: 'record-' + id, name: record.name + ' (unlinked)', avatarUrl: undefined, record, entries
    });
  }

  return {
    today, summaries, shopEntries: summaries.flatMap(summary => summary.entries),
    loading: status === 'loading' || (loading && !summaries.length),
    error: status === 'error'
  };
}
