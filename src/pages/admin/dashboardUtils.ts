import type { Appointment } from '../../data/types';
import { inputValueToTimeLabel } from '../../lib/bookingConstants';

export interface AdminContext {
  today: string;
  shopAppointments: Appointment[];
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

const dateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: 'numeric', year: 'numeric'
});

export function bookingTime(time: string) {
  return /^\d{1,2}:\d{2}(:\d{2})?$/.test(time) ? inputValueToTimeLabel(time) : time;
}

export function bookingDate(date: string) {
  return dateFormatter.format(new Date(date + 'T12:00:00'));
}
