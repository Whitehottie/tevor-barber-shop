import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useApp } from '../data/store';
import type { Appointment } from '../data/types';
import { inputValueToTimeLabel, timeLabelToInputValue } from '../lib/bookingConstants';
import { useFeedback } from './ActionFeedback';

export function RescheduleDialog({ booking, close }: { booking: Appointment; close: () => void }) {
  const { success } = useFeedback();
  const { barbers, users, currentUser, services, updateAppointment } = useApp();
  const canReassign = currentUser?.role === 'admin';
  const client = users.find(user => user.id === booking.ownerId)?.name || 'Client';
  const service = services.find(item => item.id === booking.serviceId)?.name;
  const dialog = useRef<HTMLDialogElement>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const time = /^\d{2}:\d{2}(:\d{2})?$/.test(booking.time)
    ? booking.time.slice(0, 5)
    : timeLabelToInputValue(booking.time);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    return () => element.close();
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setSaving(true);
    setError('');
    try {
      await updateAppointment(booking.id, {
        date: String(data.get('date')),
        time: inputValueToTimeLabel(String(data.get('time'))),
        ...(canReassign && { barberId: String(data.get('barber')) }),
        status: 'pending'
      });
      success('Appointment rescheduled.');
      close();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reschedule the booking.');
      setSaving(false);
    }
  }

  return (
    <dialog ref={dialog} className="booking-dialog admin-panel m-auto" aria-labelledby="reschedule-heading"
      onCancel={event => { event.preventDefault(); if (!saving) close(); }}>
      <form onSubmit={save}>
        <h2 id="reschedule-heading" className="text-lg font-bold">Reschedule appointment</h2>
        <p>{[client, service].filter(Boolean).join(' - ')}</p>
        <label>Date<input name="date" type="date" defaultValue={booking.date} required /></label>
        <label>Time<input name="time" type="time" defaultValue={time} required /></label>
        {canReassign && <label>Barber
          <select name="barber" defaultValue={booking.barberId} required>
            <option value="">Select a barber</option>
            {barbers.map(barber => <option key={barber.id} value={barber.id}>{barber.name}</option>)}
          </select>
        </label>}
        {error && <p role="alert" className="text-red-700">{error}</p>}
        <div className="flex flex-wrap justify-end gap-3">
          <button type="button" disabled={saving} onClick={close}>Cancel</button>
          <button type="submit" className="booking-primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
