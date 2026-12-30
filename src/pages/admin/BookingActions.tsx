import { useFeedback } from '../../components/ActionFeedback';
import { BookingMenu } from '../../components/BookingMenu';
import { CalendarCheck, CircleX, Trash2 } from 'lucide-react';
import { useApp } from '../../data/store';
import {
  canBarberCheckIn, isActiveAppointment, needsBarberConfirmation
} from '../../lib/appointmentStatus';
import type { AdminBooking } from './useAdminBookings';

interface BookingActionsProps {
  booking: AdminBooking;
  busy: boolean;
  run: (action: () => Promise<void>, message: string) => void;
  clearSelection: () => void;
  onReschedule: () => void;
}

export function BookingActions({ booking, busy, run, clearSelection, onReschedule }: BookingActionsProps) {
  const { confirmAction } = useFeedback();
  const { updateAppointment, cancelAppointment, deleteAppointment } = useApp();
  const { id, status, client } = booking;
  const active = isActiveAppointment(status);
  const primary = needsBarberConfirmation(status)
    ? { label: 'Confirm', status: 'confirmed' as const }
    : canBarberCheckIn(status)
      ? { label: 'Check in', status: 'checked-in' as const }
      : status === 'checked-in'
        ? { label: 'Complete', status: 'completed' as const }
        : null;

  return (
    <div className="booking-actions">
      {primary && (
        <button type="button" className="booking-primary" disabled={busy}
          onClick={() => run(() => updateAppointment(id, { status: primary.status }), 'Booking updated.')}>
          {primary.label}
        </button>
      )}
      <BookingMenu client={client}>{closeMenu => (
        <>
          {active && (
            <>
              <button type="button" disabled={busy} onClick={() => {
                closeMenu();
                onReschedule();
              }}>
                <CalendarCheck aria-hidden="true" />Reschedule
              </button>
              <button type="button" disabled={busy} onClick={() => {
                closeMenu();
                confirmAction({
                  title: 'Cancel booking?',
                  message: `Cancel the booking for ${client} on ${booking.date}?`,
                  cancelLabel: 'Keep booking',
                  label: 'Cancel booking',
                  success: 'Booking cancelled.',
                  action: async () => {
                    await cancelAppointment(id);
                    clearSelection();
                  }
                });
              }}>
                <CircleX aria-hidden="true" />Cancel booking
              </button>
            </>
          )}
          <button type="button" disabled={busy} className="booking-delete" onClick={() => {
            closeMenu();
            confirmAction({
              title: 'Delete booking?',
              message: `This will permanently delete the booking for ${client} on ${booking.date}.`,
              label: 'Delete booking',
              success: 'Booking deleted.',
              action: async () => {
                await deleteAppointment(id);
                clearSelection();
              }
            });
          }}>
            <Trash2 aria-hidden="true" />Delete
          </button>
        </>
      )}</BookingMenu>
    </div>
  );
}
