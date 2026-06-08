import type { Database } from './database.types';
import {
  DEFAULT_BARBER_AVAILABILITY,
  legacyModeToAvailability,
  normalizeAvailabilitySettings,
  normalizeOffDutyDates,
  type BarberAvailabilityMode,
  type BarberAvailabilitySettings
} from './bookingConstants';
import type {
  Appointment,
  Barber,
  BarberRecordEntry,
  BarberRecordProfile,
  AppointmentFeedback,
  Pet,
  Service,
  User
} from '../data/types';

type ProfileRow = Database['public']['Tables']['profiles']['Row'];
type PetRow = Database['public']['Tables']['pets']['Row'];
type ServiceRow = Database['public']['Tables']['services']['Row'];
type BarberRow = Database['public']['Tables']['barbers']['Row'];
type AppointmentRow = Database['public']['Tables']['appointments']['Row'];

type BarberRowExtended = BarberRow & {
  user_id?: string | null;
  availability_mode?: string | null;
  is_online?: boolean;
  accepting_bookings?: boolean;
  accept_today?: boolean;
  accept_upcoming?: boolean;
  off_duty_dates?: unknown;
  slot_interval_minutes?: number | null;
  session_start_time?: string | null;
  session_end_time?: string | null;
  avatar_url?: string | null;
};

export function parseOffDutyDates(value: unknown): string[] {
  if (Array.isArray(value)) {
    return normalizeOffDutyDates(
      value.filter((d): d is string => typeof d === 'string')
    );
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return [];
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return [];
    try {
      return parseOffDutyDates(JSON.parse(trimmed));
    } catch {
      return [];
    }
  }
  return [];
}

function mapLegacyMode(row: BarberRowExtended): BarberAvailabilityMode {
  const allowed = ['offline', 'online_now', 'today', 'upcoming'] as const;
  if (
    row.availability_mode &&
    (allowed as readonly string[]).includes(row.availability_mode)
  ) {
    return row.availability_mode as BarberAvailabilityMode;
  }
  if (row.is_online && row.accepting_bookings) return 'upcoming';
  if (row.is_online) return 'online_now';
  if (row.accepting_bookings) return 'upcoming';
  return 'offline';
}

function sessionFieldsFromRow(row: BarberRowExtended) {
  return {
    slotIntervalMinutes: row.slot_interval_minutes ?? undefined,
    sessionStartTime: row.session_start_time ?? undefined,
    sessionEndTime: row.session_end_time ?? undefined
  };
}

export function mapBarberAvailability(
  row: BarberRowExtended
): BarberAvailabilitySettings {
  const offDuty = parseOffDutyDates(row.off_duty_dates);
  const session = sessionFieldsFromRow(row);
  const hasOffDutyColumn = row.off_duty_dates !== undefined && row.off_duty_dates !== null;
  const hasAcceptFlags =
    row.accept_today !== undefined || row.accept_upcoming !== undefined;

  if (hasAcceptFlags || hasOffDutyColumn) {
    const accepting =
      Boolean(row.accept_today) ||
      Boolean(row.accept_upcoming) ||
      Boolean(row.accepting_bookings) ||
      mapLegacyMode(row) !== 'offline';
    return normalizeAvailabilitySettings({
      acceptingBookings: accepting,
      offDutyDates: offDuty,
      ...session
    });
  }

  const legacy = legacyModeToAvailability(mapLegacyMode(row));
  return normalizeAvailabilitySettings({
    ...legacy,
    offDutyDates: offDuty.length ? offDuty : legacy.offDutyDates,
    ...session
  });
}

export function mapProfile(row: ProfileRow): User {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    phone: row.phone ?? '',
    role: row.role
  };
}

export function mapPet(row: PetRow): Pet {
  return {
    id: row.id,
    ownerId: row.owner_id,
    name: row.name,
    species: row.species,
    breed: row.breed,
    age: row.age,
    weight: row.weight,
    medicalNotes: row.medical_notes ?? ''
  };
}

export function mapService(row: ServiceRow): Service {
  return {
    id: row.id,
    name: row.name,
    duration: row.duration,
    price: row.price,
    active: row.active
  };
}

export function mapBarber(row: BarberRow): Barber {
  const extended = row as BarberRowExtended;
  return {
    id: row.id,
    userId: extended.user_id ?? null,
    name: row.name,
    specialty: row.specialty,
    avatarUrl: extended.avatar_url ?? null,
    availability: mapBarberAvailability(extended) ?? DEFAULT_BARBER_AVAILABILITY
  };
}

export function mapAppointment(row: AppointmentRow): Appointment {
  return {
    id: row.id,
    petId: row.pet_id ?? null,
    ownerId: row.owner_id,
    serviceId: row.service_id,
    barberId: row.barber_id,
    date: row.date,
    time: row.time,
    status: row.status,
    notes: row.notes ?? undefined,
    visitNotes: row.visit_notes ?? undefined
  };
}

type BarberRecordProfileRow = {
  id: string;
  name: string;
  record_start_date: string;
  created_at: string;
};

type BarberRecordEntryRow = {
  id: string;
  profile_id: string;
  entry_date: string;
  walk_in_clients: number;
  online_clients: number;
  notes: string | null;
  created_at: string;
};

export function mapBarberRecordProfile(row: BarberRecordProfileRow): BarberRecordProfile {
  return {
    id: row.id,
    name: row.name,
    recordStartDate: row.record_start_date,
    createdAt: row.created_at
  };
}

export function mapBarberRecordEntry(row: BarberRecordEntryRow): BarberRecordEntry {
  return {
    id: row.id,
    profileId: row.profile_id,
    entryDate: row.entry_date,
    walkInClients: row.walk_in_clients,
    onlineClients: row.online_clients,
    notes: row.notes ?? undefined,
    createdAt: row.created_at
  };
}

type AppointmentFeedbackRow = {
  id: string;
  appointment_id: string | null;
  owner_id: string | null;
  client_name: string;
  barber_id: string | null;
  barber_name: string | null;
  rating: number;
  comment: string | null;
  created_at: string;
};

export function mapAppointmentFeedback(row: AppointmentFeedbackRow): AppointmentFeedback {
  return {
    id: row.id,
    appointmentId: row.appointment_id,
    ownerId: row.owner_id,
    clientName: row.client_name,
    barberId: row.barber_id,
    barberName: row.barber_name,
    rating: row.rating,
    comment: row.comment ?? undefined,
    createdAt: row.created_at
  };
}
