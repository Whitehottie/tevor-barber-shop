import {
  useState,
  createContext,
  useContext,
  ReactNode,
  useEffect,
  useCallback,
  useMemo,
  useRef
} from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { ShopStream } from './shopStream';
import { useLiveRows, type LoadState } from './useLiveRows';
import { mapProfile, mapService, mapBarber, mapAppointment, mapAppointmentFeedback,
  mapBarberRecordEntry, mapBarberRecordProfile } from '../lib/mappers';
import { isLegacyVetService } from '../lib/bookingConstants';
import * as api from './supabaseApi';
import type {
  Appointment,
  CreateProviderInput,
  Service,
  SignUpInput,
  User,
  Barber,
  BarberRecordEntry,
  WalkInRecord,
  BarberRecordProfile,
  AppointmentFeedback
} from './types';

export type {
  UserRole,
  User,
  Service,
  Barber,
  AppointmentStatus,
  Appointment,
  SignUpInput,
  CreateProviderInput
} from './types';

function visibleService(row: Parameters<typeof mapService>[0]) {
  return isLegacyVetService(row.name) ? null : mapService(row);
}

interface AppState {
  stream: ShopStream;
  recordsStatus: LoadState;
  feedbackStatus: LoadState;
  currentUser: User | null;
  users: User[];
  services: Service[];
  barbers: Barber[];
  appointments: Appointment[];
  barberRecordProfiles: BarberRecordProfile[];
  barberRecordEntries: BarberRecordEntry[];
  appointmentFeedback: AppointmentFeedback[];
  loading: boolean;
  loadError: string;
  authReady: boolean;
  isConfigured: boolean;
  signIn: (email: string, password: string) => Promise<User | null>;
  signUp: (input: SignUpInput) => Promise<User>;
  signOut: () => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  createProvider: (input: CreateProviderInput) => Promise<User>;
  addAppointment: (appointment: Omit<Appointment, 'id'>) => Promise<Appointment>;
  updateAppointment: (
    id: string,
    appointment: Partial<Appointment>
  ) => Promise<void>;
  recordAppointmentCompletedToday: (id: string) => Promise<void>;
  cancelAppointment: (id: string) => Promise<void>;
  deleteAppointment: (id: string) => Promise<void>;
  deleteAppointments: (ids: string[]) => Promise<void>;
  removeAppointmentsFromHistory: (ids: string[]) => Promise<void>;
  updateUser: (id: string, user: Partial<User>) => Promise<void>;
  updateClient: (id: string, details: Pick<User, 'name' | 'phone'>) => Promise<void>;
  deleteClientAccount: (id: string) => Promise<void>;
  deleteBarberAccount: (id: string) => Promise<void>;
  updateService: (id: string, service: Partial<Service>) => Promise<void>;
  addService: (service: Omit<Service, 'id'>) => Promise<Service>;
  deleteService: (id: string) => Promise<void>;
  addBarber: (vet: Omit<Barber, 'id'>) => Promise<Barber>;
  updateBarber: (
    id: string,
    updates: Partial<Pick<Barber, 'availability' | 'specialty' | 'name' | 'avatarUrl'>>
  ) => Promise<void>;
  accountAvatar: {
    url?: string | null;
    loading: boolean;
    error?: string;
    retry?: () => void;
    save?: (file: File | null) => Promise<void>;
  };
  addBarberRecordProfile: (owner: User, startDate: string) => Promise<BarberRecordProfile>;
  deleteBarberRecordProfile: (id: string) => Promise<void>;
  addBarberRecordEntry: (
    entry: WalkInRecord & Pick<BarberRecordEntry, 'profileId' | 'entryDate'>
  ) => Promise<BarberRecordEntry>;
  deleteBarberRecordEntry: (id: string) => Promise<void>;
  updateBarberRecordEntry: (id: string, entry: WalkInRecord) => Promise<void>;
  submitClientFeedback: (
    appointmentId: string,
    rating: number,
    comment: string
  ) => Promise<AppointmentFeedback>;
  addAppointmentFeedback: (
    feedback: Omit<AppointmentFeedback, 'id' | 'createdAt'>
  ) => Promise<AppointmentFeedback>;
  deleteAppointmentFeedback: (id: string) => Promise<void>;
  refreshData: () => Promise<void>;
  ensureMyBarberProfile: () => Promise<boolean>;
  linkBarberProfile: (barberId: string, providerId: string) => Promise<void>;
}

const AppContext = createContext<AppState | undefined>(undefined);

function useProfileAvatar(userId: string | undefined, stream: ShopStream) {
  const [photo, setPhoto] = useState<{ userId: string; url: string | null; error?: string }>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!userId) {
      setPhoto(undefined);
      return;
    }
    let active = true;
    api.fetchProfileAvatar(userId).then(url => {
      if (active) setPhoto({ userId, url });
    }).catch(() => {
      if (active) setPhoto({ userId, url: null, error: 'Could not load your profile picture.' });
    });
    return () => { active = false; };
  }, [userId, attempt]);

  useEffect(() => {
    if (userId) return stream.watch('avatar', () => setAttempt(value => value + 1), false);
  }, [stream, userId]);

  const current = photo?.userId === userId ? photo : undefined;
  return {
    url: current?.url,
    loading: Boolean(userId && !current),
    error: current?.error,
    retry() {
      setPhoto(undefined);
      setAttempt(value => value + 1);
    },
    async save(file: File | null) {
      if (!userId) throw new Error('Sign in to update your photo.');
      const url = await api.saveProfileAvatar(userId, file);
      setPhoto({ userId, url });
      await supabase.rpc('profile_photo_changed', {});
    }
  };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const id = currentUser?.id;
  const role = currentUser?.role;
  const stream = useMemo(() => new ShopStream(id, role), [id, role]);
  const enabled = authReady && isSupabaseConfigured;
  const session = enabled && id ? stream : null;
  const staff = role === 'admin' || role === 'provider' ? session : null;
  const profileAvatar = useProfileAvatar(role === 'provider' ? undefined : id, stream);
  const [users, setUsers, profiles] = useLiveRows(session, 'profiles', mapProfile);
  const [services, setServices, catalog] = useLiveRows(session, 'services', visibleService);
  const [barbers, setBarbers, roster] = useLiveRows(session, 'barbers', mapBarber);
  const [appointments, setAppointments, bookings] = useLiveRows(session, 'appointments', mapAppointment);
  const [barberRecordProfiles, setBarberRecordProfiles, recordProfiles] = useLiveRows(staff, 'barber_record_profiles', mapBarberRecordProfile);
  const [barberRecordEntries, setBarberRecordEntries, entries] = useLiveRows(staff, 'barber_record_entries', mapBarberRecordEntry);
  const [appointmentFeedback, setAppointmentFeedback, feedbackStatus] = useLiveRows(enabled ? stream : null, 'appointment_feedback', mapAppointmentFeedback);
  const recordsStatus = [recordProfiles, entries].includes('error') ? 'error'
    : [recordProfiles, entries].includes('loading') ? 'loading' : 'ready';
  const states = { profiles, services: catalog, appointments: bookings, barbers: roster };
  const failed = Object.keys(states).filter(key => states[key as keyof typeof states] === 'error');
  const loading = Object.values(states).includes('loading');
  const loadError = failed.length ? 'Could not load ' + failed.join(', ') + '. Retrying automatically.' : '';

  useEffect(() => {
    if (enabled) return stream.connect();
  }, [enabled, stream]);

  useEffect(() => {
    if (!id || !session || profiles !== 'ready') return;
    const me = users.find(user => user.id === id);
    setCurrentUser(previous => previous?.id === id ? me ?? null : previous);
  }, [users, id, profiles, session]);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      console.warn(
        'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to enable authentication and data access.'
      );
    }
  }, []);

  const refreshData = useCallback(async () => {
    for (const resource of ['profiles','services','appointments','barbers'] as const) stream.invalidate(resource);
  }, [stream]);

  const interactiveAuth = useRef(false);
  const signedInId = useRef(id);
  signedInId.current = id;
  useEffect(() => {
    if (!isSupabaseConfigured) {
      setAuthReady(true);
      return;
    }

    let mounted = true;
    let authVersion = 0;
    let deferred: number | undefined;

    const initAuth = async () => {
      try {
        const {
          data: { session }
        } = await supabase.auth.getSession();

        if (session?.user && mounted) {
          try {
            let profile = await api.fetchProfile(session.user.id);
            if (profile) {
              try {
                profile = await api.ensureProviderAccountReady(profile);
              } catch (err) {
                console.error('ensureProviderAccountReady on init:', err);
              }
            }
            if (mounted && authVersion === 0) setCurrentUser(profile);
          } catch (err) {
            console.error('Failed to load profile on init:', err);
          }
        }
      } catch (err) {
        console.error('Failed to restore auth session:', err);
      } finally {
        if (mounted) setAuthReady(true);
      }
    };

    initAuth();

    // Do NOT await Supabase calls directly in this callback — it deadlocks
    // signInWithPassword / signUp. Defer work to the next tick.
    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (event === 'INITIAL_SESSION' || event === 'TOKEN_REFRESHED') return;
      if (session?.user && (interactiveAuth.current || signedInId.current === session.user.id)) return;

      const version = ++authVersion;
      window.clearTimeout(deferred);
      deferred = window.setTimeout(() => {
        if (!mounted) return;

        if (session?.user) {
          void (async () => {
            try {
              let profile = await api.fetchProfile(session.user.id);
              if (!mounted || version !== authVersion) return;
              if (profile) {
                try {
                  profile = await api.ensureProviderAccountReady(profile);
                } catch (err) {
                  console.error('ensureProviderAccountReady on auth change:', err);
                }
              }
              if (mounted && version === authVersion) setCurrentUser(profile);
            } catch (err) {
              console.error('Failed to load profile after auth change:', err);
            }
          })();
        } else {
          setCurrentUser(null);
        }
      }, 0);
    });

    return () => {
      mounted = false;
      window.clearTimeout(deferred);
      subscription.unsubscribe();
    };
  }, []);

  async function authenticate<T extends User | null>(login: () => Promise<T>): Promise<T> {
    interactiveAuth.current = true;
    try {
      const user = await login();
      if (user) setCurrentUser(user);
      return user;
    } finally {
      interactiveAuth.current = false;
    }
  }
  const signIn = (email: string, password: string) =>
    authenticate(() => api.signInWithEmail(email.trim().toLowerCase(), password));
  const signUp = (input: SignUpInput) => authenticate(() => api.signUpWithEmail(input));
  const signOut = async () => {
    await api.signOutUser();
    setCurrentUser(null);
  };

  const changePassword = async (currentPassword: string, newPassword: string) => {
    if (!currentUser?.email) {
      throw new Error('You must be signed in to change your password.');
    }
    await api.changePasswordForUser(
      currentUser.email,
      currentPassword,
      newPassword
    );
  };

  const createProvider = async (input: CreateProviderInput): Promise<User> => {
    if (currentUser?.role !== 'admin') {
      throw new Error('Only admins can create barber accounts.');
    }
    const user = await api.createProviderAccount(input);
    setUsers(prev => [...prev.filter(row => row.id !== user.id), user]);
    return user;
  };

  const addAppointment = async (
    appointmentData: Omit<Appointment, 'id'>
  ): Promise<Appointment> => {
    const newAppointment = await api.insertAppointment(appointmentData);
    setAppointments(prev => [...prev.filter(row => row.id !== newAppointment.id), newAppointment]);
    return newAppointment;
  };

  const updateAppointment = async (
    id: string,
    appointmentData: Partial<Appointment>
  ) => {
    const saved = await api.updateAppointmentInDb(id, appointmentData);
    setAppointments(previous => previous.map(appointment => appointment.id === id ? saved : appointment));
  };

  const recordAppointmentCompletedToday = async (id: string) => {
    const saved = await api.recordAppointmentCompletedToday(id);
    setAppointments(previous => previous.map(appointment => appointment.id === id ? saved : appointment));
  };

  const cancelAppointment = (id: string) => updateAppointment(id, { status: 'cancelled' });

  const deleteAppointment = async (id: string) => {
    await api.deleteAppointmentFromDb(id);
    setAppointments((prev) => prev.filter((a) => a.id !== id));
  };

  const deleteAppointments = async (ids: string[]) => {
    const unique = [...new Set(ids)];
    if (unique.length === 0) return;
    const removed = new Set(await api.deleteAppointmentsFromDb(unique));
    setAppointments(prev => prev.filter(a => !removed.has(a.id)));
    if (unique.some(id => !removed.has(id))) {
      throw new Error(`The database confirmed ${removed.size} of ${unique.length} deletions. Refresh to check the remaining bookings.`);
    }
  };

  const removeAppointmentsFromHistory = async (ids: string[]) => {
    if (currentUser?.role !== 'client') throw new Error('Sign in as a client to remove appointment history.');
    const ownerId = currentUser.id;
    const unique = [...new Set(ids)];
    if (!unique.length) return;

    const hidden = new Set(await api.hideClientAppointmentHistory(ownerId, unique));
    setAppointments(previous => previous.map(appointment =>
      appointment.ownerId === ownerId && hidden.has(appointment.id)
        ? { ...appointment, hiddenFromClient: true }
        : appointment
    ));
    if (unique.some(id => !hidden.has(id))) {
      throw new Error(`Removed ${hidden.size} of ${unique.length} appointments from your history. Only your completed or cancelled appointments can be removed.`);
    }
  };

  const updateUser = async (id: string, userData: Partial<User>) => {
    await api.updateProfileInDb(id, userData);
    setUsers((prev) =>
      prev.map((u) => (u.id === id ? { ...u, ...userData } : u))
    );
    if (currentUser?.id === id) {
      setCurrentUser((prev) => (prev ? { ...prev, ...userData } : prev));
    }
  };

  const updateClient = async (id: string, details: Pick<User, 'name' | 'phone'>) => {
    if (currentUser?.role !== 'admin') throw new Error('Only admins can edit clients.');
    const saved = await api.updateClientInDb(id, details);
    setUsers(prev => prev.map(user => user.id === id ? saved : user));
  };

  const deleteClientAccount = async (id: string) => {
    if (currentUser?.role !== 'admin' || currentUser.id === id) {
      throw new Error('Only admins can delete client accounts.');
    }
    await api.deleteClientAccountFromDb(id);
    setUsers(prev => prev.filter(user => user.id !== id));
  };

  const deleteBarberAccount = async (id: string) => {
    if (currentUser?.role !== 'admin' || currentUser.id === id) {
      throw new Error('Only admins can delete barber accounts.');
    }
    await api.deleteBarberAccountFromDb(id);
    setUsers(prev => prev.filter(user => user.id !== id));
    setBarbers(prev => prev.filter(barber => barber.userId !== id));
  };

  const updateService = async (id: string, serviceData: Partial<Service>) => {
    await api.updateServiceInDb(id, serviceData);
    setServices((prev) =>
      prev.map((s) => (s.id === id ? { ...s, ...serviceData } : s))
    );
  };

  const addService = async (serviceData: Omit<Service, 'id'>): Promise<Service> => {
    const newService = await api.insertService(serviceData);
    setServices((prev) => [...prev.filter(row => row.id !== newService.id), newService]);
    return newService;
  };

  const deleteService = async (id: string) => {
    await api.deleteServiceFromDb(id);
    setServices((prev) => prev.filter((s) => s.id !== id));
  };

  const addBarber = async (
    vetData: Omit<Barber, 'id'>
  ): Promise<Barber> => {
    const newBarber = await api.insertBarber(vetData);
    setBarbers((prev) => [...prev.filter(row => row.id !== newBarber.id), newBarber]);
    return newBarber;
  };

  const updateBarber = async (
    id: string,
    updates: Partial<Pick<Barber, 'availability' | 'specialty' | 'name' | 'avatarUrl'>>
  ) => {
    const updated = await api.updateBarberInDb(id, updates);
    setBarbers((prev) =>
      prev.map((v) => (v.id === id ? updated : v))
    );
  };

  const ensureMyBarberProfile = useCallback(async () => {
    if (!currentUser || currentUser.role !== 'provider') return false;
    const barber = await api.ensureBarberProfileForProvider(currentUser);
    if (!barber) return false;
    setBarbers(previous => [...previous.filter(row => row.id !== barber.id), barber]);
    stream.invalidate('appointments');
    return true;
  }, [currentUser, setBarbers, stream]);

  const linkBarberProfile = async (barberId: string, providerId: string) => {
    if (role !== 'admin' || !users.some(user => user.id === providerId && user.role === 'provider') ||
        barbers.some(row => row.userId === providerId)) {
      throw new Error('Select a barber account without a profile.');
    }
    const barber = await api.linkBarberUserId(barberId, providerId);
    setBarbers(previous => previous.map(row => row.id === barber.id ? barber : row));
  };

  const addBarberRecordProfile = async (owner: User, startDate: string) => {
    const profile = await api.insertBarberRecordProfile(owner, startDate);
    setBarberRecordProfiles(previous => [...previous.filter(item => item.id !== profile.id), profile]);
    return profile;
  };

  const deleteBarberRecordProfile = async (id: string) => {
    await api.deleteBarberRecordProfileFromDb(id);
    setBarberRecordProfiles(previous => previous.filter(profile => profile.id !== id));
    setBarberRecordEntries(previous => previous.filter(entry => entry.profileId !== id));
  };

  const addBarberRecordEntry = async (
    entry: WalkInRecord & Pick<BarberRecordEntry, 'profileId' | 'entryDate'>
  ) => {
    const saved = await api.insertBarberRecordEntry(entry);
    setBarberRecordEntries(previous => [saved, ...previous.filter(item => item.id !== saved.id)]);
    return saved;
  };

  const updateBarberRecordEntry = async (id: string, entry: WalkInRecord) => {
    const saved = await api.updateBarberRecordEntryInDb(id, entry);
    setBarberRecordEntries(prev => prev.map(entry => entry.id === id ? saved : entry));
  };

  const deleteBarberRecordEntry = async (id: string) => {
    await api.deleteBarberRecordEntryFromDb(id);
    setBarberRecordEntries((prev) => prev.filter((e) => e.id !== id));
  };

  const submitClientFeedback = async (
    appointmentId: string,
    rating: number,
    comment: string
  ) => {
    if (!currentUser) throw new Error('You must be signed in to leave feedback.');
    const appointment = appointments.find((a) => a.id === appointmentId);
    if (!appointment) throw new Error('Appointment not found.');
    if (appointment.status !== 'completed') {
      throw new Error('You can only rate completed appointments.');
    }
    const barber = barbers.find((b) => b.id === appointment.barberId);
    const saved = await api.insertAppointmentFeedback({
      appointmentId,
      ownerId: currentUser.id,
      clientName: currentUser.name,
      barberId: appointment.barberId,
      barberName: barber?.name ?? null,
      rating,
      comment: comment.trim() || undefined
    });
    setAppointmentFeedback((prev) => [saved, ...prev.filter(row => row.id !== saved.id)]);
    return saved;
  };

  const addAppointmentFeedback = async (
    feedback: Omit<AppointmentFeedback, 'id' | 'createdAt'>
  ) => {
    const saved = await api.insertAppointmentFeedback(feedback);
    setAppointmentFeedback((prev) => [saved, ...prev.filter(row => row.id !== saved.id)]);
    return saved;
  };

  const deleteAppointmentFeedback = async (id: string) => {
    await api.deleteAppointmentFeedbackFromDb(id);
    setAppointmentFeedback((prev) => prev.filter((f) => f.id !== id));
  };

  const myBarber = currentUser?.role === 'provider' ? api.findBarberForUser(barbers, currentUser.id) : undefined;
  const accountAvatar: AppState['accountAvatar'] = currentUser?.role === 'provider' ? {
    url: myBarber?.avatarUrl,
    loading: !myBarber && loading,
    save: myBarber && (async file => {
      const updated = file ? await api.uploadBarberAvatar(myBarber.id, file) : await api.removeBarberAvatar(myBarber.id);
      setBarbers(previous => previous.map(barber =>
        barber.id === updated.id ? { ...barber, avatarUrl: updated.avatarUrl } : barber
      ));
    })
  } : profileAvatar;

  const contextValue: AppState = {
    stream, recordsStatus, feedbackStatus,
    currentUser,
    users,
    services,
    barbers,
    appointments,
    barberRecordProfiles,
    barberRecordEntries,
    appointmentFeedback,
    loading,
    loadError,
    authReady,
    isConfigured: isSupabaseConfigured,
    signIn,
    signUp,
    signOut,
    changePassword,
    createProvider,
    addAppointment,
    updateAppointment,
    recordAppointmentCompletedToday,
    cancelAppointment,
    deleteAppointment,
    deleteAppointments,
    removeAppointmentsFromHistory,
    updateUser,
    updateClient,
    deleteClientAccount,
    deleteBarberAccount,
    updateService,
    addService,
    deleteService,
    addBarber,
    updateBarber,
    accountAvatar,
    addBarberRecordProfile,
    deleteBarberRecordProfile,
    addBarberRecordEntry,
    deleteBarberRecordEntry,
    updateBarberRecordEntry,
    submitClientFeedback,
    addAppointmentFeedback,
    deleteAppointmentFeedback,
    refreshData,
    linkBarberProfile,
    ensureMyBarberProfile
  };

  return (
    <AppContext.Provider value={contextValue}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within AppProvider');
  }
  return context;
}
