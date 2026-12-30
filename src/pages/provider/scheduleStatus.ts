import { isActiveAppointment, needsBarberConfirmation } from '../../lib/appointmentStatus';
import type { AppointmentStatus } from '../../data/types';

export const scheduleStatuses = [
  { id: 'pending', label: 'Pending', color: 'text-amber-700', matches: needsBarberConfirmation },
  { id: 'upcoming', label: 'Upcoming', color: 'text-blue-700', matches: isActiveAppointment },
  { id: 'completed', label: 'Completed', color: 'text-green-700', matches: (status: AppointmentStatus) => status === 'completed' },
  { id: 'cancelled', label: 'Cancelled', color: 'text-red-700', matches: (status: AppointmentStatus) => status === 'cancelled' }
] as const;

export const appointmentFilters = [
  { id: 'all', label: 'All', matches: () => true },
  ...scheduleStatuses
] as const;

export function getScheduleStatus(id: unknown) {
  return appointmentFilters.find(group => group.id === id);
}
