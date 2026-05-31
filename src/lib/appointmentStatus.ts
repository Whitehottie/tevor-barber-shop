import type { AppointmentStatus } from '../data/types';

/** Client booked; barber has not confirmed yet */
export function needsBarberConfirmation(status: AppointmentStatus): boolean {
  return status === 'pending' || status === 'upcoming';
}

export function isConfirmed(status: AppointmentStatus): boolean {
  return status === 'confirmed';
}

export function canBarberCheckIn(status: AppointmentStatus): boolean {
  return status === 'confirmed';
}

export function isActiveAppointment(status: AppointmentStatus): boolean {
  return (
    status === 'pending' ||
    status === 'upcoming' ||
    status === 'confirmed' ||
    status === 'checked-in'
  );
}

/** Past / closed records — for history cleanup only, not the live schedule */
export function isArchivedAppointment(status: AppointmentStatus): boolean {
  return status === 'completed' || status === 'cancelled';
}

export function compareAppointmentsByDateTime(
  a: { date: string; time: string },
  b: { date: string; time: string }
): number {
  return (
    new Date(`${a.date}T${a.time}`).getTime() -
    new Date(`${b.date}T${b.time}`).getTime()
  );
}

export function canClientCancel(status: AppointmentStatus): boolean {
  return needsBarberConfirmation(status) || status === 'confirmed';
}

export function getAppointmentStatusLabel(status: AppointmentStatus): string {
  switch (status) {
    case 'pending':
    case 'upcoming':
      return 'Awaiting confirmation';
    case 'confirmed':
      return 'Confirmed';
    case 'checked-in':
      return 'Checked in';
    case 'completed':
      return 'Completed';
    case 'cancelled':
      return 'Cancelled';
    default:
      return status;
  }
}

export function getAppointmentStatusBadgeClass(status: AppointmentStatus): string {
  switch (status) {
    case 'pending':
    case 'upcoming':
      return 'bg-amber-100 text-amber-800';
    case 'confirmed':
      return 'bg-green-100 text-green-800';
    case 'checked-in':
      return 'bg-blue-100 text-blue-800';
    case 'completed':
      return 'bg-emerald-100 text-emerald-800';
    case 'cancelled':
      return 'bg-red-100 text-red-800';
    default:
      return 'bg-gray-100 text-gray-800';
  }
}
