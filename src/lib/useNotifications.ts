import { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from '../data/store';
import type { Database } from './database.types';
import { supabase } from './supabase';

export type InboxItem = Database['public']['Tables']['notifications']['Row'];
export const pageSize = 20;

export function useNotifications(userId: string) {
  const { stream } = useApp();
  const [page, setPage] = useState(0);
  const [inbox, setInbox] = useState<{ rows: InboxItem[]; count: number; unread: number; page: number }>();
  const [failed, setFailed] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [saving, setSaving] = useState(false);
  const request = useRef<AbortController>();
  const currentPage = useRef(0);
  const retry = useRef<number>();
  const failures = useRef(0);

  const load = useCallback(async () => {
    request.current?.abort();
    window.clearTimeout(retry.current);
    const controller = new AbortController();
    request.current = controller;
    const { signal } = controller;
    const index = currentPage.current;
    const start = index * pageSize;
    const [list, unread] = await Promise.all([
      supabase.from('notifications').select('*', { count: 'exact' }).eq('recipient_id', userId)
        .order('created_at', { ascending: false }).order('id', { ascending: false })
        .range(start, start + pageSize - 1).abortSignal(signal),
      supabase.from('notifications').select('id', { head: true, count: 'exact' })
        .eq('recipient_id', userId).is('read_at', null).abortSignal(signal)
    ]);
    if (signal.aborted) return;
    if (index && (list.status === 416 || (!list.error && !list.data.length))) {
      setPage(0);
      return;
    }
    if (list.error || unread.error) {
      setFailed(true);
      if (failures.current < 4) {
        retry.current = window.setTimeout(() => stream.invalidate('notifications'), 1000 * 2 ** failures.current++);
      }
      return;
    }
    failures.current = 0;
    setFailed(false);
    setInbox({ rows: list.data, count: list.count ?? 0, unread: unread.count ?? 0, page: index });
  }, [userId, stream]);

  useEffect(() => {
    currentPage.current = page;
    const stop = stream.watch('notifications', () => void load());
    return () => {
      stop();
      request.current?.abort();
      window.clearTimeout(retry.current);
    };
  }, [stream, page, load]);

  async function markRead(id?: string) {
    setSaving(true);
    setSaveError(false);
    const update = supabase.from('notifications').update({ read_at: new Date().toISOString() })
      .eq('recipient_id', userId).is('read_at', null);
    if (id) update.eq('id', id);
    const { error } = await update;
    setSaving(false);
    if (error) setSaveError(true);
    else stream.invalidate('notifications');
  }

  return { inbox, page, setPage, load, failed, markRead, saving, saveError };
}
