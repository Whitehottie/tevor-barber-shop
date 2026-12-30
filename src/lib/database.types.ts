export type UserRole = 'client' | 'provider' | 'admin';

export type AppointmentStatus =
  | 'pending'
  | 'confirmed'
  | 'upcoming'
  | 'completed'
  | 'cancelled'
  | 'checked-in';

type RecordTable<Row extends { id: string; created_at: string }, Optional extends keyof Row = never> = {
  Row: Row;
  Insert: Omit<Row, 'id' | 'created_at' | Optional> & Partial<Pick<Row, Optional>>;
  Update: Partial<Omit<Row, 'id' | 'created_at'>>;
  Relationships: [];
};

type BarberFields = {
  user_id: string | null;
  name: string;
  specialty: string;
  avatar_url: string | null;
  availability_mode: string;
  is_online: boolean;
  accepting_bookings: boolean;
  accept_today: boolean;
  accept_upcoming: boolean;
  off_duty_dates: string[];
  slot_interval_minutes: number;
  session_start_time: string;
  session_end_time: string;
};

export interface Database {
  public: {
    Views: Record<never, never>;
    Functions: {
      busy_minutes: {
        Args: { stylist: string; day_date: string };
        Returns: { start_minute: number; end_minute: number }[];
      };
      profile_photo_changed: { Args: Record<never, never>; Returns: undefined };
      delete_client_account: {
        Args: { client_id: string };
        Returns: string;
      };
      delete_barber_account: {
        Args: { provider_id: string };
        Returns: string;
      };
    };
    Tables: {
      shop_changes: {
        Row: { topic: string; audience: string; revision: number; entity_id: string | null };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      notifications: {
        Row: {
          id: string;
          recipient_id: string;
          kind: 'booked' | 'confirmed' | 'cancelled' | 'completed' | 'rescheduled' | 'reminder' | 'client' | 'walk_in' | 'feedback';
          target_id: string;
          title: string;
          message: string;
          created_at: string;
          read_at: string | null;
          reminder_at: string | null;
        };
        Insert: never;
        Update: { read_at: string };
        Relationships: [];
      };
      barber_record_profiles: RecordTable<{
        id: string;
        owner_id: string | null;
        name: string;
        record_start_date: string;
        created_at: string;
      }, 'owner_id'>;
      barber_record_entries: RecordTable<{
        id: string;
        profile_id: string;
        entry_date: string;
        walk_in_clients: number;
        online_clients: number;
        income_centavos: number | null;
        notes: string | null;
        created_at: string;
      }, 'income_centavos'>;
      appointment_feedback: RecordTable<{
        id: string;
        appointment_id: string | null;
        owner_id: string | null;
        client_name: string;
        barber_id: string | null;
        barber_name: string | null;
        rating: number;
        comment: string | null;
        created_at: string;
      }>;
      profiles: {
        Relationships: [];
        Row: {
          id: string;
          email: string;
          name: string;
          phone: string;
          role: UserRole;
          created_at: string;
        };
        Insert: {
          id: string;
          email: string;
          name: string;
          phone?: string;
          role: UserRole;
        };
        Update: {
          email?: string;
          name?: string;
          phone?: string;
          role?: UserRole;
        };
      };
      services: {
        Relationships: [];
        Row: {
          id: string;
          name: string;
          duration: number;
          price: number;
          active: boolean;
        };
        Insert: {
          id?: string;
          name: string;
          duration: number;
          price: number;
          active?: boolean;
        };
        Update: {
          name?: string;
          duration?: number;
          price?: number;
          active?: boolean;
        };
      };
      barbers: {
        Relationships: [];
        Row: { id: string } & BarberFields;
        Insert: { id?: string; name: string; specialty: string } & Partial<BarberFields>;
        Update: Partial<BarberFields>;
      };
      appointments: {
        Relationships: [];
        Row: {
          id: string;
          owner_id: string;
          service_id: string;
          barber_id: string;
          date: string;
          time: string;
          queue_number?: number;
          status: AppointmentStatus;
          notes: string | null;
          visit_notes: string | null;
          hidden_from_client: boolean;
          completed_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          service_id: string;
          barber_id: string;
          date: string;
          time: string;
          status?: AppointmentStatus;
          notes?: string | null;
          visit_notes?: string | null;
        };
        Update: {
          service_id?: string;
          barber_id?: string;
          date?: string;
          time?: string;
          status?: AppointmentStatus;
          notes?: string | null;
          visit_notes?: string | null;
          hidden_from_client?: boolean;
          completed_at?: string | null;
        };
      };
    };
  };
}
