/** Barber shop branding and booking slot configuration */
export const BRAND_NAME = "Tevor's BarberShop";
export const BRAND_TAGLINE = 'Sharp cuts. Easy booking.';

/** Default session when barber has not customized */
export const DEFAULT_SLOT_INTERVAL_MINUTES = 30;
export const DEFAULT_SESSION_START = '9:00 AM';
export const DEFAULT_SESSION_END = '4:00 PM';

/** Minutes between each bookable appointment slot (legacy global default) */
export const SLOT_INTERVAL_MINUTES = DEFAULT_SLOT_INTERVAL_MINUTES;

export const ALLOWED_SLOT_INTERVALS = [5, 10, 15, 20, 30, 45, 60] as const;

const OPEN_MINUTES = 9 * 60;
const CLOSE_MINUTES = 16 * 60;
const LUNCH_START = 12 * 60;
const LUNCH_END = 13 * 60;

export function formatSlot(minutesFromMidnight: number): string {
  const hour24 = Math.floor(minutesFromMidnight / 60);
  const minute = minutesFromMidnight % 60;
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 || 12;
  return `${hour12}:${minute.toString().padStart(2, '0')} ${period}`;
}

/** Parse "9:00 AM" / "12:30 PM" to minutes from midnight */
export function parseTimeLabel(label: string): number | null {
  const m = label.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!m) return null;
  let hour = parseInt(m[1], 10);
  const minute = parseInt(m[2], 10);
  const period = m[3].toUpperCase();
  if (hour < 1 || hour > 12 || minute < 0 || minute > 59) return null;
  if (period === 'AM') {
    if (hour === 12) hour = 0;
  } else if (hour !== 12) {
    hour += 12;
  }
  return hour * 60 + minute;
}

export function normalizeSlotInterval(minutes: number): number {
  const n = Math.round(minutes);
  if ((ALLOWED_SLOT_INTERVALS as readonly number[]).includes(n)) return n;
  return DEFAULT_SLOT_INTERVAL_MINUTES;
}

export function normalizeSessionTime(
  label: string,
  fallback: string
): string {
  const parsed = parseTimeLabel(label);
  if (parsed === null) return fallback;
  return formatSlot(parsed);
}

export function generateTimeSlotsForSession(
  startLabel: string,
  endLabel: string,
  intervalMinutes: number
): string[] {
  const start = parseTimeLabel(startLabel);
  const end = parseTimeLabel(endLabel);
  const interval = normalizeSlotInterval(intervalMinutes);
  if (start === null || end === null || start >= end) return [];

  const slots: string[] = [];
  for (let t = start; t < end; t += interval) {
    slots.push(formatSlot(t));
  }
  return slots;
}

/** Legacy global slots (30 min, 9–4 with lunch) — used only as fallback */
export function generateTimeSlots(): string[] {
  const slots: string[] = [];
  for (
    let t = OPEN_MINUTES;
    t <= CLOSE_MINUTES;
    t += SLOT_INTERVAL_MINUTES
  ) {
    if (t >= LUNCH_START && t < LUNCH_END) continue;
    slots.push(formatSlot(t));
  }
  return slots;
}

export const BOOKING_TIME_SLOTS = generateTimeSlots();

/** Primary service shown on the landing page */
export const DEFAULT_LANDING_SERVICE = {
  name: 'Hair cut',
  duration: 30,
  price: 350
} as const;

/** Legacy PawBook / veterinary seed service names (removed from admin & DB) */
export const LEGACY_VET_SERVICE_NAMES = [
  'Wellness Exam',
  'Vaccination',
  'Dental Cleaning',
  'Spay/Neuter Surgery',
  'Microchipping',
  'Flea & Tick Treatment',
  'Deworming',
  'Blood Work / Lab Tests',
  'X-Ray / Imaging',
  'Emergency Care',
  'Grooming',
  'Nail Trimming',
  'Ear Cleaning',
  'Allergy Testing',
  'Nutritional Counseling'
] as const;

export function isLegacyVetService(name: string): boolean {
  return (LEGACY_VET_SERVICE_NAMES as readonly string[]).includes(name);
}

export const BARBER_SPECIALTIES = [
  'Classic Cuts',
  'Fades & Tapers',
  'Beard & Grooming',
  'Kids Cuts',
  'Styling & Color'
] as const;

/** @deprecated Legacy DB enum */
export type BarberAvailabilityMode =
  | 'offline'
  | 'online_now'
  | 'today'
  | 'upcoming';

/** Barber booking: online for today + upcoming, minus off-duty dates */
export interface BarberAvailabilitySettings {
  /** When true, clients can book today through 60 days ahead */
  acceptingBookings: boolean;
  /** YYYY-MM-DD dates blocked from booking */
  offDutyDates: string[];
  /** Minutes between bookable slots (e.g. 10, 15, 30) */
  slotIntervalMinutes: number;
  /** Session start time label, e.g. "9:00 AM" */
  sessionStartTime: string;
  /** Session end time label, e.g. "5:00 PM" — last slot starts before this */
  sessionEndTime: string;
}

export const DEFAULT_BARBER_AVAILABILITY: BarberAvailabilitySettings = {
  acceptingBookings: true,
  offDutyDates: [],
  slotIntervalMinutes: DEFAULT_SLOT_INTERVAL_MINUTES,
  sessionStartTime: DEFAULT_SESSION_START,
  sessionEndTime: DEFAULT_SESSION_END
};

/** How far ahead clients may book */
export const MAX_BOOKING_DAYS_AHEAD = 60;

export function getLocalDateString(date = new Date()): string {
  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60 * 1000);
  return local.toISOString().split('T')[0];
}

export function getMaxBookableDateString(): string {
  const d = new Date();
  d.setDate(d.getDate() + MAX_BOOKING_DAYS_AHEAD);
  return getLocalDateString(d);
}

export function normalizeOffDutyDates(dates: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const d of dates) {
    const trimmed = d.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) continue;
    if (seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
  }
  return out.sort();
}

export function normalizeAvailabilitySettings(
  settings: Partial<BarberAvailabilitySettings>
): BarberAvailabilitySettings {
  const start = normalizeSessionTime(
    settings.sessionStartTime ?? DEFAULT_SESSION_START,
    DEFAULT_SESSION_START
  );
  const end = normalizeSessionTime(
    settings.sessionEndTime ?? DEFAULT_SESSION_END,
    DEFAULT_SESSION_END
  );
  let sessionStartTime = start;
  let sessionEndTime = end;
  if (parseTimeLabel(sessionStartTime)! >= parseTimeLabel(sessionEndTime)!) {
    sessionStartTime = DEFAULT_SESSION_START;
    sessionEndTime = DEFAULT_SESSION_END;
  }
  return {
    acceptingBookings: settings.acceptingBookings ?? false,
    offDutyDates: normalizeOffDutyDates(settings.offDutyDates ?? []),
    slotIntervalMinutes: normalizeSlotInterval(
      settings.slotIntervalMinutes ?? DEFAULT_SLOT_INTERVAL_MINUTES
    ),
    sessionStartTime,
    sessionEndTime
  };
}

export function getSessionSlots(
  settings: BarberAvailabilitySettings
): string[] {
  const normalized = normalizeAvailabilitySettings(settings);
  return generateTimeSlotsForSession(
    normalized.sessionStartTime,
    normalized.sessionEndTime,
    normalized.slotIntervalMinutes
  );
}

export function getSessionScheduleLabel(
  settings: BarberAvailabilitySettings
): string {
  const n = normalizeAvailabilitySettings(settings);
  return `${n.sessionStartTime} – ${n.sessionEndTime}, ${n.slotIntervalMinutes}-min slots`;
}

export function isBarberListedForBooking(
  settings: BarberAvailabilitySettings
): boolean {
  return settings.acceptingBookings;
}

/** Only barbers with a real login (user_id) can receive bookings */
export function isLinkedBarber(barber: { userId?: string | null }): boolean {
  return Boolean(barber.userId);
}

export function isOffDutyOnDate(
  settings: BarberAvailabilitySettings,
  date: string
): boolean {
  return normalizeOffDutyDates(settings.offDutyDates).includes(date);
}

export function canBookBarberOnDate(
  settings: BarberAvailabilitySettings,
  date: string
): boolean {
  if (!settings.acceptingBookings) return false;
  const today = getLocalDateString();
  if (date < today || date > getMaxBookableDateString()) return false;
  if (isOffDutyOnDate(settings, date)) return false;
  return true;
}

export function getAvailabilityLabel(
  settings: BarberAvailabilitySettings
): string {
  if (!settings.acceptingBookings) return 'On Leave';
  const count = normalizeOffDutyDates(settings.offDutyDates).length;
  if (count === 0) return 'Available';
  return `Available (${count} off-duty)`;
}

function filterPastSlotsForToday(
  date: string,
  slots: string[]
): string[] {
  const today = getLocalDateString();
  if (date !== today) return slots;
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  return slots.filter((slot) => {
    const m = parseTimeLabel(slot);
    return m !== null && m > nowMinutes;
  });
}

/** Time slots for a barber on a given date (excludes booked; hides past times on today) */
export function getBookableSlotsForDate(
  settings: BarberAvailabilitySettings,
  date: string,
  bookedTimes: string[]
): string[] {
  if (!canBookBarberOnDate(settings, date)) return [];
  const normalized = normalizeAvailabilitySettings(settings);
  const slots = filterPastSlotsForToday(
    date,
    getSessionSlots(normalized)
  );
  return slots.filter((t) => !bookedTimes.includes(t));
}

export function sortDateStrings(dates: string[]): string[] {
  return normalizeOffDutyDates(dates);
}

export function formatDisplayDate(dateStr: string): string {
  return new Date(dateStr + 'T12:00:00').toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

export function legacyModeToAvailability(
  mode: BarberAvailabilityMode
): BarberAvailabilitySettings {
  switch (mode) {
    case 'today':
    case 'online_now':
    case 'upcoming':
      return { ...DEFAULT_BARBER_AVAILABILITY, acceptingBookings: true };
    case 'offline':
    default:
      return { ...DEFAULT_BARBER_AVAILABILITY, acceptingBookings: false };
  }
}

export function availabilityToLegacyMode(
  settings: BarberAvailabilitySettings
): BarberAvailabilityMode {
  return settings.acceptingBookings ? 'upcoming' : 'offline';
}

/** HTML time input value (HH:mm) from display label */
export function timeLabelToInputValue(label: string): string {
  const m = parseTimeLabel(label);
  if (m === null) return '09:00';
  const h = Math.floor(m / 60);
  const min = m % 60;
  return `${h.toString().padStart(2, '0')}:${min.toString().padStart(2, '0')}`;
}

/** Display label from HTML time input (HH:mm) */
export function inputValueToTimeLabel(value: string): string {
  const [hStr, mStr] = value.split(':');
  const hour24 = parseInt(hStr, 10);
  const minute = parseInt(mStr, 10);
  if (Number.isNaN(hour24) || Number.isNaN(minute)) return DEFAULT_SESSION_START;
  return formatSlot(hour24 * 60 + minute);
}
