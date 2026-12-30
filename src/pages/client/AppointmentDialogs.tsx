import { useLayoutEffect, useRef, useState, type FormEvent, type ReactNode, type RefObject } from 'react';
import { CalendarDays, Clock, Globe2, LoaderCircle, NotebookPen, Star, Timer, X } from 'lucide-react';
import { useFeedback } from '../../components/ActionFeedback';
import { BarberAvatar } from '../../components/BarberAvatar';
import { StarRating } from '../../components/StarRating';
import { useApp } from '../../data/store';
import type { Appointment, AppointmentFeedback, Barber, Service } from '../../data/types';
import { getAppointmentStatusBadgeClass, getAppointmentStatusLabel } from '../../lib/appointmentStatus';
import { bookingDate, bookingTime } from '../admin/dashboardUtils';

export interface ClientBooking {
  appointment: Appointment;
  service?: Service;
  barber?: Barber;
  feedback?: AppointmentFeedback;
}

export function BookingStatus({ status }: { status: Appointment['status'] }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${getAppointmentStatusBadgeClass(status)}`}>
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
      {getAppointmentStatusLabel(status)}
    </span>
  );
}

type DialogProps = { booking: ClientBooking; close: () => void };

export function AppointmentDialog({ title, close, busy, children, header, contentRef }: {
  header?: ReactNode;
  title: string;
  close: () => void;
  busy?: boolean;
  children: ReactNode;
  contentRef?: RefObject<HTMLDivElement>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog ref={ref} aria-label={header ? title : undefined} aria-labelledby={header ? undefined : "client-dialog-heading"}
      className="client-appointment-dialog m-auto max-h-[92dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto overscroll-contain rounded-2xl bg-white p-0 text-sm text-slate-950 shadow-2xl backdrop:bg-slate-950/45 backdrop:backdrop-blur-sm"
      onCancel={event => { event.preventDefault(); if (!busy) close(); }}
      onClick={event => { if (!busy && event.target === event.currentTarget) close(); }}>
      <div ref={contentRef} className="[overflow-wrap:anywhere]">
        {header ?? (
          <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200 bg-white py-2 pl-5 pr-3 sm:pl-6">
            <h2 id="client-dialog-heading">{title}</h2>
            <button type="button" aria-label="Close" disabled={busy} onClick={close}
              className="grid h-10 w-10 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900">
              <X size={20} aria-hidden="true" />
            </button>
          </div>
        )}
        {children}
      </div>
    </dialog>
  );
}

export function DetailsDialog({ booking, close }: DialogProps) {
  const { appointment, service, barber, feedback } = booking;
  const notes = [
    { title: 'Your notes', text: appointment.notes?.trim() },
    { title: 'Service notes', text: appointment.visitNotes?.trim() }
  ];
  return (
    <AppointmentDialog title="Appointment details" close={close}>
      <div className="space-y-5 p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <BarberAvatar name={barber?.name || 'Barber'} avatarUrl={barber?.avatarUrl} showInitials size="md" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <h3 className="text-xl font-bold tracking-tight">{service?.name || 'Service unavailable'}</h3>
              <BookingStatus status={appointment.status} />
            </div>
            <p className="mt-0.5 text-slate-600">{barber?.name ? `with ${barber.name}` : 'Barber unavailable'}</p>
          </div>
        </div>

        <dl className="visit-schedule">
          <div>
            <dt><CalendarDays aria-hidden="true" />Date</dt>
            <dd><time dateTime={appointment.date}>{bookingDate(appointment.date)}</time></dd>
          </div>
          <div>
            <dt><Clock aria-hidden="true" />Time</dt>
            <dd>{bookingTime(appointment.time)}</dd>
          </div>
          {service && (
            <div>
              <dt><Timer aria-hidden="true" />Duration</dt>
              <dd>{service.duration} min</dd>
            </div>
          )}
        </dl>

        {notes.map(({ title, text }) => text && (
          <section key={title}>
            <h3 className="flex items-center gap-2 font-semibold">
              <NotebookPen size={16} aria-hidden="true" className="text-amber-700" />{title}
            </h3>
            <p className="mt-1.5 whitespace-pre-wrap leading-6 text-slate-600">{text}</p>
          </section>
        ))}
        {feedback && (
          <section className="border-t border-slate-200 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">Your feedback</h3>
              <span className="flex items-center gap-2">
                <StarRating value={feedback.rating} size="sm" />{feedback.rating}/5
              </span>
            </div>
            {feedback.comment && <p className="mt-2 whitespace-pre-wrap text-slate-600">{feedback.comment}</p>}
          </section>
        )}
      </div>
    </AppointmentDialog>
  );
}

const ratings = ['Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

export function FeedbackDialog({ booking, close }: DialogProps) {
  const { appointment, service, barber } = booking;
  const { submitClientFeedback } = useApp();
  const { success } = useFeedback();
  const [rating, setRating] = useState(0);
  const [hovered, setHovered] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const preview = hovered || rating;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!rating || busy || booking.feedback || appointment.status !== 'completed') return;
    setBusy(true);
    setError('');
    try {
      await submitClientFeedback(appointment.id, rating, comment.trim());
      close();
      success('Thank you for your feedback!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit feedback. Please try again.');
      setBusy(false);
    }
  }

  return (
    <AppointmentDialog title="Leave feedback" busy={busy} close={close}>
      <form onSubmit={submit} className="p-5 sm:p-6">
        <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
          <BarberAvatar name={barber?.name || 'Barber'} avatarUrl={barber?.avatarUrl} size="sm" showInitials />
          <div className="min-w-0">
            <p className="font-semibold">{service?.name || 'Appointment'}{barber && ` with ${barber.name}`}</p>
            <p className="mt-0.5 text-[0.8125rem] text-slate-600">{bookingDate(appointment.date)} · {bookingTime(appointment.time)}</p>
          </div>
        </div>

        <fieldset disabled={busy} className="mt-5 min-w-0 text-center">
          <legend className="mx-auto text-lg font-bold tracking-tight">How was your experience?</legend>
          <div className="mx-auto mt-2 flex w-fit max-w-full" onPointerLeave={() => setHovered(0)}>
            {ratings.map((label, index) => {
              const value = index + 1;
              return (
                <label key={label} className="grid h-12 w-12 min-w-0 cursor-pointer place-items-center rounded-lg has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-blue-500"
                  onPointerEnter={event => { if (event.pointerType === 'mouse') setHovered(value); }}>
                  <input className="sr-only" type="radio" name="rating" required value={value}
                    aria-label={`${value} ${value === 1 ? 'star' : 'stars'} – ${label}`}
                    checked={rating === value} onChange={() => { setRating(value); setHovered(0); }} />
                  <Star aria-hidden="true" size={34} strokeWidth={1.6}
                    className={value <= preview ? 'fill-amber-400 text-amber-500' : 'fill-slate-50 text-slate-400'} />
                </label>
              );
            })}
          </div>
          <p className="mt-1 text-sm font-medium text-slate-600" aria-live="polite">
            {preview ? ratings[preview - 1] : 'Select a star to rate your visit'}
          </p>
        </fieldset>

        <label className="mt-5 block font-semibold" htmlFor="visit-comment">
          Comment <span className="font-normal text-slate-500">(optional)</span>
        </label>
        <textarea id="visit-comment" rows={3} value={comment} disabled={busy}
          onChange={event => setComment(event.target.value)} placeholder="What went well or could be better?"
          className="mt-2 block w-full resize-y rounded-lg border border-slate-300 px-3 py-2.5 text-base font-normal placeholder:text-slate-500 sm:text-sm" />
        <p className="mt-2 flex items-start gap-2 text-xs leading-5 text-slate-600">
          <Globe2 size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
          Your name and review may appear on our homepage.
        </p>
        {error && <p role="alert" className="mt-3 text-red-700">{error}</p>}
        <div className="mt-5 flex gap-3 font-semibold">
          <button type="button" disabled={busy} onClick={close}
            className="min-h-11 rounded-lg border border-slate-300 px-4 hover:bg-slate-50">Cancel</button>
          <button type="submit" disabled={!rating || busy}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-[var(--admin-gold)] px-3 hover:bg-amber-500 disabled:cursor-not-allowed disabled:bg-amber-100 disabled:text-amber-900">
            {busy && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}
            {busy ? 'Submitting…' : 'Submit feedback'}
          </button>
        </div>
      </form>
    </AppointmentDialog>
  );
}
