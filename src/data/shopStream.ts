import type { RealtimeChannel } from '@supabase/supabase-js';
import type { Database } from '../lib/database.types';
import { supabase } from '../lib/supabase';

type Change = Database['public']['Tables']['shop_changes']['Row'];
export type Resource = Exclude<keyof Database['public']['Tables'], 'shop_changes'> | 'slots' | 'avatar';
type Listener = (ids?: string[]) => void;

// One channel per authenticated session. Each resource has a separate revision
// for each audience, so a reconnect only needs one small revision query.
let sequence = 0;
export class ShopStream {
  constructor(private userId?: string, private role?: string) {}
  private listeners = new Map<Resource, Set<Listener>>();
  private initial = new Set<Listener>();
  private revisions = new Map<string, number>();
  private pending = new Map<Resource, Set<string> | null>();
  private batch?: number;
  private ready = false;

  watch(topic: Resource, listener: Listener, initial = true) {
    const group = this.listeners.get(topic) ?? new Set<Listener>();
    this.listeners.set(topic, group);
    group.add(listener);
    if (initial) {
      if (this.ready) listener();
      else this.initial.add(listener);
    }
    return () => {
      group.delete(listener);
      this.initial.delete(listener);
    };
  }

  invalidate(topic: Resource, id?: string) {
    if (!this.listeners.get(topic)?.size) return;
    const ids = this.pending.get(topic);
    if (!id) this.pending.set(topic, null);
    else if (ids !== null) this.pending.set(topic, (ids ?? new Set()).add(id));
    this.batch ??= window.setTimeout(() => {
      this.batch = undefined;
      const changes = this.pending;
      this.pending = new Map();
      changes.forEach((keys, name) => {
        this.listeners.get(name)?.forEach(listener => listener(keys ? [...keys] : undefined));
      });
    }, 50);
  }

  private receive(change: Change) {
    if (!this.userId && change.audience !== 'public') return;
    const key = change.topic + ':' + change.audience;
    const prior = this.revisions.get(key) ?? 0;
    if (change.revision <= prior) return;
    this.revisions.set(key, change.revision);
    if (!this.ready) return;
    // A sequence gap means the latest ID alone cannot repair the local cache.
    const id = prior + 1 === change.revision ? change.entity_id ?? undefined : undefined;
    this.invalidate(change.topic as Resource, id);
    if (change.topic === 'barber_record_profiles') this.invalidate('barber_record_entries');
  }

  connect() {
    let active = true;
    let channel: RealtimeChannel | undefined;
    let retry: number | undefined;
    let retryCheck: number | undefined;
    let delay = 1000;
    const controller = new AbortController();
    let checking = false;
    let again = false;
    const reconcile = async () => {
      if (!active) return;
      if (checking) { again = true; return; }
      checking = true;
      const { data, error } = await supabase.from('shop_changes').select('*').abortSignal(controller.signal);
      if (!active) return;
      checking = false;
      window.clearTimeout(retryCheck);
      if (error) {
        // Still allow the initial dashboard to load during a Realtime outage.
        if (error.code !== 'PGRST205' && error.code !== '42P01') {
          retryCheck = window.setTimeout(reconcile, Math.min(delay *= 2, 30000));
        }
      } else {
        data.forEach(change => this.receive(change));
      }
      if (!this.ready) {
        this.ready = true;
        this.initial.forEach(listener => listener());
        this.initial.clear();
      }
      if (again) { again = false; void reconcile(); }
    };
    const join = () => {
      if (!active) return;
      const next = supabase.channel('shop:' + (this.role ?? 'guest') + ':' + ++sequence);
      channel = next;
      next.on('postgres_changes', { event: '*', schema: 'public', table: 'shop_changes' }, event => {
        if (active && channel === next && event.eventType !== 'DELETE') this.receive(event.new as Change);
      }).subscribe(status => {
        if (!active || channel !== next) return;
        if (status === 'SUBSCRIBED') {
          window.clearTimeout(retry);
          delay = 1000;
          void reconcile();
        } else if (['TIMED_OUT', 'CHANNEL_ERROR', 'CLOSED'].includes(status)) {
          window.clearTimeout(retry);
          retry = window.setTimeout(async () => {
            channel = undefined;
            await supabase.removeChannel(next);
            join();
          }, delay);
          delay = Math.min(delay * 2, 30000);
        }
      });
    };
    join();
    const startup = window.setTimeout(() => { if (!this.ready && !checking) void reconcile(); }, 1200);
    const resume = () => { if (!document.hidden) void reconcile(); };
    window.addEventListener('online', resume);
    window.addEventListener('pageshow', resume);
    document.addEventListener('visibilitychange', resume);
    return () => {
      active = false;
      controller.abort();
      window.clearTimeout(this.batch);
      window.clearTimeout(startup);
      window.clearTimeout(retry);
      window.clearTimeout(retryCheck);
      this.batch = undefined;
      this.pending.clear();
      window.removeEventListener('online', resume);
      window.removeEventListener('pageshow', resume);
      document.removeEventListener('visibilitychange', resume);
      if (channel) void supabase.removeChannel(channel);
    };
  }
}
