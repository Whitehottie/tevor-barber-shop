import { useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useApp } from '../../data/store';
import type { Appointment } from '../../data/types';
import type { AdminContext } from './dashboardUtils';

export interface AdminBooking extends Appointment {
  client: string;
  service: string;
  barber: string;
}

export function useAdminBookings() {
  const { users, services, barbers } = useApp();
  const { shopAppointments } = useOutletContext<AdminContext>();

  return useMemo(() => {
    const clients = new Map(users.map(user => [user.id, user.name.trim()]));
    const serviceNames = new Map(services.map(service => [service.id, service.name]));
    const barberNames = new Map(barbers.map(barber => [barber.id, barber.name]));

    return shopAppointments.map(booking => ({
      ...booking,
      client: clients.get(booking.ownerId) || 'Client',
      service: serviceNames.get(booking.serviceId) || '—',
      barber: barberNames.get(booking.barberId) || 'Unassigned'
    })).sort((a, b) => Date.parse(b.createdAt ?? b.date) - Date.parse(a.createdAt ?? a.date));
  }, [shopAppointments, users, services, barbers]);
}
