import React, {
  useState,
  createContext,
  useContext,
  ReactNode,
  useEffect,
  useCallback
} from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import * as api from './supabaseApi';
import type {
  Appointment,
  CreateProviderInput,
  Pet,
  Service,
  SignUpInput,
  User,
  UserRole,
  Barber,
  BarberRecordEntry,
  BarberRecordProfile,
  AppointmentFeedback
} from './types';

export type {
  UserRole,
  User,
  Pet,
  Service,
  Barber,
  AppointmentStatus,
  Appointment,
  SignUpInput,
  CreateProviderInput
} from './types';

interface AppState {
  currentUser: User | null;
  users: User[];
  pets: Pet[];
  services: Service[];
  barbers: Barber[];
  appointments: Appointment[];
  barberRecordProfiles: BarberRecordProfile[];
  barberRecordEntries: BarberRecordEntry[];
  appointmentFeedback: AppointmentFeedback[];
  loading: boolean;
  authReady: boolean;
  isConfigured: boolean;
  signIn: (email: string, password: string) => Promise<User | null>;
  signUp: (input: SignUpInput) => Promise<User>;
  signOut: () => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  createProvider: (input: CreateProviderInput) => Promise<User>;
  addPet: (pet: Omit<Pet, 'id'>) => Promise<Pet>;
  updatePet: (id: string, pet: Partial<Pet>) => Promise<void>;
  deletePet: (id: string) => Promise<void>;
  addAppointment: (appointment: Omit<Appointment, 'id'>) => Promise<Appointment>;
  updateAppointment: (
    id: string,
    appointment: Partial<Appointment>
  ) => Promise<void>;
  cancelAppointment: (id: string) => Promise<void>;
  deleteAppointment: (id: string) => Promise<void>;
  deleteAppointments: (ids: string[]) => Promise<void>;
  addUser: (input: SignUpInput) => Promise<User>;
  updateUser: (id: string, user: Partial<User>) => Promise<void>;
  deleteUser: (id: string) => Promise<void>;
  updateService: (id: string, service: Partial<Service>) => Promise<void>;
  addService: (service: Omit<Service, 'id'>) => Promise<Service>;
  deleteService: (id: string) => Promise<void>;
  addBarber: (vet: Omit<Barber, 'id'>) => Promise<Barber>;
  updateBarber: (
    id: string,
    updates: Partial<Pick<Barber, 'availability' | 'specialty' | 'name' | 'avatarUrl'>>
  ) => Promise<void>;
  uploadBarberAvatar: (barberId: string, file: File) => Promise<void>;
  removeBarberAvatar: (barberId: string) => Promise<void>;
  deleteBarber: (id: string) => Promise<void>;
  refreshBarberRecords: () => Promise<void>;
  addBarberRecordProfile: (name: string, recordStartDate: string) => Promise<BarberRecordProfile>;
  deleteBarberRecordProfile: (id: string) => Promise<void>;
  addBarberRecordEntry: (
    entry: Omit<BarberRecordEntry, 'id' | 'createdAt'>
  ) => Promise<BarberRecordEntry>;
  deleteBarberRecordEntry: (id: string) => Promise<void>;
  refreshAppointmentFeedback: () => Promise<void>;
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
  ensureMyBarberProfile: () => Promise<void>;
}

const AppContext = createContext<AppState | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [pets, setPets] = useState<Pet[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [barberRecordProfiles, setBarberRecordProfiles] = useState<BarberRecordProfile[]>([]);
  const [barberRecordEntries, setBarberRecordEntries] = useState<BarberRecordEntry[]>([]);
  const [appointmentFeedback, setAppointmentFeedback] = useState<AppointmentFeedback[]>([]);
  const [loading, setLoading] = useState(false);
  const [authReady, setAuthReady] = useState(false);

  const refreshData = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    setLoading(true);
    try {
      const [profiles, petsData, rawServices, appointmentsData] = await Promise.all([
        api.fetchAllProfiles(),
        api.fetchPets(),
        api.fetchServices(),
        api.fetchAppointments()
      ]);

      let barbersData = await api.fetchBarbers();

      const {
        data: { session }
      } = await supabase.auth.getSession();
      if (session?.user) {
        const me =
          profiles.find((p) => p.id === session.user.id) ??
          (await api.fetchProfile(session.user.id));
        if (me) {
          try {
            await api.ensureProviderAccountReady(me);
            barbersData = await api.fetchBarbers();
          } catch (err) {
            console.error('ensureProviderAccountReady:', err);
          }
        }
      }

      const servicesData = await api.ensureBarberDefaultServices(rawServices);
      setUsers(profiles);
      setPets(petsData);
      setServices(servicesData);
      setBarbers(barbersData);
      setAppointments(appointmentsData);
    } catch (err) {
      console.error('Failed to load app data from Supabase:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setAuthReady(true);
      return;
    }

    let mounted = true;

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
            setCurrentUser(profile);
            if (profile) void refreshData();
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
      if (event === 'INITIAL_SESSION') return;

      setTimeout(() => {
        if (!mounted) return;

        if (session?.user) {
          void (async () => {
            try {
              let profile = await api.fetchProfile(session.user!.id);
              if (!mounted) return;
              if (profile) {
                try {
                  profile = await api.ensureProviderAccountReady(profile);
                } catch (err) {
                  console.error('ensureProviderAccountReady on auth change:', err);
                }
              }
              setCurrentUser(profile);
              if (profile) void refreshData();
            } catch (err) {
              console.error('Failed to load profile after auth change:', err);
            }
          })();
        } else {
          setCurrentUser(null);
          setUsers([]);
          setPets([]);
          setServices([]);
          setBarbers([]);
          setAppointments([]);
        }
      }, 0);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [refreshData]);

  const signIn = async (email: string, password: string): Promise<User | null> => {
    const user = await api.signInWithEmail(email.trim().toLowerCase(), password);
    if (user) {
      setCurrentUser(user);
      void refreshData();
    }
    return user;
  };

  const signUp = async (input: SignUpInput): Promise<User> => {
    const user = await api.signUpWithEmail(input);
    setCurrentUser(user);
    void refreshData();
    return user;
  };

  const signOut = async () => {
    await api.signOutUser();
    setCurrentUser(null);
    setUsers([]);
    setPets([]);
    setServices([]);
    setBarbers([]);
    setAppointments([]);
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
    const {
      data: { session }
    } = await supabase.auth.getSession();
    const user = await api.createProviderAccount(input);
    if (session?.user) {
      const adminProfile = await api.fetchProfile(session.user.id);
      setCurrentUser(adminProfile);
    }
    await refreshData();
    return user;
  };

  const addPet = async (petData: Omit<Pet, 'id'>): Promise<Pet> => {
    const newPet = await api.insertPet(petData);
    setPets((prev) => [...prev, newPet]);
    return newPet;
  };

  const updatePet = async (id: string, petData: Partial<Pet>) => {
    await api.updatePetInDb(id, petData);
    setPets((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...petData } : p))
    );
  };

  const deletePet = async (id: string) => {
    await api.deletePetFromDb(id);
    setPets((prev) => prev.filter((p) => p.id !== id));
  };

  const addAppointment = async (
    appointmentData: Omit<Appointment, 'id'>
  ): Promise<Appointment> => {
    const newAppointment = await api.insertAppointment(appointmentData);
    await refreshData();
    return newAppointment;
  };

  const updateAppointment = async (
    id: string,
    appointmentData: Partial<Appointment>
  ) => {
    await api.updateAppointmentInDb(id, appointmentData);
    setAppointments((prev) =>
      prev.map((a) => (a.id === id ? { ...a, ...appointmentData } : a))
    );
  };

  const cancelAppointment = async (id: string) => {
    await api.cancelAppointmentInDb(id);
    setAppointments((prev) =>
      prev.map((a) =>
        a.id === id ? { ...a, status: 'cancelled' as const } : a
      )
    );
  };

  const deleteAppointment = async (id: string) => {
    await api.deleteAppointmentFromDb(id);
    setAppointments((prev) => prev.filter((a) => a.id !== id));
  };

  const deleteAppointments = async (ids: string[]) => {
    const unique = [...new Set(ids)];
    if (unique.length === 0) return;
    await api.deleteAppointmentsFromDb(unique);
    const remove = new Set(unique);
    setAppointments((prev) => prev.filter((a) => !remove.has(a.id)));
  };

  const addUser = async (input: SignUpInput): Promise<User> => {
    const user = await api.signUpWithEmail(input);
    setUsers((prev) => [...prev, user]);
    return user;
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

  const deleteUser = async (id: string) => {
    await api.deleteProfileFromDb(id);
    setUsers((prev) => prev.filter((u) => u.id !== id));
  };

  const updateService = async (id: string, serviceData: Partial<Service>) => {
    await api.updateServiceInDb(id, serviceData);
    setServices((prev) =>
      prev.map((s) => (s.id === id ? { ...s, ...serviceData } : s))
    );
  };

  const addService = async (serviceData: Omit<Service, 'id'>): Promise<Service> => {
    const newService = await api.insertService(serviceData);
    setServices((prev) => [...prev, newService]);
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
    setBarbers((prev) => [...prev, newBarber]);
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

  const uploadBarberAvatar = async (barberId: string, file: File) => {
    const updated = await api.uploadBarberAvatar(barberId, file);
    setBarbers((prev) =>
      prev.map((v) => (v.id === barberId ? updated : v))
    );
  };

  const removeBarberAvatar = async (barberId: string) => {
    const updated = await api.removeBarberAvatar(barberId);
    setBarbers((prev) =>
      prev.map((v) => (v.id === barberId ? updated : v))
    );
  };

  const deleteBarber = async (id: string) => {
    await api.deleteBarberFromDb(id);
    setBarbers((prev) => prev.filter((v) => v.id !== id));
  };

  const ensureMyBarberProfile = async () => {
    if (!currentUser) return;
    try {
      const profile = await api.ensureProviderAccountReady(currentUser);
      if (profile.role !== currentUser.role) {
        setCurrentUser(profile);
      }
      const barbers = await api.fetchBarbers();
      setBarbers(barbers);
    } catch (err) {
      console.error('ensureMyBarberProfile:', err);
    }
  };

  const refreshBarberRecords = async () => {
    const [profiles, entries] = await Promise.all([
      api.fetchBarberRecordProfiles(),
      api.fetchBarberRecordEntries()
    ]);
    setBarberRecordProfiles(profiles);
    setBarberRecordEntries(entries);
  };

  const addBarberRecordProfile = async (name: string, recordStartDate: string) => {
    const profile = await api.insertBarberRecordProfile(name, recordStartDate);
    setBarberRecordProfiles((prev) =>
      [...prev, profile].sort((a, b) => a.name.localeCompare(b.name))
    );
    return profile;
  };

  const deleteBarberRecordProfile = async (id: string) => {
    await api.deleteBarberRecordProfileFromDb(id);
    setBarberRecordProfiles((prev) => prev.filter((p) => p.id !== id));
    setBarberRecordEntries((prev) => prev.filter((e) => e.profileId !== id));
  };

  const addBarberRecordEntry = async (
    entry: Omit<BarberRecordEntry, 'id' | 'createdAt'>
  ) => {
    const saved = await api.insertBarberRecordEntry(entry);
    setBarberRecordEntries((prev) => [saved, ...prev]);
    return saved;
  };

  const deleteBarberRecordEntry = async (id: string) => {
    await api.deleteBarberRecordEntryFromDb(id);
    setBarberRecordEntries((prev) => prev.filter((e) => e.id !== id));
  };

  const refreshAppointmentFeedback = async () => {
    const data = await api.fetchAppointmentFeedback();
    setAppointmentFeedback(data);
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
    setAppointmentFeedback((prev) => [saved, ...prev]);
    return saved;
  };

  const addAppointmentFeedback = async (
    feedback: Omit<AppointmentFeedback, 'id' | 'createdAt'>
  ) => {
    const saved = await api.insertAppointmentFeedback(feedback);
    setAppointmentFeedback((prev) => [saved, ...prev]);
    return saved;
  };

  const deleteAppointmentFeedback = async (id: string) => {
    await api.deleteAppointmentFeedbackFromDb(id);
    setAppointmentFeedback((prev) => prev.filter((f) => f.id !== id));
  };

  const contextValue: AppState = {
    currentUser,
    users,
    pets,
    services,
    barbers,
    appointments,
    barberRecordProfiles,
    barberRecordEntries,
    appointmentFeedback,
    loading,
    authReady,
    isConfigured: isSupabaseConfigured,
    signIn,
    signUp,
    signOut,
    changePassword,
    createProvider,
    addPet,
    updatePet,
    deletePet,
    addAppointment,
    updateAppointment,
    cancelAppointment,
    deleteAppointment,
    deleteAppointments,
    addUser,
    updateUser,
    deleteUser,
    updateService,
    addService,
    deleteService,
    addBarber,
    updateBarber,
    uploadBarberAvatar,
    removeBarberAvatar,
    deleteBarber,
    refreshBarberRecords,
    addBarberRecordProfile,
    deleteBarberRecordProfile,
    addBarberRecordEntry,
    deleteBarberRecordEntry,
    refreshAppointmentFeedback,
    submitClientFeedback,
    addAppointmentFeedback,
    deleteAppointmentFeedback,
    refreshData,
    ensureMyBarberProfile
  };

  return (
    <AppContext.Provider value={contextValue}>
      {!isSupabaseConfigured && <SupabaseConfigBanner />}
      {children}
    </AppContext.Provider>
  );
}

function SupabaseConfigBanner() {
  const isProd =
    typeof window !== 'undefined' &&
    !window.location.hostname.includes('localhost') &&
    !window.location.hostname.includes('127.0.0.1');

  return (
    <div className="bg-amber-100 border-b border-amber-300 px-4 py-3 text-center text-sm text-amber-900">
      {isProd ? (
        <>
          Supabase is not configured on <strong>Vercel</strong>. Open your project →{' '}
          <strong>Settings → Environment Variables</strong>, add{' '}
          <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
          <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> (from Supabase →
          Settings → API), then <strong>Deployments → Redeploy</strong>.
        </>
      ) : (
        <>
          Supabase is not configured locally. Copy{' '}
          <code className="font-mono">.env.example</code> to{' '}
          <code className="font-mono">.env</code>, add your project URL and anon key,
          then restart with <code className="font-mono">npm run dev</code>.
        </>
      )}
    </div>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within AppProvider');
  }
  return context;
}
