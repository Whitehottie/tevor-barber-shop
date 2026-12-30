import { useFeedback } from '../../components/ActionFeedback';
import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { BookingReceipt } from './BookingReceipt';
import { motion } from 'framer-motion';
import { useApp } from '../../data/store';
import { useBookingSlots } from '../../lib/useBookingSlots';
import { isActiveAppointment } from '../../lib/appointmentStatus';
import {
  getLocalDateString,
  getMaxBookableDateString,
  isBarberListedForBooking,
  isLinkedBarber,
  canBookBarberOnDate,
  formatDisplayDate,
  MAX_BOOKING_DAYS_AHEAD
} from '../../lib/bookingConstants';
import { BarberAvatar } from '../../components/BarberAvatar';
import { ArrowLeft, ArrowRight, CalendarDays, Check, CheckCircleIcon, Info, Search } from 'lucide-react';

const steps = [
  { label: 'Service', title: 'Choose a service' },
  { label: 'Barber & date', title: 'Choose a barber and date' },
  { label: 'Time', title: 'Choose a time' },
  { label: 'Confirm', title: 'Review your booking' }
];

const fieldClass = 'block min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 text-base sm:text-sm text-slate-900';
const optionClass = 'rounded-lg border bg-white transition-colors aria-pressed:border-amber-500 aria-pressed:bg-amber-50';

export function BookAppointment() {
  const [receiptId, setReceiptId] = useState<string | null>(null);
  return (
    <>
      <BookingForm onBooked={setReceiptId} />
      {receiptId && <BookingReceipt id={receiptId} close={() => setReceiptId(null)} />}
    </>
  );
}

function BookingForm({ onBooked }: { onBooked: (id: string) => void }) {
  const {
    currentUser,
    services,
    barbers,
    addAppointment,
    loading,
    stream,
    appointments
  } = useApp();
  const [submitting, setSubmitting] = useState(false);
  const { error } = useFeedback();
  const [step, setStep] = useState(1);
  const [selectedService, setSelectedService] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedTime, setSelectedTime] = useState('');
  const [selectedBarber, setSelectedBarber] = useState('');
  const [barberSearch, setBarberSearch] = useState('');
  const [notes, setNotes] = useState('');
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const stepChanged = useRef(false);

  const today = getLocalDateString();
  const maxDate = getMaxBookableDateString();
  const hasActiveAppointment = appointments.some(
    item => item.ownerId === currentUser?.id && isActiveAppointment(item.status)
  );

  const dateInRange = selectedDate >= today && selectedDate <= maxDate;
  const invalidDate = Boolean(selectedDate) && !dateInRange;
  const activeServices = services.filter(item => item.active);
  const service = activeServices.find(item => item.id === selectedService);
  const listedBarbers = barbers.filter(
    (b) => isLinkedBarber(b) && isBarberListedForBooking(b.availability)
  );

  const barbersForSelectedDate = dateInRange
    ? listedBarbers.filter((b) =>
        canBookBarberOnDate(b.availability, selectedDate)
      )
    : listedBarbers;

  const barber = barbersForSelectedDate.find(option => option.id === selectedBarber);
  const query = barberSearch.trim().toLowerCase();
  const matchingBarbers = query
    ? barbersForSelectedDate.filter(option =>
        option.name.toLowerCase().includes(query) || option.specialty.toLowerCase().includes(query)
      )
    : barbersForSelectedDate;
  const selectionHidden = query && barber && !matchingBarbers.some(option => option.id === barber.id);

  useEffect(() => {
    if (selectedBarber && !barber) {
      setSelectedBarber('');
      setSelectedTime('');
    }
  }, [selectedBarber, barber]);

  useEffect(() => {
    if (stepChanged.current) stepHeading.current?.focus();
  }, [step]);

  const { slots: availableSlots, loading: checkingSlots, failed: slotError } =
    useBookingSlots(step >= 3 ? barber : undefined, selectedDate, service?.duration ?? 0);
  const timeAvailable = availableSlots.includes(selectedTime);

  function getBookingHint() {
    if (!service) return step === 1 ? 'Select a service to continue.' : 'Go back and choose an available service.';
    if (step === 1) return '';
    if (step === 2) {
      if (invalidDate) return 'Choose a date within the booking period.';
      if (!selectedDate && !barber) return 'Select a date and a barber to continue.';
      if (!barber) return 'Select a barber to continue.';
      return '';
    }
    if (!barber || !dateInRange) return 'Go back and choose an available barber and date.';
    if (slotError) return 'Could not check availability. Please try again.';
    if (checkingSlots || timeAvailable || !selectedTime) return '';
    if (step === 4) return 'This time is no longer available. Go back and choose another time.';
    return 'This time is no longer available. Choose another time.';
  }

  const bookingHint = getBookingHint();
  const canContinue = !bookingHint && (step !== 2 || dateInRange) && (step < 3 || timeAvailable);
  // The empty states already explain why no option can be selected.
  // The appointment refresh can mark our own slot as taken before the receipt opens.
  const showHint = !submitting && bookingHint && (
    (step === 1 && activeServices.length > 0) ||
    (step === 2 && barbersForSelectedDate.length > 0) ||
    (step === 3 && availableSlots.length > 0) ||
    step === 4
  );

  function moveToStep(nextStep: number) {
    stepChanged.current = true;
    setStep(nextStep);
  }

  const handleSubmit = async () => {
    if (!currentUser || submitting || hasActiveAppointment || !canContinue) return;
    setSubmitting(true);
    try {
      const saved = await addAppointment({
        ownerId: currentUser.id,
        serviceId: selectedService,
        barberId: selectedBarber,
        date: selectedDate,
        time: selectedTime,
        status: 'pending',
        notes
      });
      onBooked(saved.id);
      setStep(1);
      setSelectedService('');
      setSelectedBarber('');
      setSelectedDate('');
      setSelectedTime('');
      setBarberSearch('');
      setNotes('');
    } catch (err) {
      stream.invalidate('slots', selectedBarber);
      stream.invalidate('appointments');
      error(
        err instanceof Error ? err.message : 'Booking failed. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (!submitting && hasActiveAppointment) {
    return (
      <section className="admin-panel flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-900">
            <CalendarDays size={22} aria-hidden="true" />
          </span>
          <div className="space-y-1" role="status">
            <h2>You already have an active appointment</h2>
            <p className="text-slate-600">You can book again once your appointment is completed or cancelled.</p>
          </div>
        </div>
        <Link to="/client/appointments"
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-amber-400 px-4 font-semibold text-slate-950 hover:bg-amber-500">
          My Appointments <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </section>
    );
  }

  if (loading && !submitting && step === 1) {
    return <p className="admin-panel p-5 text-slate-600" role="status">Checking your appointments…</p>;
  }

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
      className="admin-panel [overflow-wrap:anywhere]">
      <ol aria-label="Booking progress" className="grid grid-cols-4 gap-1 border-b border-slate-200 p-2 sm:gap-2 sm:p-3">
        {steps.map(({ label }, index) => {
          const current = index === step - 1;
          const complete = index < step - 1;
          return (
            <li key={label} aria-current={current ? 'step' : undefined}
              className={`flex min-w-0 flex-col items-center gap-1 rounded-lg px-1 py-1.5 text-center text-xs font-semibold sm:flex-row sm:justify-center sm:gap-2 ${current
                ? 'bg-amber-50 text-amber-900' : complete ? 'text-slate-800' : 'text-slate-500'}`}>
              <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[0.6875rem] tabular-nums ${current
                ? 'bg-amber-400 text-slate-950' : complete ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100'}`}
                aria-hidden="true">
                {complete ? <Check size={12} strokeWidth={3} /> : index + 1}
              </span>
              <span>{label}{complete && <span className="sr-only"> (completed)</span>}</span>
            </li>
          );
        })}
      </ol>

      <section aria-labelledby="booking-step-heading" className="p-4 sm:p-5">
        <h2 id="booking-step-heading" ref={stepHeading} tabIndex={-1} className="mb-3 focus:outline-none">
          {steps[step - 1].title}
        </h2>

        {step === 1 && (
          activeServices.length ? (
            <fieldset className="grid min-w-0 gap-2" aria-labelledby="booking-step-heading">
              {activeServices.map(item => (
                <label key={item.id}
                  className="flex min-w-0 cursor-pointer items-center gap-3 rounded-lg border border-slate-200 p-3 transition-colors hover:border-amber-400 sm:px-4 has-[:checked]:border-amber-500 has-[:checked]:bg-amber-50 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-blue-500">
                  <input type="radio" name="booking-service" value={item.id} required
                    checked={item.id === selectedService} onChange={() => setSelectedService(item.id)}
                    className="h-4 w-4 shrink-0 accent-amber-600" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-slate-900">{item.name}</span>
                    <span className="block text-xs text-slate-600">{item.duration} min</span>
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums">₱{item.price.toLocaleString('en-PH')}</span>
                </label>
              ))}
            </fieldset>
          ) : (
            <p role="status" className="text-sm text-slate-600">No services are available for booking right now.</p>
          )
        )}

        {step === 2 && (
          <div className="grid gap-4">
            <div>
              <label htmlFor="booking-date" className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                Date
                {!selectedDate && <span className="text-xs font-medium text-amber-800">Required</span>}
              </label>
              <input id="booking-date" type="date" min={today} max={maxDate} value={selectedDate} required
                aria-invalid={invalidDate} aria-describedby="booking-date-hint"
                onChange={event => {
                  setSelectedDate(event.target.value);
                  setSelectedTime('');
                }}
                className={`mt-1 ${fieldClass} aria-[invalid=true]:border-red-500`} />
              <p id="booking-date-hint" className={`mt-1 text-xs ${invalidDate ? 'text-red-700' : 'text-slate-600'}`}>
                {invalidDate ? `Choose a date from ${formatDisplayDate(today)} to ${formatDisplayDate(maxDate)}.`
                  : `Book up to ${MAX_BOOKING_DAYS_AHEAD} days ahead.`}
              </p>
            </div>

            <fieldset className="min-w-0" aria-labelledby="booking-barber-label">
              <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <span id="booking-barber-label" className="text-sm font-semibold text-slate-800">Barber</span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium tabular-nums text-slate-600" role="status">
                    {matchingBarbers.length}<span className="sr-only"> barbers found</span>
                  </span>
                  {!barber && <span className="text-xs font-medium text-amber-800">Required</span>}
                </div>
                <label className="relative block min-w-0 sm:w-80">
                  <Search size={17} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input type="search" aria-label="Search barbers by name or specialty"
                    placeholder="Search name or specialty" value={barberSearch}
                    onChange={event => setBarberSearch(event.target.value)}
                    className={`${fieldClass} pl-10 placeholder:text-sm placeholder:text-slate-500`} />
                </label>
              </div>
              {selectionHidden && (
                <p className="mb-2 text-sm text-slate-600">
                  Selected barber: <strong>{barber.name}</strong>
                </p>
              )}
              {barbersForSelectedDate.length === 0 ? (
                <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600" role="status">
                  {listedBarbers.length === 0 ? 'No barbers are available for booking right now.' : 'No barbers are available on this date. Choose another date.'}
                </p>
              ) : matchingBarbers.length === 0 ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
                  <p>No matching barbers found.</p>
                  <button type="button" onClick={() => setBarberSearch('')}
                    className="py-2 font-semibold text-amber-800 hover:underline">Clear search</button>
                </div>
              ) : (
                <div className="grid gap-3 min-[540px]:grid-cols-2 xl:grid-cols-3">
                  {matchingBarbers.map(option => {
                    const selected = selectedBarber === option.id;
                    return (
                      <button key={option.id} type="button" aria-pressed={selected}
                        onClick={() => {
                          if (selected) return;
                          setSelectedBarber(option.id);
                          setSelectedTime('');
                        }}
                        className={`${optionClass} flex min-w-0 items-center gap-3 border-slate-200 p-3 text-left hover:border-amber-400`}>
                        <BarberAvatar name={option.name} avatarUrl={option.avatarUrl} size="sm" showInitials />
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold text-slate-900">{option.name}</span>
                          <span className="mt-0.5 block text-[0.8125rem] text-slate-600">{option.specialty}</span>
                        </span>
                        {selected && (
                          <Check size={18} aria-hidden="true" className="shrink-0 text-amber-600" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </fieldset>
          </div>
        )}

        {step === 3 && (
          <div className="grid gap-3">
            {barber && selectedDate && (
              <div className="flex min-w-0 items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 sm:w-fit sm:max-w-full sm:pr-4">
                <BarberAvatar name={barber.name} avatarUrl={barber.avatarUrl} size="sm" showInitials />
                <div className="flex min-w-0 flex-col gap-1 sm:flex-row sm:items-center sm:gap-4">
                  <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                    <strong className="text-base text-slate-950">{barber.name}</strong>
                    <span className="rounded-full bg-amber-200 px-2 py-0.5 text-xs font-semibold text-amber-950">Barber</span>
                  </div>
                  <time dateTime={selectedDate} className="flex items-center gap-1.5 text-sm font-medium text-slate-700 sm:shrink-0 sm:border-l sm:border-amber-300 sm:pl-4">
                    <CalendarDays size={16} aria-hidden="true" className="shrink-0 text-amber-800" />
                    {formatDisplayDate(selectedDate)}
                  </time>
                </div>
              </div>
            )}
            {checkingSlots || slotError ? (
              <p className="p-3 text-sm text-slate-600" role="status">
                {checkingSlots ? 'Checking available times...' : 'Could not check availability.'}
                {slotError && <button type="button" className="ml-2 font-semibold text-amber-800 hover:underline"
                  onClick={() => stream.invalidate('slots', selectedBarber)}>Retry</button>}
              </p>
            ) : availableSlots.length > 0 ? (
              <div role="group" aria-label="Available times"
                className="grid grid-cols-[repeat(auto-fill,minmax(4.75rem,1fr))] gap-2 sm:grid-cols-[repeat(auto-fill,minmax(6rem,1fr))]">
                {availableSlots.map(time => (
                  <button key={time} type="button" aria-pressed={selectedTime === time} onClick={() => setSelectedTime(time)}
                    className={`${optionClass} min-h-10 min-w-0 border-slate-200 px-1 text-sm font-medium tabular-nums text-slate-700 hover:border-amber-400 aria-pressed:text-amber-900`}>
                    {time}
                  </button>
                ))}
              </div>
            ) : (
              <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600" role="status">
                No time slots left. Go back to choose another barber or date.
              </p>
            )}
            <label htmlFor="booking-notes" className="block text-sm font-semibold text-slate-800">
              Notes <span className="font-normal text-slate-600">(optional)</span>
              <textarea id="booking-notes" value={notes} onChange={event => setNotes(event.target.value)} rows={2}
                className={`mt-1 resize-y py-2 ${fieldClass}`} />
            </label>
          </div>
        )}

        {step === 4 && (
          <dl className="grid gap-3 sm:grid-cols-3">
            <div className="grid grid-cols-[4rem_minmax(0,1fr)] items-center gap-2 sm:block">
              <dt className="text-xs font-medium text-slate-600">Service</dt>
              <dd className="font-semibold text-slate-900 sm:mt-1">
                {service?.name}
                {service && (
                  <span className="block text-xs font-normal text-slate-600">
                    {service.duration} min · ₱{service.price.toLocaleString('en-PH')}
                  </span>
                )}
              </dd>
            </div>
            <div className="grid grid-cols-[4rem_minmax(0,1fr)] items-center gap-2 sm:block">
              <dt className="text-xs font-medium text-slate-600">Barber</dt>
              {barber && (
                <dd className="flex min-w-0 items-center gap-2 font-semibold text-slate-900 sm:mt-1">
                  <BarberAvatar name={barber.name} avatarUrl={barber.avatarUrl} size="sm" showInitials />
                  <span className="min-w-0">{barber.name}</span>
                </dd>
              )}
            </div>
            <div className="grid grid-cols-[4rem_minmax(0,1fr)] items-center gap-2 sm:block">
              <dt className="text-xs font-medium text-slate-600">Date &amp; time</dt>
              {selectedDate && (
                <dd className="font-semibold text-slate-900 sm:mt-1">
                  <time dateTime={selectedDate} className="block">{formatDisplayDate(selectedDate)}</time>
                  <span className="block text-xs font-normal text-slate-600">{selectedTime}</span>
                </dd>
              )}
            </div>
            {notes.trim() && (
              <div className="border-t border-slate-200 pt-2 sm:col-span-3">
                <dt className="text-xs font-medium text-slate-600">Notes</dt>
                <dd className="mt-0.5 whitespace-pre-wrap text-sm text-slate-900">{notes}</dd>
              </div>
            )}
          </dl>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 px-4 py-3 sm:px-5">
        {step > 1 && (
          <button type="button" onClick={() => moveToStep(step - 1)} disabled={submitting}
            className="mr-auto inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 sm:min-h-10 sm:px-2.5">
            <ArrowLeft size={16} aria-hidden="true" />
            Back
          </button>
        )}
        <p id="booking-hint" role="status" aria-atomic="true"
          className="order-first flex w-full items-center gap-2 text-sm font-medium text-amber-900 empty:hidden sm:order-none sm:w-auto sm:flex-1 sm:justify-end sm:pr-2">
          {showHint && <><Info size={16} className="shrink-0 text-amber-700" aria-hidden="true" />{bookingHint}</>}
        </p>
        <button type="button" disabled={!canContinue || submitting} aria-describedby={showHint ? 'booking-hint' : undefined}
          onClick={() => step === steps.length ? void handleSubmit() : moveToStep(step + 1)}
          className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg bg-amber-400 px-2 font-semibold text-slate-950 hover:bg-amber-500 disabled:cursor-not-allowed disabled:opacity-55 sm:min-h-10 sm:flex-none sm:px-3.5">
          {step === steps.length ? (
            <>
              <CheckCircleIcon size={16} aria-hidden="true" />
              {submitting ? 'Booking…' : 'Confirm Booking'}
            </>
          ) : (
            <>Continue <ArrowRight size={16} aria-hidden="true" /></>
          )}
        </button>
      </div>
    </motion.div>
  );
}
