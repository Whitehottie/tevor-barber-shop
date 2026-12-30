import type { Database } from '../lib/database.types';
import { ACTIVE_APPOINTMENT_STATUSES } from '../lib/appointmentStatus';
import { walkInFields } from '../lib/barberRecords';
import { validateAvatar } from '../lib/avatar';
import { barberSignupAuth, supabase } from '../lib/supabase';
import {
  DEFAULT_BARBER_AVAILABILITY,
  availabilityToLegacyMode,
  isLegacyVetService,
  normalizeAvailabilitySettings,
  type BarberAvailabilitySettings
} from '../lib/bookingConstants';
import {
  mapAppointment,
  mapProfile,
  mapService,
  mapBarber,
  mapBarberRecordProfile,
  mapBarberRecordEntry,
  mapAppointmentFeedback
} from '../lib/mappers';
import type {
  Appointment,
  AppointmentFeedback,
  Barber,
  BarberRecordEntry,
  WalkInRecord,
  BarberRecordProfile,
  CreateProviderInput,
  Service,
  SignUpInput,
  User
} from './types';

type Tables = Database['public']['Tables'];
type BarberUpdate = Tables['barbers']['Update'];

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

export async function fetchServices(): Promise<Service[]> {
  const { data, error } = await supabase.from('services').select('*');
  if (error) throw error;
  return (data ?? []).map(mapService).filter(service => !isLegacyVetService(service.name));
}

type DeletableTable = 'appointments' | 'services' | 'barber_record_profiles' |
  'barber_record_entries' | 'appointment_feedback';

// RLS can filter out a DELETE without returning an error. Require the deleted ID.
async function deleteRow(table: DeletableTable, id: string): Promise<void> {
  const { data, error } = await supabase.from(table).delete().eq('id', id).select('id');
  if (error?.code === '23503') {
    throw new Error('This item is still linked to other records. No data was deleted.');
  }
  if (error) throw new Error(error.message);
  if (data?.length !== 1 || data[0].id !== id) {
    throw new Error('Deletion was not confirmed. Refresh the page and check your permissions.');
  }
}

export async function fetchBarbers(): Promise<Barber[]> {
  const { data, error } = await supabase.from('barbers').select('*');
  if (error) throw error;
  return (data ?? []).map(mapBarber);
}

export async function fetchAppointments(signal?: AbortSignal): Promise<Appointment[]> {
  const pageSize = 500;
  const appointments: Appointment[] = [];
  let lastId: string | undefined;

  while (!signal?.aborted) {
    const query = supabase.from('appointments').select('*').order('id').limit(pageSize);
    if (lastId) query.gt('id', lastId);
    const { data, error } = await (signal ? query.abortSignal(signal) : query);
    if (error) throw error;
    const rows = data ?? [];
    appointments.push(...rows.map(mapAppointment));
    if (rows.length < pageSize) break;
    lastId = rows[rows.length - 1].id;
  }

  return appointments;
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
  const role = metadata.role === 'provider' ? 'provider' : 'client';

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

type AuthFailure = { message?: string; status?: number; code?: string };

function isAuthRateLimit(error: AuthFailure) {
  return error.status === 429 || error.code === 'over_email_send_rate_limit' ||
    error.code === 'over_request_rate_limit' || /rate limit|too many/i.test(error.message ?? '');
}

function formatAuthError(error: AuthFailure): string {
  const msg = error.message ?? 'Authentication failed';
  const lower = msg.toLowerCase();

  if (lower.includes('email logins are disabled') || lower.includes('email provider is disabled')) {
    return [
      'Email sign-in is turned off in Supabase.',
      '',
      'Fix: Dashboard → Authentication → Sign In / Providers → Email → Enable → Save.'
    ].join('\n');
  }
  if (isAuthRateLimit(error)) {
    return 'Please wait a few minutes before trying again.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Open the verification link in your email before signing in. Check your spam folder too.';
  }
  if (error.code === 'email_address_not_authorized') {
    return 'The shop’s email service cannot send to this address yet. Please contact the shop.';
  }
  if (lower.includes('sending confirmation email')) {
    return 'Could not send the verification email. Check your address or contact the shop.';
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
    throw new Error(formatAuthError(error));
  }
  if (!data.user) return null;

  const metadata = data.user.user_metadata ?? {};
  const profile = await ensureProfileForAuthUser(
    data.user.id,
    data.user.email ?? email,
    metadata
  );
  if (!profile) return null;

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

async function registerAccount(input: SignUpInput, role: 'client' | 'provider') {
  const auth = role === 'provider' ? barberSignupAuth : supabase.auth;
  const email = input.email.trim().toLowerCase();
  const metadata = { name: input.name.trim(), phone: input.phone.trim(), role };
  const { data, error } = await withTimeout(
    auth.signUp({ email, password: input.password, options: { data: metadata } }),
    15000,
    'Sign up timed out. Check your connection and try again.'
  );
  if (error) throw new Error(formatAuthError(error));
  if (!data.user) throw new Error('Sign up failed. Please try again.');
  if (data.user.identities?.length === 0) {
    throw new Error('This email is already registered.');
  }
  if (role === 'provider' && data.session) {
    await barberSignupAuth.signOut({ scope: 'local' });
  }
  return { id: data.user.id, email, metadata, signedIn: !!data.session };
}

export async function signUpWithEmail(input: SignUpInput): Promise<User> {
  const { id, email, metadata, signedIn } = await registerAccount(input, 'client');
  if (!signedIn) throw new Error('Please confirm your email before signing in.');
  const profile = await ensureProfileForAuthUser(id, email, metadata);
  if (!profile) throw new Error('Your account was created. Please sign in to load your profile.');
  return profile;
}

export async function createProviderAccount(
  input: CreateProviderInput
): Promise<User> {
  const { id: userId } = await registerAccount(input, 'provider');
  const profile = await fetchProfile(userId);
  if (profile?.role !== 'provider') {
    throw new Error('Barber account created but the barber profile could not be loaded.');
  }

  try {
    await insertBarberRecord(
      {
        user_id: userId,
        name: input.name,
        specialty: input.specialty || 'Classic Cuts'
      },
      { ...DEFAULT_BARBER_AVAILABILITY, acceptingBookings: false }
    );
  } catch {
    throw new Error('Account created, but the barber profile could not be saved. Check the Barbers tab before trying again.');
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

export async function insertAppointment(
  appointment: Omit<Appointment, 'id'>
): Promise<Appointment> {
  const conflictMessage = 'You already have an active appointment. View it in My Appointments.';
  const { data: active, error: checkError } = await supabase
    .from('appointments')
    .select('id')
    .eq('owner_id', appointment.ownerId)
    .in('status', ACTIVE_APPOINTMENT_STATUSES)
    .limit(1);
  if (checkError) throw new Error('Could not check your appointments. Please try again.');
  if (active?.length) throw new Error(conflictMessage);

  const { data, error } = await supabase
    .from('appointments')
    .insert({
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

  // A second tab may have booked between the availability check and insert.
  if (error?.code === '23505' && error.message.includes('appointments_one_active_per_client')) {
    throw new Error(conflictMessage);
  }
  if (error?.code === '23P01') throw new Error('This time was just booked. Please choose another time.');
  if (error) throw new Error(error.message || 'Could not save appointment');
  return mapAppointment(data);
}

export async function updateAppointmentInDb(
  id: string,
  appointment: Partial<Appointment>
): Promise<Appointment> {
  const payload: Tables['appointments']['Update'] = {};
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

  const { data, error } = await supabase
    .from('appointments')
    .update(payload)
    .eq('id', id)
    .select()
    .maybeSingle();
  if (error?.code === '23P01') throw new Error('That time overlaps another booking. Please choose another time.');
  if (error) throw new Error(error.message);
  if (!data) throw new Error('The appointment could not be updated. Refresh and try again.');
  return mapAppointment(data);
}

export async function recordAppointmentCompletedToday(id: string): Promise<Appointment> {
  const { data, error } = await supabase.from('appointments')
    .update({ completed_at: new Date().toISOString() })
    .eq('id', id)
    .eq('status', 'completed')
    .is('completed_at', null)
    .select()
    .maybeSingle();
  if (error?.code === 'PGRST204' || error?.code === '42703' || (data && !data.completed_at)) {
    throw new Error('Run the latest add_appointment_completion_time.sql migration in Supabase to record completion dates.');
  }
  if (error) throw new Error(error.message);
  if (!data) throw new Error('This appointment could not be updated. It may already have a completion date.');
  return mapAppointment(data);
}

export async function deleteAppointmentFromDb(id: string): Promise<void> {
  await deleteRow('appointments', id);
}

export async function deleteAppointmentsFromDb(ids: string[]): Promise<string[]> {
  if (!ids.length) return [];
  const { data, error } = await supabase.from('appointments').delete().in('id', ids).select('id');
  if (error) throw new Error(error.message);
  return (data ?? []).map(row => row.id);
}

export async function hideClientAppointmentHistory(ownerId: string, ids: string[]): Promise<string[]> {
  const { data, error } = await supabase.from('appointments')
    .update({ hidden_from_client: true })
    .eq('owner_id', ownerId)
    .in('status', ['completed', 'cancelled'])
    .in('id', ids)
    .select('id');
  if (error) throw new Error(error.message);
  return (data ?? []).map(row => row.id);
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

export async function updateClientInDb(
  id: string,
  { name, phone }: Pick<User, 'name' | 'phone'>
): Promise<User> {
  const { data, error } = await supabase
    .from('profiles')
    .update({ name, phone })
    .eq('id', id)
    .eq('role', 'client')
    .select('*')
    .single();
  if (error || !data) {
    throw new Error('Could not update this client. Refresh the list and try again.');
  }
  return mapProfile(data);
}

export async function deleteClientAccountFromDb(id: string): Promise<void> {
  const { data, error } = await supabase.rpc('delete_client_account', { client_id: id });
  if (error?.code === 'PGRST202') {
    throw new Error('Run the updated supabase/migrations/admin_deletions.sql in Supabase to enable client deletion.');
  }
  if (error?.code === '23503') {
    throw new Error('This client still has linked records. No account was deleted.');
  }
  if (error) throw new Error(error.message);
  if (data !== id) throw new Error('The database did not confirm account deletion.');
}

export async function deleteBarberAccountFromDb(id: string): Promise<void> {
  const { data, error } = await supabase.rpc('delete_barber_account', { provider_id: id });
  if (error?.code === 'PGRST202') {
    throw new Error('Barber account deletion requires the admin_deletions.sql database migration.');
  }
  if (error?.code === '23503') {
    throw new Error('This barber still has linked records. No account was deleted.');
  }
  if (error) throw new Error(error.message);
  if (data !== id) throw new Error('The database did not confirm account deletion.');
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
  await deleteRow('services', id);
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

  const payloads: BarberUpdate[] = [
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

  const [complete, ...legacy] = payloads;
  const result = await supabase.from('barbers').update(complete).eq('id', id).select().single();
  if (!result.error) return mapBarber(result.data);
  if (!isUnknownColumnError(result.error)) throw result.error;

  let saved = false;
  for (const payload of legacy) {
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
): BarberUpdate[] {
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
  base: Tables['barbers']['Insert'],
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
  base: BarberUpdate,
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
  const base: Tables['barbers']['Insert'] = {
    name: vet.name,
    specialty: vet.specialty
  };
  if (vet.userId) base.user_id = vet.userId;
  return insertBarberRecord(
    base,
    vet.availability ?? DEFAULT_BARBER_AVAILABILITY
  );
}

export async function updateBarberInDb(
  id: string,
  updates: Partial<Pick<Barber, 'availability' | 'specialty' | 'name' | 'avatarUrl'>>
): Promise<Barber> {
  const base: BarberUpdate = {};
  if (updates.specialty !== undefined) base.specialty = updates.specialty;
  if (updates.name !== undefined) base.name = updates.name;
  if (updates.avatarUrl !== undefined) base.avatar_url = updates.avatarUrl;
  return patchBarberRecord(id, base, updates.availability);
}

const BARBER_AVATAR_BUCKET = 'barber-avatars';
function avatarExtension(file: File): string {
  const map: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif'
  };
  return map[file.type] ?? 'jpg';
}

async function uploadAvatarFile(path: string, file: File): Promise<string> {
  validateAvatar(file);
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

  return `${urlData.publicUrl}?t=${Date.now()}`;
}

// Admin and customer photos use account IDs, separate from the barber ID folders.
// Keeping the key constant also replaces the old photo when its format changes.
export async function fetchProfileAvatar(userId: string): Promise<string | null> {
  const folder = `profiles/${userId}`;
  const bucket = supabase.storage.from(BARBER_AVATAR_BUCKET);
  const { data, error } = await bucket.list(folder, { search: 'avatar' });
  if (error) throw new Error(error.message);
  const avatar = data.find(item => item.name === 'avatar');
  if (!avatar) return null;
  const { data: url } = bucket.getPublicUrl(`${folder}/avatar`);
  return `${url.publicUrl}?t=${encodeURIComponent(avatar.updated_at ?? Date.now())}`;
}

export async function saveProfileAvatar(userId: string, file: File | null): Promise<string | null> {
  const path = `profiles/${userId}/avatar`;
  if (file) return uploadAvatarFile(path, file);

  const { data, error } = await supabase.storage.from(BARBER_AVATAR_BUCKET).remove([path]);
  if (error) throw new Error(error.message);
  if (!data?.length && await fetchProfileAvatar(userId)) {
    throw new Error('Could not remove the profile picture.');
  }
  return null;
}

export async function uploadBarberAvatar(
  barberId: string,
  file: File
): Promise<Barber> {
  const avatarUrl = await uploadAvatarFile(`${barberId}/avatar.${avatarExtension(file)}`, file);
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

export async function fetchBarberRecordProfiles(signal?: AbortSignal): Promise<BarberRecordProfile[]> {
  const query = supabase
    .from('barber_record_profiles')
    .select('*')
    .order('name');
  const { data, error } = await (signal ? query.abortSignal(signal) : query);
  if (error) {
    throw new Error(
      error.message ??
        'Could not load barber records. Run supabase/migrations/add_barber_client_records.sql in Supabase.'
    );
  }
  return (data ?? []).map(mapBarberRecordProfile);
}

export async function insertBarberRecordProfile(owner: User, startDate: string): Promise<BarberRecordProfile> {
  const { data, error } = await supabase.from('barber_record_profiles')
    .insert({ owner_id: owner.id, name: owner.name.trim() || 'Barber', record_start_date: startDate })
    .select()
    .single();
  if (error?.code === '23505') throw new Error('This barber is already on the records list.');
  if (error || !data) throw new Error(error?.message ?? 'Could not add the barber to records.');
  return mapBarberRecordProfile(data);
}

export function deleteBarberRecordProfileFromDb(id: string): Promise<void> {
  return deleteRow('barber_record_profiles', id);
}

export async function fetchBarberRecordEntries(signal?: AbortSignal): Promise<BarberRecordEntry[]> {
  // Fetch the full history even when the server caps the number of rows per response.
  const entries: BarberRecordEntry[] = [];
  const pageSize = 500;
  let afterId: string | undefined;
  while (!signal?.aborted) {
    let query = supabase.from('barber_record_entries').select('*').order('id').limit(pageSize);
    if (afterId) query = query.gt('id', afterId);
    const { data, error } = await (signal ? query.abortSignal(signal) : query);
    if (error) throw new Error(error.message);
    if (!data.length) break;
    entries.push(...data.map(mapBarberRecordEntry));
    afterId = data[data.length - 1].id;
  }
  return entries;
}

const barberIncomeMigrationMessage =
  'Run supabase/migrations/add_barber_record_income.sql in Supabase to save income amounts.';

export async function insertBarberRecordEntry(
  entry: WalkInRecord & Pick<BarberRecordEntry, 'profileId' | 'entryDate'>
): Promise<BarberRecordEntry> {
  const { data, error } = await supabase
    .from('barber_record_entries')
    .insert({
      profile_id: entry.profileId,
      entry_date: entry.entryDate,
      ...walkInFields(entry)
    })
    .select()
    .single();
  if (error || !data) {
    if (isUnknownColumnError(error)) throw new Error(barberIncomeMigrationMessage);
    const msg = error?.message ?? 'Could not save daily record.';
    if (error?.code === '23505') {
      throw new Error('A record for that date already exists. Open it to edit the totals.');
    }
    throw new Error(msg);
  }
  return mapBarberRecordEntry(data);
}

export async function updateBarberRecordEntryInDb(
  id: string, entry: WalkInRecord
): Promise<BarberRecordEntry> {
  const { data, error } = await supabase
    .from('barber_record_entries')
    .update(walkInFields(entry))
    .eq('id', id)
    .select()
    .single();
  if (isUnknownColumnError(error)) throw new Error(barberIncomeMigrationMessage);
  if (error || !data) throw new Error(error?.message ?? 'Could not update the daily record.');
  return mapBarberRecordEntry(data);
}

export async function deleteBarberRecordEntryFromDb(id: string): Promise<void> {
  await deleteRow('barber_record_entries', id);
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
  await deleteRow('appointment_feedback', id);
}
