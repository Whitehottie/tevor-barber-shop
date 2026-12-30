export type UserRole = 'client' | 'provider' | 'admin';

export interface User {
  id: string;
  email: string;
  name: string;
  phone: string;
  role: UserRole;
}

export interface Service {
  id: string;
  name: string;
  duration: number;
  price: number;
  active: boolean;
}

import type { BarberAvailabilitySettings } from '../lib/bookingConstants';

export interface Barber {
  id: string;
  userId?: string | null;
  name: string;
  specialty: string;
  avatarUrl?: string | null;
  availability: BarberAvailabilitySettings;
}

export type AppointmentStatus =
  | 'pending'
  | 'confirmed'
  | 'upcoming'
  | 'completed'
  | 'cancelled'
  | 'checked-in';

export interface Appointment {
  id: string;
  createdAt?: string;
  completedAt?: string;
  ownerId: string;
  serviceId: string;
  barberId: string;
  date: string;
  time: string;
  queueNumber?: number;
  status: AppointmentStatus;
  notes?: string;
  visitNotes?: string;
  hiddenFromClient?: boolean;
}

export interface SignUpInput {
  name: string;
  email: string;
  password: string;
  phone: string;
  role: UserRole;
}

export interface CreateProviderInput extends SignUpInput {
  specialty: string;
}

export interface BarberRecordProfile {
  id: string;
  ownerId?: string | null;
  name: string;
  recordStartDate: string;
  createdAt: string;
}

export interface WalkInService {
  serviceId: string;
  name: string;
  priceCentavos: number;
  count: number;
}

export interface WalkInRecord {
  walkInServices: WalkInService[];
  notes?: string;
}

export interface BarberRecordEntry {
  id: string;
  profileId: string;
  entryDate: string;
  walkInClients: number;
  walkInServices?: WalkInService[];
  onlineClients: number;
  incomeCentavos?: number | null;
  notes?: string;
  createdAt: string;
}

export interface AppointmentFeedback {
  id: string;
  appointmentId?: string | null;
  ownerId?: string | null;
  clientName: string;
  barberId?: string | null;
  barberName?: string | null;
  rating: number;
  comment?: string;
  createdAt: string;
}
