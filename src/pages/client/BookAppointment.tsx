import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useApp } from '../../data/store';
import {
  getBookableSlotsForDate,
  getLocalDateString,
  getMaxBookableDateString,
  isBarberListedForBooking,
  isLinkedBarber,
  canBookBarberOnDate,
  getAvailabilityLabel,
  getSessionScheduleLabel,
  MAX_BOOKING_DAYS_AHEAD
} from '../../lib/bookingConstants';
import { BarberAvatar } from '../../components/BarberAvatar';
import {
  CalendarIcon,
  ScissorsIcon,
  CheckCircleIcon
} from 'lucide-react';

export function BookAppointment() {
  const {
    currentUser,
    services,
    barbers,
    addAppointment,
    appointments
  } = useApp();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [bookError, setBookError] = useState('');
  const [step, setStep] = useState(1);
  const [selectedService, setSelectedService] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedTime, setSelectedTime] = useState('');
  const [selectedBarber, setSelectedBarber] = useState('');
  const [notes, setNotes] = useState('');

  const today = getLocalDateString();
  const maxDate = getMaxBookableDateString();

  const listedBarbers = barbers.filter(
    (b) => isLinkedBarber(b) && isBarberListedForBooking(b.availability)
  );

  const barbersForSelectedDate = selectedDate
    ? listedBarbers.filter((b) =>
        canBookBarberOnDate(b.availability, selectedDate)
      )
    : listedBarbers;

  useEffect(() => {
    if (
      selectedBarber &&
      selectedDate &&
      !canBookBarberOnDate(
        barbers.find((b) => b.id === selectedBarber)?.availability ?? {
          acceptingBookings: false,
          offDutyDates: [],
          slotIntervalMinutes: 30,
          sessionStartTime: '9:00 AM',
          sessionEndTime: '4:00 PM'
        },
        selectedDate
      )
    ) {
      setSelectedBarber('');
      setSelectedTime('');
    }
  }, [selectedDate, selectedBarber, barbers]);

  const getAvailableTimeSlots = () => {
    if (!selectedDate || !selectedBarber) return [];
    const barber = barbers.find((b) => b.id === selectedBarber);
    if (!barber) return [];
    const bookedTimes = appointments
      .filter(
        (a) =>
          a.date === selectedDate &&
          a.barberId === selectedBarber &&
          a.status !== 'cancelled'
      )
      .map((a) => a.time);
    return getBookableSlotsForDate(
      barber.availability,
      selectedDate,
      bookedTimes
    );
  };

  const handleNext = () => {
    if (step < 4) setStep(step + 1);
  };

  const handleBack = () => {
    if (step > 1) setStep(step - 1);
  };

  const handleSubmit = async () => {
    if (!currentUser) return;
    setBookError('');
    setSubmitting(true);
    try {
      await addAppointment({
        ownerId: currentUser.id,
        serviceId: selectedService,
        barberId: selectedBarber,
        date: selectedDate,
        time: selectedTime,
        status: 'pending',
        notes
      });
      navigate('/client/appointments');
    } catch (err) {
      setBookError(
        err instanceof Error ? err.message : 'Booking failed. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Book Appointment</h1>
        <p className="text-gray-600 mt-2">
          Pick a service, barber, and any upcoming day. Time slots follow each barber&apos;s schedule.
        </p>
      </div>

      <div className="mb-8">
        <div className="flex items-center justify-between relative">
          <div className="absolute left-0 top-1/2 transform -translate-y-1/2 w-full h-1 bg-gray-200 -z-10" />
          <div
            className="absolute left-0 top-1/2 transform -translate-y-1/2 h-1 bg-amber-500 -z-10 transition-all duration-300"
            style={{ width: `${((step - 1) / 3) * 100}%` }}
          />
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className={`w-10 h-10 rounded-full flex items-center justify-center font-bold border-4 ${
                step >= i
                  ? 'bg-amber-500 border-amber-200 text-white'
                  : 'bg-white border-gray-200 text-gray-400'
              }`}>
              {step > i ? <CheckCircleIcon className="h-5 w-5" /> : i}
            </div>
          ))}
        </div>
        <div className="flex justify-between mt-2 text-xs font-medium text-gray-500">
          <span>Service</span>
          <span>Barber & Date</span>
          <span>Time</span>
          <span>Confirm</span>
        </div>
      </div>

      {bookError && (
        <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
          {bookError}
        </div>
      )}

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 md:p-8">
        {step === 1 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Select Service</h2>
            <select
              value={selectedService}
              onChange={(e) => setSelectedService(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500">
              <option value="">Select a service...</option>
              {services
                .filter((s) => s.active)
                .map((service) => (
                  <option key={service.id} value={service.id}>
                    {service.name} — {service.duration} mins (₱{service.price})
                  </option>
                ))}
            </select>
          </motion.div>
        )}

        {step === 2 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">
              Select Barber & Date
            </h2>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Select date
              </label>
              <input
                type="date"
                min={today}
                max={maxDate}
                value={selectedDate}
                onChange={(e) => {
                  setSelectedDate(e.target.value);
                  setSelectedTime('');
                }}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500"
              />
              <p className="text-xs text-gray-500 mt-1">
                Book any day from today up to {MAX_BOOKING_DAYS_AHEAD} days ahead.
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Choose your barber
              </label>
              {listedBarbers.length === 0 && (
                <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-3 mb-4">
                  All barbers are offline. Please try again later.
                </p>
              )}
              {selectedDate && barbersForSelectedDate.length === 0 && listedBarbers.length > 0 && (
                <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-3 mb-4">
                  No barbers available on this date — they may be off duty or offline.
                  Try another day.
                </p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {barbersForSelectedDate.map((barber) => (
                  <div
                    key={barber.id}
                    onClick={() => setSelectedBarber(barber.id)}
                    className={`cursor-pointer p-4 rounded-lg border-2 transition-all ${
                      selectedBarber === barber.id
                        ? 'border-amber-500 bg-amber-50'
                        : 'border-gray-200 hover:border-amber-300'
                    }`}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <BarberAvatar
                          name={barber.name}
                          avatarUrl={barber.avatarUrl}
                          size="md"
                          selected={selectedBarber === barber.id}
                        />
                        <div>
                          <p className="font-semibold text-gray-900">{barber.name}</p>
                          <p className="text-sm text-gray-500">{barber.specialty}</p>
                        </div>
                      </div>
                      <span className="text-xs font-medium px-2 py-1 rounded-full bg-gray-100 text-gray-600">
                        {getAvailabilityLabel(barber.availability)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {step === 3 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Select Time Slot</h2>
            <p className="text-sm text-gray-500 mb-4">
              {selectedBarber
                ? getSessionScheduleLabel(
                    barbers.find((b) => b.id === selectedBarber)!.availability
                  )
                : 'Select a barber to see available times'}
            </p>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
              {getAvailableTimeSlots().map((time) => (
                <div
                  key={time}
                  onClick={() => setSelectedTime(time)}
                  className={`cursor-pointer py-3 text-center rounded-lg border-2 transition-all ${
                    selectedTime === time
                      ? 'border-amber-500 bg-amber-50 text-amber-700 font-semibold'
                      : 'border-gray-200 hover:border-amber-300 text-gray-700'
                  }`}>
                  {time}
                </div>
              ))}
              {getAvailableTimeSlots().length === 0 && (
                <div className="col-span-full text-center py-8 text-gray-500">
                  No slots left on this date. Choose another date or barber.
                </div>
              )}
            </div>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500"
              placeholder="Notes (optional)"
            />
          </motion.div>
        )}

        {step === 4 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Confirm</h2>
            <div className="bg-gray-50 rounded-lg p-6 space-y-4">
              <p>
                <strong>Service:</strong>{' '}
                {services.find((s) => s.id === selectedService)?.name}
              </p>
              <div className="flex items-center gap-3">
                <strong className="shrink-0">Barber:</strong>
                {(() => {
                  const barber = barbers.find((v) => v.id === selectedBarber);
                  if (!barber) return null;
                  return (
                    <div className="flex items-center gap-2">
                      <BarberAvatar
                        name={barber.name}
                        avatarUrl={barber.avatarUrl}
                        size="sm"
                      />
                      <span>{barber.name}</span>
                    </div>
                  );
                })()}
              </div>
              <p>
                <strong>When:</strong>{' '}
                {new Date(selectedDate + 'T12:00:00').toLocaleDateString('en-US', {
                  weekday: 'long',
                  month: 'long',
                  day: 'numeric',
                  year: 'numeric'
                })}{' '}
                at {selectedTime}
              </p>
            </div>
          </motion.div>
        )}

        <div className="mt-8 flex justify-between pt-6 border-t border-gray-200">
          <button
            onClick={handleBack}
            disabled={step === 1}
            className={`px-6 py-2 rounded-lg font-medium ${
              step === 1 ? 'text-gray-400' : 'text-gray-700 hover:bg-gray-100'
            }`}>
            Back
          </button>
          {step < 4 ? (
            <button
              onClick={handleNext}
              disabled={
                (step === 1 && !selectedService) ||
                (step === 2 && (!selectedBarber || !selectedDate)) ||
                (step === 3 && !selectedTime)
              }
              className="bg-amber-500 text-white px-6 py-2 rounded-lg font-medium hover:bg-amber-600 disabled:opacity-50">
              Next Step
            </button>
          ) : (
            <button
              onClick={handleSubmit}
              disabled={submitting}
              className="bg-amber-500 text-white px-6 py-2 rounded-lg font-medium hover:bg-amber-600 flex items-center disabled:opacity-60">
              <CheckCircleIcon className="h-5 w-5 mr-2" />
              {submitting ? 'Booking...' : 'Confirm Booking'}
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}
