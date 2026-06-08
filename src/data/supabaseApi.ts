import { supabase } from '../lib/supabase';
import {
  DEFAULT_BARBER_AVAILABILITY,
  DEFAULT_LANDING_SERVICE,
  availabilityToLegacyMode,
  isLegacyVetService,
  normalizeAvailabilitySettings,
  normalizeOffDutyDates,
  type BarberAvailabilitySettings
} from '../lib/bookingConstants';
import {
  mapAppointment,
  mapPet,
  mapProfile,
  mapService,
  mapBarber,
  mapBarberRecordProfile,
  mapBarberRecordEntry,
  mapAppointmentFeedback
} from '../lib/mappers';
import type {
  Appointment,
  AppointmentStatus,
  AppointmentFeedback,
  Barber,
  BarberRecordEntry,
  BarberRecordProfile,
  CreateProviderInput,
  Pet,
  Service,
  SignUpInput,
  User
} from './types';

export async function fetchProfile(userId: string): Promise<User | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    console.error('fetchProfile error:', error.message);
    return null;
  }
  return data ? mapProfile(data) : null;
}

export async function fetchAllProfiles(): Promise<User[]> {
  const { data, error } = await supabase.from('profiles').select('*');
  if (error) throw error;
  return (data ?? []).map(mapProfile);
}

export async function fetchPets(): Promise<Pet[]> {
  const { data, error } = await supabase.from('pets').select('*');
  if (error) throw error;
  return (data ?? []).map(mapPet);
}

export async function fetchServices(): Promise<Service[]> {
  const { data, error } = await supabase.from('services').select('*');
  if (error) throw error;
  return (data ?? []).map(mapService);
}

function isHairCutService(name: string): boolean {
  const n = name.trim().toLowerCase();
  return n === 'hair cut' || n === 'haircut';
}

/** Remove legacy PawBook services; ensure Hair cut exists and is active */
export async function ensureBarberDefaultServices(
  services: Service[]
): Promise<Service[]> {
  const appointments = await fetchAppointments();
  const usedServiceIds = new Set(appointments.map((a) => a.serviceId));

  for (const s of services) {
    if (!isLegacyVetService(s.name)) continue;

    if (!usedServiceIds.has(s.id)) {
      try {
        await deleteServiceFromDb(s.id);
      } catch (err) {
        console.warn(`Could not delete legacy service "${s.name}":`, err);
        await updateServiceInDb(s.id, { active: false });
      }
    } else {
      await updateServiceInDb(s.id, { active: false });
    }
  }

  const refreshed = await fetchServices();
  let hairCut = refreshed.find((s) => isHairCutService(s.name));

  if (!hairCut) {
    await insertService({
      name: DEFAULT_LANDING_SERVICE.name,
      duration: DEFAULT_LANDING_SERVICE.duration,
      price: DEFAULT_LANDING_SERVICE.price,
      active: true
    });
  } else if (!hairCut.active) {
    await updateServiceInDb(hairCut.id, { active: true });
  }

  return fetchServices();
}

export async function fetchBarbers(): Promise<Barber[]> {
  const { data, error } = await supabase.from('barbers').select('*');
  if (error) throw error;
  return (data ?? []).map(mapBarber);
}

export async function fetchAppointments(): Promise<Appointment[]> {
  const { data, error } = await supabase.from('appointments').select('*');
  if (error) throw error;
  return (data ?? []).map(mapAppointment);
}

async function ensureProfileForAuthUser(
  userId: string,
  email: string,
  metadata: Record<string, unknown> = {}
): Promise<User | null> {
  const existing = await fetchProfile(userId);
  if (existing) return existing;

  const name = String(metadata.name ?? '');
  const phone = String(metadata.phone ?? '');
  const role = (metadata.role as User['role']) ?? 'client';

  const { data, error } = await supabase
    .from('profiles')
    .upsert({ id: userId, email, name, phone, role })
    .select()
    .single();

  if (error) {
    console.error('ensureProfileForAuthUser error:', error.message);
    return null;
  }
  return mapProfile(data);
}

async function ensureProfileWithRetry(
  userId: string,
  email: string,
  metadata: Record<string, unknown>,
  attempts = 5
): Promise<User | null> {
  for (let i = 0; i < attempts; i++) {
    const profile = await ensureProfileForAuthUser(userId, email, metadata);
    if (profile) return profile;
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  return null;
}

function formatAuthError(error: { message?: string; status?: number }): string {
  const msg = error.message ?? 'Authentication failed';
  const lower = msg.toLowerCase();

  if (lower.includes('email logins are disabled') || lower.includes('email provider is disabled')) {
    return [
      'Email sign-in is turned off in Supabase.',
      '',
      'Fix: Dashboard → Authentication → Sign In / Providers → Email → Enable → Save.'
    ].join('\n');
  }
  if (lower.includes('rate limit') || lower.includes('too many')) {
    return [
      'Supabase email rate limit reached (too many sign-up attempts).',
      '',
      '1. Supabase Dashboard → Authentication → Providers → Email',
      '2. Turn OFF "Confirm email" → Save',
      '3. Wait about 1 hour, then try again — or use Sign in if you already registered.'
    ].join('\n');
  }
  if (
    lower.includes('already registered') ||
    lower.includes('already been registered') ||
    lower.includes('user already exists')
  ) {
    return 'This email is already registered. Please sign in instead.';
  }
  if (lower.includes('invalid') && lower.includes('email')) {
    return 'Invalid email address. Use a format like name@example.com';
  }
  if (lower.includes('password')) {
    return msg;
  }
  return msg;
}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(message)), ms)
    )
  ]);
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<User | null> {
  const { data, error } = await withTimeout(
    supabase.auth.signInWithPassword({ email, password }),
    15000,
    'Sign in timed out. Check your internet and Supabase URL in .env'
  );

  if (error) {
    console.error('signInWithPassword:', error.message);
    throw new Error(formatAuthError(error));
  }
  if (!data.user) return null;

  const metadata = data.user.user_metadata ?? {};
  let profile = await ensureProfileForAuthUser(
    data.user.id,
    data.user.email ?? email,
    metadata
  );
  if (!profile) return null;

  const metaRole = metadata.role as User['role'] | undefined;
  if (
    metaRole &&
    metaRole !== profile.role &&
    ['client', 'provider', 'admin'].includes(metaRole)
  ) {
    await updateProfileInDb(profile.id, { role: metaRole });
    profile = { ...profile, role: metaRole };
  }

  try {
    return await ensureProviderAccountReady(profile);
  } catch (err) {
    console.error('ensureProviderAccountReady:', err);
    return profile;
  }
}

/** Upgrade client→provider when a barber row exists; ensure barbers link */
export async function ensureProviderAccountReady(user: User): Promise<User> {
  let profile = user;

  if (profile.role === 'client') {
    const barbers = await fetchBarbers();
    const linked =
      findBarberForUser(barbers, profile.id) ??
      barbers.find((b) => !b.userId && namesMatch(b.name, profile.name));
    if (linked) {
      if (!linked.userId) {
        await linkBarberUserId(linked.id, profile.id);
      }
      await updateProfileInDb(profile.id, { role: 'provider' });
      profile = { ...profile, role: 'provider' };
    }
  }

  if (profile.role === 'provider') {
    try {
      await ensureBarberProfileForProvider(profile);
    } catch (err) {
      console.error('ensureBarberProfileForProvider:', err);
    }
  }

  return profile;
}

export async function signUpWithEmail(input: SignUpInput): Promise<User> {
  const email = input.email.trim().toLowerCase();

  const { data, error } = await withTimeout(
    supabase.auth.signUp({
      email,
      password: input.password,
      options: {
        data: {
          name: input.name,
          phone: input.phone,
          role: input.role
        }
      }
    }),
    15000,
    'Sign up timed out. Check your connection and try again.'
  );

  if (error) {
    throw new Error(formatAuthError(error));
  }
  if (!data.user) {
    throw new Error('Sign up failed. Please try again.');
  }

  if (data.user.identities && data.user.identities.length === 0) {
    throw new Error('This email is already registered. Please sign in instead.');
  }

  if (!data.session) {
    throw new Error(
      'Account created but email confirmation is required. Check your inbox, or disable "Confirm email" under Supabase → Authentication → Email.'
    );
  }

  const profile = await ensureProfileWithRetry(data.user.id, email, {
    name: input.name,
    phone: input.phone,
    role: input.role
  });

  if (!profile) {
    throw new Error(
      'Account was created but the profile could not be set up. In Supabase SQL Editor, run supabase/fix-missing-profiles.sql, then try signing in.'
    );
  }

  return profile;
}

export async function createProviderAccount(
  input: CreateProviderInput
): Promise<User> {
  const {
    data: { session: adminSession }
  } = await supabase.auth.getSession();

  const email = input.email.trim().toLowerCase();

  const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
    email,
    password: input.password,
    options: {
      data: {
        name: input.name,
        phone: input.phone,
        role: 'provider'
      }
    }
  });

  if (signUpError) throw new Error(formatAuthError(signUpError));
  if (!signUpData.user) {
    throw new Error('Could not create barber account.');
  }

  const userId = signUpData.user.id;

  // Restore admin session before DB writes (barber row requires admin RLS)
  if (adminSession) {
    await supabase.auth.setSession({
      access_token: adminSession.access_token,
      refresh_token: adminSession.refresh_token
    });
  }

  const { error: profileError } = await supabase.from('profiles').upsert({
    id: userId,
    email,
    name: input.name,
    phone: input.phone,
    role: 'provider'
  });
  if (profileError) {
    throw new Error(`Profile setup failed: ${profileError.message}`);
  }

  try {
    await insertBarberRecord(
      {
        user_id: userId,
        name: input.name,
        specialty: input.specialty || 'Classic Cuts'
      },
      'upcoming'
    );
  } catch (err) {
    throw new Error(
      `Barber profile failed: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  const profile = await fetchProfile(userId);
  if (!profile) {
    throw new Error('Barber account created but profile could not be loaded.');
  }
  return profile;
}

export async function signOutUser(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

/** Verify current password, then set a new one (user must be signed in). */
export async function changePasswordForUser(
  email: string,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  if (newPassword.length < 6) {
    throw new Error('New password must be at least 6 characters.');
  }

  const { error: verifyError } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password: currentPassword
  });
  if (verifyError) {
    throw new Error('Current password is incorrect.');
  }

  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) throw new Error(formatAuthError(error));
}

export async function insertPet(pet: Omit<Pet, 'id'>): Promise<Pet> {
  const { data, error } = await supabase
    .from('pets')
    .insert({
      owner_id: pet.ownerId,
      name: pet.name,
      species: pet.species,
      breed: pet.breed,
      age: pet.age,
      weight: pet.weight,
      medical_notes: pet.medicalNotes
    })
    .select()
    .single();
  if (error) throw error;
  return mapPet(data);
}

export async function updatePetInDb(
  id: string,
  pet: Partial<Pet>
): Promise<void> {
  const { error } = await supabase
    .from('pets')
    .update({
      name: pet.name,
      species: pet.species,
      breed: pet.breed,
      age: pet.age,
      weight: pet.weight,
      medical_notes: pet.medicalNotes
    })
    .eq('id', id);
  if (error) throw error;
}

export async function deletePetFromDb(id: string): Promise<void> {
  const { error } = await supabase.from('pets').delete().eq('id', id);
  if (error) throw error;
}

export async function insertAppointment(
  appointment: Omit<Appointment, 'id'>
): Promise<Appointment> {
  const { data, error } = await supabase
    .from('appointments')
    .insert({
      pet_id: appointment.petId ?? null,
      owner_id: appointment.ownerId,
      service_id: appointment.serviceId,
      barber_id: appointment.barberId,
      date: appointment.date,
      time: appointment.time,
      status: appointment.status,
      notes: appointment.notes ?? null,
      visit_notes: appointment.visitNotes ?? null
    })
    .select()
    .single();

  if (error) {
    const msg = error.message ?? 'Could not save appointment';
    if (msg.includes('pet_id') || msg.includes('null value')) {
      throw new Error(
        'Database still requires pet records. Run supabase/migrations/barber_system_fixes.sql in Supabase SQL Editor, then try again.'
      );
    }
    throw new Error(msg);
  }
  return mapAppointment(data);
}

export async function updateAppointmentInDb(
  id: string,
  appointment: Partial<Appointment>
): Promise<void> {
  const payload: Record<string, unknown> = {};
  if (appointment.petId !== undefined) payload.pet_id = appointment.petId;
  if (appointment.serviceId !== undefined) payload.service_id = appointment.serviceId;
  if (appointment.barberId !== undefined) {
    payload.barber_id = appointment.barberId;
  }
  if (appointment.date !== undefined) payload.date = appointment.date;
  if (appointment.time !== undefined) payload.time = appointment.time;
  if (appointment.status !== undefined) payload.status = appointment.status;
  if (appointment.notes !== undefined) payload.notes = appointment.notes ?? null;
  if (appointment.visitNotes !== undefined) {
    payload.visit_notes = appointment.visitNotes ?? null;
  }

  const { error } = await supabase
    .from('appointments')
    .update(payload)
    .eq('id', id);
  if (error) throw error;
}

export async function cancelAppointmentInDb(id: string): Promise<void> {
  await updateAppointmentInDb(id, { status: 'cancelled' as AppointmentStatus });
}

export async function deleteAppointmentFromDb(id: string): Promise<void> {
  const { error } = await supabase.from('appointments').delete().eq('id', id);
  if (error) throw new Error(error.message ?? 'Could not delete appointment');
}

export async function deleteAppointmentsFromDb(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const { error } = await supabase.from('appointments').delete().in('id', ids);
  if (error) {
    throw new Error(
      error.message ??
        'Could not delete appointments. Run supabase/migrations/add_appointment_delete_policies.sql in Supabase.'
    );
  }
}

export async function updateProfileInDb(
  id: string,
  user: Partial<User>
): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update({
      name: user.name,
      phone: user.phone,
      email: user.email,
      role: user.role
    })
    .eq('id', id);
  if (error) throw error;
}

export async function deleteProfileFromDb(id: string): Promise<void> {
  const { error } = await supabase.from('profiles').delete().eq('id', id);
  if (error) throw error;
}

export async function insertService(
  service: Omit<Service, 'id'>
): Promise<Service> {
  const { data, error } = await supabase
    .from('services')
    .insert({
      name: service.name,
      duration: service.duration,
      price: service.price,
      active: service.active
    })
    .select()
    .single();
  if (error) throw error;
  return mapService(data);
}

export async function updateServiceInDb(
  id: string,
  service: Partial<Service>
): Promise<void> {
  const { error } = await supabase
    .from('services')
    .update({
      name: service.name,
      duration: service.duration,
      price: service.price,
      active: service.active
    })
    .eq('id', id);
  if (error) throw error;
}

export async function deleteServiceFromDb(id: string): Promise<void> {
  const { error } = await supabase.from('services').delete().eq('id', id);
  if (error) throw error;
}

function isUnknownColumnError(error: { message?: string } | null): boolean {
  const msg = error?.message ?? '';
  return /Could not find the '[^']+' column/.test(msg);
}

/** Apply every compatible slice so off_duty_dates is not dropped on partial schemas */
function scheduleDbFields(settings: BarberAvailabilitySettings) {
  const n = normalizeAvailabilitySettings(settings);
  return {
    slot_interval_minutes: n.slotIntervalMinutes,
    session_start_time: n.sessionStartTime,
    session_end_time: n.sessionEndTime
  };
}

async function persistBarberAvailability(
  id: string,
  settings: BarberAvailabilitySettings
): Promise<Barber> {
  const normalized = normalizeAvailabilitySettings(settings);
  const accepting = normalized.acceptingBookings;
  const offDuty = normalized.offDutyDates;
  const mode = availabilityToLegacyMode(normalized);
  const schedule = scheduleDbFields(normalized);

  const payloads: Record<string, unknown>[] = [
    {
      accept_today: accepting,
      accept_upcoming: accepting,
      off_duty_dates: offDuty,
      availability_mode: mode,
      is_online: false,
      accepting_bookings: accepting,
      ...schedule
    },
    { off_duty_dates: offDuty, ...schedule },
    { accept_today: accepting, accept_upcoming: accepting, ...schedule },
    { availability_mode: mode, accepting_bookings: accepting },
    { ...schedule }
  ];

  let saved = false;
  for (const payload of payloads) {
    const { error } = await supabase
      .from('barbers')
      .update(payload)
      .eq('id', id);
    if (!error) saved = true;
    else if (!isUnknownColumnError(error)) throw error;
  }

  if (!saved) {
    throw new Error(
      'Could not save availability. Run supabase/migrations/barber_availability_v2.sql and add_barber_session_schedule.sql in Supabase.'
    );
  }

  const { data, error } = await supabase
    .from('barbers')
    .select('*')
    .eq('id', id)
    .single();
  if (error || !data) throw error ?? new Error('Failed to reload barber profile');
  return mapBarber(data);
}

function availabilityPayloadVariants(
  settings: BarberAvailabilitySettings
): Record<string, unknown>[] {
  const normalized = normalizeAvailabilitySettings(settings);
  const mode = availabilityToLegacyMode(normalized);
  const offDuty = normalized.offDutyDates;
  const accepting = normalized.acceptingBookings;
  const schedule = scheduleDbFields(normalized);
  return [
    {
      accept_today: accepting,
      accept_upcoming: accepting,
      off_duty_dates: offDuty,
      availability_mode: mode,
      is_online: false,
      accepting_bookings: accepting,
      ...schedule
    },
    { off_duty_dates: offDuty, ...schedule },
    { accept_today: accepting, accept_upcoming: accepting, ...schedule },
    { availability_mode: mode, ...schedule },
    { ...schedule },
    {}
  ];
}

async function insertBarberRecord(
  base: Record<string, unknown>,
  availability: BarberAvailabilitySettings = DEFAULT_BARBER_AVAILABILITY
): Promise<Barber> {
  let lastError: { message?: string } | null = null;
  for (const extra of availabilityPayloadVariants(availability)) {
    const { data, error } = await supabase
      .from('barbers')
      .insert({ ...base, ...extra })
      .select()
      .single();
    if (!error && data) return mapBarber(data);
    if (error && !isUnknownColumnError(error)) throw error;
    lastError = error;
  }
  throw new Error(lastError?.message ?? 'Could not create barber profile');
}

async function patchBarberRecord(
  id: string,
  base: Record<string, unknown>,
  availability?: BarberAvailabilitySettings
): Promise<Barber> {
  if (Object.keys(base).length > 0) {
    const { error } = await supabase.from('barbers').update(base).eq('id', id);
    if (error) throw error;
  }

  if (availability !== undefined) {
    return persistBarberAvailability(id, availability);
  }

  const { data, error } = await supabase
    .from('barbers')
    .select('*')
    .eq('id', id)
    .single();
  if (error || !data) throw error ?? new Error('Could not update barber profile');
  return mapBarber(data);
}

export async function insertBarber(
  vet: Omit<Barber, 'id'>
): Promise<Barber> {
  const base: Record<string, unknown> = {
    name: vet.name,
    specialty: vet.specialty
  };
  if (vet.userId) base.user_id = vet.userId;
  return insertBarberRecord(
    base,
    vet.availability ?? DEFAULT_BARBER_AVAILABILITY
  );
}

export async function deleteBarberFromDb(id: string): Promise<void> {
  const { error } = await supabase.from('barbers').delete().eq('id', id);
  if (error) throw error;
}

export async function updateBarberInDb(
  id: string,
  updates: Partial<Pick<Barber, 'availability' | 'specialty' | 'name' | 'avatarUrl'>>
): Promise<Barber> {
  const base: Record<string, unknown> = {};
  if (updates.specialty !== undefined) base.specialty = updates.specialty;
  if (updates.name !== undefined) base.name = updates.name;
  if (updates.avatarUrl !== undefined) base.avatar_url = updates.avatarUrl;
  return patchBarberRecord(id, base, updates.availability);
}

const BARBER_AVATAR_BUCKET = 'barber-avatars';
const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
const AVATAR_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

function avatarExtension(file: File): string {
  const map: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif'
  };
  return map[file.type] ?? 'jpg';
}

export async function uploadBarberAvatar(
  barberId: string,
  file: File
): Promise<Barber> {
  if (!AVATAR_MIME_TYPES.includes(file.type)) {
    throw new Error('Use JPG, PNG, WebP, or GIF.');
  }
  if (file.size > AVATAR_MAX_BYTES) {
    throw new Error('Image must be 2 MB or smaller.');
  }

  const ext = avatarExtension(file);
  const path = `${barberId}/avatar.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(BARBER_AVATAR_BUCKET)
    .upload(path, file, { upsert: true, contentType: file.type });

  if (uploadError) {
    throw new Error(
      uploadError.message.includes('Bucket not found')
        ? 'Storage not set up. Run supabase/migrations/add_barber_avatar.sql in Supabase.'
        : uploadError.message
    );
  }

  const { data: urlData } = supabase.storage
    .from(BARBER_AVATAR_BUCKET)
    .getPublicUrl(path);

  const avatarUrl = `${urlData.publicUrl}?t=${Date.now()}`;
  return updateBarberInDb(barberId, { avatarUrl });
}

export async function removeBarberAvatar(barberId: string): Promise<Barber> {
  const barbers = await fetchBarbers();
  const barber = barbers.find((b) => b.id === barberId);
  if (barber?.avatarUrl) {
    const paths = ['jpg', 'png', 'webp', 'gif'].map((e) => `${barberId}/avatar.${e}`);
    await supabase.storage.from(BARBER_AVATAR_BUCKET).remove(paths);
  }
  return updateBarberInDb(barberId, { avatarUrl: null });
}

function normalizePersonName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

function namesMatch(a: string, b: string): boolean {
  const na = normalizePersonName(a);
  const nb = normalizePersonName(b);
  if (na === nb) return true;
  if (na.length >= 3 && nb.length >= 3) {
    return na.includes(nb) || nb.includes(na);
  }
  return false;
}

export function findBarberForUser(
  barbers: Barber[],
  userId: string
): Barber | undefined {
  return barbers.find((b) => b.userId === userId);
}

/** Resolve barber row for logged-in provider (by user_id or name) */
export function resolveProviderBarber(
  user: User | null,
  barbers: Barber[]
): Barber | undefined {
  if (!user) return undefined;
  const byUserId = findBarberForUser(barbers, user.id);
  if (byUserId) return byUserId;
  return barbers.find((b) => b.userId === user.id || namesMatch(b.name, user.name));
}

async function linkBarberUserId(barberId: string, userId: string): Promise<Barber> {
  const { data, error } = await supabase
    .from('barbers')
    .update({ user_id: userId })
    .eq('id', barberId)
    .select()
    .single();
  if (error) throw error;
  return mapBarber(data);
}

/**
 * Ensures every provider account has a linked row in barbers (barbers).
 * Creates, links by name, or returns existing — requires provider insert/update RLS.
 */
export async function ensureBarberProfileForProvider(user: User): Promise<Barber> {
  let barbers = await fetchBarbers();

  let barber = findBarberForUser(barbers, user.id);
  if (barber) return barber;

  const orphanByName = barbers.find((b) => !b.userId && namesMatch(b.name, user.name));
  if (orphanByName) {
    return linkBarberUserId(orphanByName.id, user.id);
  }

  let insertError: unknown = null;
  try {
    return await insertBarberRecord(
      {
        user_id: user.id,
        name: user.name,
        specialty: 'Classic Cuts'
      },
      DEFAULT_BARBER_AVAILABILITY
    );
  } catch (err) {
    insertError = err;
    console.error('ensureBarberProfileForProvider insert:', err);
  }

  barbers = await fetchBarbers();
  barber = resolveProviderBarber(user, barbers);
  if (barber?.userId === user.id) {
    return barber;
  }

  throw new Error(
    insertError instanceof Error
      ? insertError.message
      : 'Could not link barber profile. Ask admin to match your name to your barber listing, or run supabase/migrations/barber_system_fixes.sql in Supabase.'
  );
}

export async function fetchBarberRecordProfiles(): Promise<BarberRecordProfile[]> {
  const { data, error } = await supabase
    .from('barber_record_profiles')
    .select('*')
    .order('name');
  if (error) {
    throw new Error(
      error.message ??
        'Could not load barber records. Run supabase/migrations/add_barber_client_records.sql in Supabase.'
    );
  }
  return (data ?? []).map(mapBarberRecordProfile);
}

export async function fetchBarberRecordEntries(): Promise<BarberRecordEntry[]> {
  const { data, error } = await supabase
    .from('barber_record_entries')
    .select('*')
    .order('entry_date', { ascending: false });
  if (error) throw new Error(error.message ?? 'Could not load record entries.');
  return (data ?? []).map(mapBarberRecordEntry);
}

export async function insertBarberRecordProfile(
  name: string,
  recordStartDate: string
): Promise<BarberRecordProfile> {
  const { data, error } = await supabase
    .from('barber_record_profiles')
    .insert({ name: name.trim(), record_start_date: recordStartDate })
    .select()
    .single();
  if (error || !data) throw new Error(error?.message ?? 'Could not create barber record.');
  return mapBarberRecordProfile(data);
}

export async function deleteBarberRecordProfileFromDb(id: string): Promise<void> {
  const { error } = await supabase.from('barber_record_profiles').delete().eq('id', id);
  if (error) throw error;
}

export async function insertBarberRecordEntry(
  entry: Omit<BarberRecordEntry, 'id' | 'createdAt'>
): Promise<BarberRecordEntry> {
  const { data, error } = await supabase
    .from('barber_record_entries')
    .insert({
      profile_id: entry.profileId,
      entry_date: entry.entryDate,
      walk_in_clients: entry.walkInClients,
      online_clients: entry.onlineClients,
      notes: entry.notes ?? null
    })
    .select()
    .single();
  if (error || !data) {
    const msg = error?.message ?? 'Could not save daily record.';
    if (msg.includes('unique') || msg.includes('duplicate')) {
      throw new Error('A record for that date already exists. Delete it first or pick another date.');
    }
    throw new Error(msg);
  }
  return mapBarberRecordEntry(data);
}

export async function deleteBarberRecordEntryFromDb(id: string): Promise<void> {
  const { error } = await supabase.from('barber_record_entries').delete().eq('id', id);
  if (error) throw error;
}

export async function fetchAppointmentFeedback(): Promise<AppointmentFeedback[]> {
  const { data, error } = await supabase
    .from('appointment_feedback')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) {
    throw new Error(
      error.message ??
        'Could not load feedback. Run supabase/migrations/add_appointment_feedback.sql in Supabase.'
    );
  }
  return (data ?? []).map(mapAppointmentFeedback);
}

export async function insertAppointmentFeedback(
  feedback: Omit<AppointmentFeedback, 'id' | 'createdAt'>
): Promise<AppointmentFeedback> {
  const { data, error } = await supabase
    .from('appointment_feedback')
    .insert({
      appointment_id: feedback.appointmentId ?? null,
      owner_id: feedback.ownerId ?? null,
      client_name: feedback.clientName,
      barber_id: feedback.barberId ?? null,
      barber_name: feedback.barberName ?? null,
      rating: feedback.rating,
      comment: feedback.comment ?? null
    })
    .select()
    .single();
  if (error || !data) {
    const msg = error?.message ?? 'Could not save feedback.';
    if (msg.includes('unique') || msg.includes('duplicate')) {
      throw new Error('Feedback was already submitted for this appointment.');
    }
    throw new Error(msg);
  }
  return mapAppointmentFeedback(data);
}

export async function deleteAppointmentFeedbackFromDb(id: string): Promise<void> {
  const { error } = await supabase.from('appointment_feedback').delete().eq('id', id);
  if (error) throw error;
}
