import { useCallback, useEffect, useState, type SetStateAction } from 'react';
import { supabase } from '../lib/supabase';
import type { Database } from '../lib/database.types';
import type { ShopStream } from './shopStream';

type Tables = Database['public']['Tables'];
type Table = Exclude<keyof Tables, 'shop_changes' | 'notifications'>;
export type LoadState = 'loading' | 'ready' | 'error';

// Initial snapshot and missed-event recovery are paginated. Normal changes
// fetch only affected IDs. A missing row means deletion or loss of RLS access.
async function readRows<T extends Table>(table: T, ids: string[] | undefined, signal: AbortSignal) {
  const rows: Tables[T]['Row'][] = [];
  const size = 500;
  let after: string | undefined;
  do {
    const query = supabase.from(table as Table).select('*').order('id').limit(size);
    if (ids) query.in('id', ids);
    if (after) query.gt('id', after);
    const { data, error } = await query.abortSignal(signal);
    if (error) throw error;
    const batch = data as unknown as Tables[T]['Row'][];
    rows.push(...batch);
    if (batch.length < size) break;
    after = batch[batch.length - 1].id;
  } while (!signal.aborted);
  return rows;
}

export function useLiveRows<T extends Table, Item extends { id: string }>(
  stream: ShopStream | null, table: T, map: (row: Tables[T]['Row']) => Item | null
) {
  type Snapshot = { session: ShopStream | null; rows: Item[]; status: LoadState };
  const [state, setState] = useState<Snapshot>({ session: null, rows: [], status: 'loading' });
  const setRows = useCallback((change: SetStateAction<Item[]>) => {
    setState(old => old.session !== stream ? old : {
      ...old, rows: typeof change === 'function' ? change(old.rows) : change
    });
  }, [stream]);

  useEffect(() => {
    setState({ session: stream, rows: [], status: stream ? 'loading' : 'ready' });
    if (!stream) return;
    const controller = new AbortController();
    const { signal } = controller;
    let running = false;
    let full = true;
    let pending = new Set<string>();
    let retry: number | undefined;
    let attempts = 0;
    async function drain() {
      if (running || signal.aborted) return;
      running = true;
      window.clearTimeout(retry);
      while (!signal.aborted && (full || pending.size)) {
        const changed = full || pending.size > 100 ? undefined : pending;
        full = false;
        pending = new Set();
        try {
          const rows = await readRows(table, changed && [...changed], signal);
          if (signal.aborted) return;
          const items = rows.map(map).filter((row): row is Item => row !== null);
          setState(old => {
            if (old.session !== stream) return old;
            const merged = new Map(changed ? old.rows.map(row => [row.id, row]) : []);
            const received = new Set(items.map(item => item.id));
            changed?.forEach(id => { if (!received.has(id)) merged.delete(id); });
            items.forEach(item => merged.set(item.id, item));
            return { session: stream, rows: [...merged.values()], status: 'ready' };
          });
          attempts = 0;
        } catch {
          if (signal.aborted) return;
          full = true;
          setState(old => ({ ...old, status: 'error' }));
          retry = window.setTimeout(drain, Math.min(30000, 1000 * 2 ** attempts++));
          break;
        }
      }
      running = false;
    }
    const stop = stream.watch(table, ids => {
      if (!ids) full = true;
      else ids.forEach(id => pending.add(id));
      void drain();
    });
    return () => {
      stop();
      controller.abort();
      window.clearTimeout(retry);
    };
  }, [stream, table, map]);

  const current = state.session === stream;
  return [current ? state.rows : [], setRows, current ? state.status : 'loading'] as const;
}
