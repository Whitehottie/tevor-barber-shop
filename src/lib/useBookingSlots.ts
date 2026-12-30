import { useEffect, useState } from 'react';
import { useApp } from '../data/store';
import type { Barber } from '../data/types';
import { supabase } from './supabase';
import { getBookableSlotsForDate, getLocalDateString, parseTimeLabel } from './bookingConstants';

type Busy = { start_minute: number; end_minute: number };

export function useBookingSlots(barber: Barber | undefined, date: string, duration: number) {
  const { stream } = useApp();
  const id = barber?.id;
  const key = id && date ? id + '/' + date : '';
  const [snapshot, setSnapshot] = useState<{ key: string; busy: Busy[] | null }>();
  const [, tick] = useState(0);

  useEffect(() => {
    if (!id || !key) return;
    let request: AbortController | undefined;
    let retry: number | undefined;
    let delay = 1000;
    async function load(ids?: string[]) {
      if (!id || (ids && !ids.includes(id))) return;
      request?.abort();
      window.clearTimeout(retry);
      request = new AbortController();
      const { signal } = request;
      const { data, error } = await supabase.rpc('busy_minutes', { stylist: id, day_date: date }).abortSignal(signal);
      if (signal.aborted) return;
      setSnapshot({ key, busy: error ? null : data });
      if (error && error.code !== 'PGRST202') {
        retry = window.setTimeout(load, delay);
        delay = Math.min(delay * 2, 30000);
      } else delay = 1000;
    }
    setSnapshot(undefined);
    const stop = stream.watch('slots', load);
    return () => {
      stop();
      request?.abort();
      window.clearTimeout(retry);
    };
  }, [stream, id, date, key]);

  const current = snapshot?.key === key ? snapshot : undefined;
  const busy = current?.busy;
  const end = barber && parseTimeLabel(barber.availability.sessionEndTime);
  const slots = barber && busy && duration > 0 && end
    ? getBookableSlotsForDate(barber.availability, date, []).filter(label => {
        const start = parseTimeLabel(label);
        return start !== null && start + duration <= end && !busy.some(block =>
          start < block.end_minute && start + duration > block.start_minute);
      })
    : [];
  // Remove elapsed slots even on an idle page, without making a network request.
  const first = slots[0];
  useEffect(() => {
    if (!first || date !== getLocalDateString()) return;
    const time = new Date();
    time.setHours(0, parseTimeLabel(first) ?? 0, 0, 0);
    const timer = window.setTimeout(() => tick(n => n + 1), Math.max(0, time.getTime() - Date.now()) + 50);
    return () => window.clearTimeout(timer);
  }, [first, date]);
  return { slots, loading: Boolean(key && !current), failed: busy === null };
}
