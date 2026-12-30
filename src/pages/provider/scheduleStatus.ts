import { isActiveAppointment, isConfirmed, needsBarberConfirmation } from '../../lib/appointmentStatus';
import type { AppointmentStatus } from '../../data/types';

export const activeStatuses = [
  { id: 'pending', label: 'Pending', color: 'text-amber-700', matches: needsBarberConfirmation },
  { id: 'confirmed', label: 'Confirmed', color: 'text-emerald-700', matches: isConfirmed },
  { id: 'checked-in', label: 'Checked in', color: 'text-blue-700', matches: (status: AppointmentStatus) => status === 'checked-in' }
] as const;

export const appointmentFilters = [
  { id: 'active', label: 'Active', matches: isActiveAppointment },
  ...activeStatuses
] as const;

export const historyFilters = [
  { id: 'completed', label: 'Completed', matches: (status: AppointmentStatus) => status === 'completed' },
  { id: 'cancelled', label: 'Cancelled', matches: (status: AppointmentStatus) => status === 'cancelled' }
] as const;

export function getScheduleStatus(id: unknown) {
  return appointmentFilters.find(group => group.id === id) ?? historyFilters.find(group => group.id === id);
}
