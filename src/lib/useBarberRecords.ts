import { useApp } from '../data/store';
import type { Appointment, BarberRecordProfile } from '../data/types';
import { completedBookingsByAccount, mergeDailyEntries } from './barberRecords';

export function useDailyRecords(profile: BarberRecordProfile | undefined, appointments: Appointment[], today: string) {
  const { barbers, services, barberRecordEntries } = useApp();
  const manual = barberRecordEntries.filter(entry => entry.profileId === profile?.id);
  const completed = profile?.ownerId
    ? completedBookingsByAccount(appointments, barbers, services, today).get(profile.ownerId)
    : undefined;
  const entries = mergeDailyEntries(manual, completed)
    .filter(entry => profile && entry.entryDate >= profile.recordStartDate)
    .sort((a, b) => b.entryDate.localeCompare(a.entryDate));
  return { manual, entries };
}

export function useBarberRecords() {
  return useApp().recordsStatus;
}
