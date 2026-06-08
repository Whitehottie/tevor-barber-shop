export type UserRole = 'client' | 'provider' | 'admin';

export interface User {
  id: string;
  email: string;
  name: string;
  phone: string;
  role: UserRole;
}

export interface Pet {
  id: string;
  ownerId: string;
  name: string;
  species: string;
  breed: string;
  age: number;
  weight: number;
  medicalNotes: string;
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
  petId?: string | null;
  ownerId: string;
  serviceId: string;
  barberId: string;
  date: string;
  time: string;
  status: AppointmentStatus;
  notes?: string;
  visitNotes?: string;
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
