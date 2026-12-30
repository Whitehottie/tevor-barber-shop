import { getAppointmentStatusLabel, needsBarberConfirmation } from '../../lib/appointmentStatus';
import { bookingDate, bookingTime, initials } from './dashboardUtils';
import type { AdminBooking } from './useAdminBookings';

export function BookingStatus({ status }: Pick<AdminBooking, 'status'>) {
  return (
    <span className="admin-status" data-status={status}>
      {needsBarberConfirmation(status) ? 'Pending' : getAppointmentStatusLabel(status)}
    </span>
  );
}

export function BookingCells({ booking, showDate = true }: {
  booking: Pick<AdminBooking, 'client' | 'service' | 'barber' | 'date' | 'time' | 'status'>;
  showDate?: boolean;
}) {
  const { client, service, barber, date, time, status } = booking;
  return (
    <>
      <td>
        <div className="flex items-center gap-[0.8em] font-bold">
          <span className="admin-avatar" aria-hidden="true">{initials(client)}</span>
          {client}
        </div>
      </td>
      <td data-label={showDate ? 'Date & time' : 'Time'}>
        {showDate && <time dateTime={date}>{bookingDate(date)}</time>}
        <span className={showDate ? 'admin-booking-time' : undefined}>
          {bookingTime(time)}
        </span>
      </td>
      <td data-label="Service">{service}</td>
      <td data-label="Barber">{barber}</td>
      <td>
        <BookingStatus status={status} />
      </td>
    </>
  );
}
