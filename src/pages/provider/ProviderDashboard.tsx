import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useApp } from '../../data/store';
import { resolveProviderBarber } from '../../data/supabaseApi';
import { BarberAvailabilityControls } from '../../components/BarberAvailabilityControls';
import {
  AppointmentHistoryToolbar,
  AppointmentSelectCheckbox,
  useAppointmentSelection
} from '../../components/AppointmentHistoryToolbar';
import { getAvailabilityLabel } from '../../lib/bookingConstants';
import {
  canBarberCheckIn,
  compareAppointmentsByDateTime,
  getAppointmentStatusBadgeClass,
  getAppointmentStatusLabel,
  isActiveAppointment,
  isArchivedAppointment,
  needsBarberConfirmation
} from '../../lib/appointmentStatus';
import { getLocalDateString } from '../../lib/bookingConstants';
import type { AppointmentStatus } from '../../data/types';
import {
  CalendarIcon,
  ClockIcon,
  CheckCircleIcon,
  CalendarDaysIcon,
  XIcon,
  UserIcon
} from 'lucide-react';

export function ProviderDashboard() {
  const {
    currentUser,
    appointments,
    services,
    barbers,
    users,
    updateAppointment,
    cancelAppointment,
    deleteAppointments,
    updateBarber,
    ensureMyBarberProfile
  } = useApp();

  const [linkingProfile, setLinkingProfile] = useState(false);

  const [selectedDate, setSelectedDate] = useState(() => {
    const today = new Date();
    // Adjust for timezone offset to get local date
    const offset = today.getTimezoneOffset();
    const localDate = new Date(today.getTime() - (offset * 60 * 1000));
    return localDate.toISOString().split('T')[0];
  });
  const [viewMode, setViewMode] = useState<'day' | 'week' | 'all'>('day');
  const [currentTime, setCurrentTime] = useState(new Date());

  // Update current time every second
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const currentBarber = resolveProviderBarber(currentUser, barbers);
  const barberId = currentBarber?.id;

  useEffect(() => {
    if (!currentUser || currentBarber) return;
    setLinkingProfile(true);
    ensureMyBarberProfile().finally(() => setLinkingProfile(false));
  }, [currentUser, currentBarber, ensureMyBarberProfile]);

  const getClientName = (ownerId: string) =>
    users.find((u) => u.id === ownerId)?.name ?? 'Client';

  const providerAppointments = barberId
    ? appointments.filter((a) => a.barberId === barberId)
    : [];

  // Filter by selected date
  const dayAppointments = providerAppointments
    .filter((a) => a.date === selectedDate)
    .sort((a, b) => a.time.localeCompare(b.time));

  const pendingAppointments = providerAppointments.filter((a) =>
    needsBarberConfirmation(a.status)
  );
  const activeAppointments = providerAppointments.filter((a) =>
    isActiveAppointment(a.status)
  );
  const completedAppointments = providerAppointments.filter(
    (a) => a.status === 'completed'
  );
  const cancelledAppointments = providerAppointments.filter(
    (a) => a.status === 'cancelled'
  );

  const todayStr = getLocalDateString();

  const upcomingAppointments = useMemo(
    () =>
      providerAppointments
        .filter((a) => isActiveAppointment(a.status))
        .sort(compareAppointmentsByDateTime),
    [providerAppointments]
  );

  const otherDayUpcoming = useMemo(
    () => upcomingAppointments.filter((a) => a.date !== selectedDate),
    [upcomingAppointments, selectedDate]
  );

  const historyAppointments = useMemo(
    () =>
      providerAppointments
        .filter((a) => isArchivedAppointment(a.status))
        .sort((a, b) => -compareAppointmentsByDateTime(a, b)),
    [providerAppointments]
  );
  const historyIds = useMemo(
    () => historyAppointments.map((a) => a.id),
    [historyAppointments]
  );
  const historySelection = useAppointmentSelection(historyIds);

  // Convert time to consistent 12-hour format
  const formatTime12Hour = (time: string) => {
    if (!time) return '';
    
    // If time already contains AM/PM, return it as-is
    if (time.includes('AM') || time.includes('PM')) {
      return time;
    }
    
    // Otherwise, convert from 24-hour format
    const [hours, minutes] = time.split(':');
    const hour = parseInt(hours);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const hour12 = hour % 12 || 12;
    return `${hour12}:${minutes} ${ampm}`;
  };

  const handleCheckIn = (id: string) => {
    updateAppointment(id, {
      status: 'checked-in'
    });
    // Show success feedback
    const appointment = appointments.find(a => a.id === id);
    alert(`${getClientName(appointment?.ownerId ?? '')} has been checked in successfully!`);
  };

  const handleCheckOut = (id: string) => {
    updateAppointment(id, {
      status: 'completed'
    });
    // Show success feedback
    const appointment = appointments.find(a => a.id === id);
    alert(`${getClientName(appointment?.ownerId ?? '')}'s appointment has been completed!`);
  };

  const handleCancel = (id: string) => {
    if (window.confirm('Are you sure you want to cancel this appointment? This action cannot be undone.')) {
      cancelAppointment(id);
    }
  };

  const handleReschedule = (id: string) => {
    const appointment = appointments.find(a => a.id === id);
    const currentDate = appointment?.date || new Date().toISOString().split('T')[0];
    const currentTime = formatTime12Hour(appointment?.time || '09:00');
    
    const newDate = window.prompt('Enter new date (YYYY-MM-DD):', currentDate);
    if (newDate) {
      const newTime = window.prompt('Enter new time (12-hour format, e.g., 09:00 AM):', currentTime);
      if (newTime) {
        updateAppointment(id, {
          date: newDate,
          time: newTime,
          status: 'pending'
        });
      }
    }
  };

  const handleConfirm = async (id: string) => {
    const appointment = appointments.find((a) => a.id === id);
    await updateAppointment(id, { status: 'confirmed' });
    alert(
      `Appointment for ${getClientName(appointment?.ownerId ?? '')} is confirmed. The client will see it as confirmed.`
    );
  };

  const getStatusBadge = (status: AppointmentStatus) => (
    <span
      className={`text-xs px-2 py-1 rounded-full font-medium ${getAppointmentStatusBadgeClass(status)}`}>
      {getAppointmentStatusLabel(status)}
    </span>
  );

  const renderAppointmentActions = (appointment: (typeof appointments)[0], compact = false) => {
    const btn = compact ? 'px-2 py-1 text-xs' : 'px-4 py-2 text-sm';
    const icon = compact ? 'h-3 w-3 mr-1' : 'h-4 w-4 mr-2';

    return (
      <>
        {needsBarberConfirmation(appointment.status) && (
          <>
            <button
              type="button"
              onClick={() => void handleConfirm(appointment.id)}
              className={`bg-green-50 text-green-600 rounded-lg font-medium hover:bg-green-100 transition flex items-center ${btn}`}>
              <CheckCircleIcon className={icon} />
              Confirm
            </button>
            <button
              type="button"
              onClick={() => handleReschedule(appointment.id)}
              className={`bg-amber-50 text-amber-600 rounded-lg font-medium hover:bg-amber-100 transition flex items-center ${btn}`}>
              <CalendarDaysIcon className={icon} />
              Reschedule
            </button>
            <button
              type="button"
              onClick={() => handleCancel(appointment.id)}
              className={`bg-red-50 text-red-600 rounded-lg font-medium hover:bg-red-100 transition flex items-center ${btn}`}>
              <XIcon className={icon} />
              Cancel
            </button>
          </>
        )}
        {canBarberCheckIn(appointment.status) && (
          <>
            <button
              type="button"
              onClick={() => handleCheckIn(appointment.id)}
              className={`bg-blue-50 text-blue-600 rounded-lg font-medium hover:bg-blue-100 transition flex items-center ${btn}`}>
              <CalendarIcon className={icon} />
              Check-In
            </button>
            <button
              type="button"
              onClick={() => handleReschedule(appointment.id)}
              className={`bg-amber-50 text-amber-600 rounded-lg font-medium hover:bg-amber-100 transition flex items-center ${btn}`}>
              <CalendarDaysIcon className={icon} />
              Reschedule
            </button>
            <button
              type="button"
              onClick={() => handleCancel(appointment.id)}
              className={`bg-red-50 text-red-600 rounded-lg font-medium hover:bg-red-100 transition flex items-center ${btn}`}>
              <XIcon className={icon} />
              Cancel
            </button>
          </>
        )}
        {appointment.status === 'checked-in' && (
          <button
            type="button"
            onClick={() => handleCheckOut(appointment.id)}
            className={`bg-green-500 text-white rounded-lg font-medium hover:bg-green-600 transition flex items-center ${btn}`}>
            <CheckCircleIcon className={icon} />
            Complete
          </button>
        )}
      </>
    );
  };

  return (
    <motion.div
      initial={{
        opacity: 0,
        y: 20
      }}
      animate={{
        opacity: 1,
        y: 0
      }}
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8"
    >
      <div className="mb-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between mb-6">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Barber Schedule</h1>
            <p className="text-gray-600 mt-2">
              Welcome back, {currentUser?.name}. Manage your appointments and schedule.
            </p>
          </div>
          <div className="mt-4 md:mt-0 flex items-center space-x-2 bg-white p-2 rounded-lg shadow-sm border border-gray-200">
            <CalendarIcon className="h-5 w-5 text-blue-500 ml-2" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="border-none focus:ring-0 text-gray-700 font-medium bg-transparent"
            />
          </div>
        </div>

        {currentBarber && (
          <div className="mb-6 bg-white border border-gray-200 rounded-xl p-4 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <p className="font-semibold text-gray-900">
                Status: {getAvailabilityLabel(currentBarber.availability)}
              </p>
              <Link
                to="/provider/schedule"
                className="text-sm font-semibold text-amber-600 hover:text-amber-800">
                Full availability settings →
              </Link>
            </div>
            <BarberAvailabilityControls
              availability={currentBarber.availability}
              onSave={(availability) =>
                updateBarber(currentBarber.id, { availability })
              }
            />
          </div>
        )}

        {!currentBarber && (
          <div className="mb-6 bg-amber-50 border border-amber-200 text-amber-900 rounded-lg p-4 text-sm">
            {linkingProfile
              ? 'Linking your barber profile…'
              : 'Your account is not linked to a barber profile. Ask the shop admin to match your login name to your barber listing, or run supabase/migrations/barber_system_fixes.sql in Supabase.'}
          </div>
        )}

        {/* View Mode Tabs */}
        <div className="flex space-x-1 mb-6">
          <button
            onClick={() => setViewMode('day')}
            className={`px-4 py-2 rounded-lg font-medium transition ${
              viewMode === 'day' 
                ? 'bg-blue-500 text-white' 
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            <CalendarDaysIcon className="h-4 w-4 mr-2" />
            Day View
          </button>
          <button
            onClick={() => setViewMode('week')}
            className={`px-4 py-2 rounded-lg font-medium transition ${
              viewMode === 'week' 
                ? 'bg-blue-500 text-white' 
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            <CalendarDaysIcon className="h-4 w-4 mr-2" />
            Week View
          </button>
          <button
            onClick={() => setViewMode('all')}
            className={`px-4 py-2 rounded-lg font-medium transition ${
              viewMode === 'all' 
                ? 'bg-blue-500 text-white' 
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            <ClockIcon className="h-4 w-4 mr-2" />
            All Appointments
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            {pendingAppointments.length > 0 && (
              <div className="mb-6 rounded-xl border border-amber-300 bg-amber-50 p-4">
                <h3 className="text-sm font-semibold text-amber-900 mb-2">
                  {pendingAppointments.length} booking
                  {pendingAppointments.length === 1 ? '' : 's'} need your confirmation
                </h3>
                <ul className="space-y-2">
                  {pendingAppointments
                    .sort(compareAppointmentsByDateTime)
                    .map((appointment) => {
                      const service = services.find(
                        (s) => s.id === appointment.serviceId
                      );
                      return (
                        <li
                          key={appointment.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white rounded-lg border border-amber-200 px-3 py-2">
                          <div className="text-sm text-gray-800">
                            <span className="font-medium">
                              {getClientName(appointment.ownerId)}
                            </span>
                            {' — '}
                            {service?.name} on{' '}
                            {new Date(
                              appointment.date + 'T12:00:00'
                            ).toLocaleDateString()}{' '}
                            at {formatTime12Hour(appointment.time)}
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => setSelectedDate(appointment.date)}
                              className="text-xs font-medium px-2 py-1 rounded-md border border-amber-400 text-amber-800 hover:bg-amber-100">
                              View on calendar
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleConfirm(appointment.id)}
                              className="text-xs font-semibold px-2 py-1 rounded-md bg-green-600 text-white hover:bg-green-700">
                              Confirm
                            </button>
                          </div>
                        </li>
                      );
                    })}
                </ul>
              </div>
            )}

            {/* Appointment Stats */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-medium text-gray-500">Awaiting confirm</h3>
                  <span className="text-2xl font-bold text-amber-600">
                    {pendingAppointments.length}
                  </span>
                </div>
              </div>
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-medium text-gray-500">Upcoming</h3>
                  <span className="text-2xl font-bold text-blue-600">{activeAppointments.length}</span>
                </div>
              </div>
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-medium text-gray-500">Completed</h3>
                  <span className="text-2xl font-bold text-green-600">{completedAppointments.length}</span>
                </div>
              </div>
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-medium text-gray-500">Cancelled</h3>
                  <span className="text-2xl font-bold text-red-600">{cancelledAppointments.length}</span>
                </div>
              </div>
            </div>

            {/* Appointments List */}
            {viewMode === 'day' && (
              <div className="space-y-4">
                <h2 className="text-lg font-semibold text-gray-900 mb-4">
                  Appointments for {new Date(selectedDate).toLocaleDateString()}
                </h2>
                {dayAppointments.length > 0 ? (
                  dayAppointments.map((appointment) => {
                    const clientName = getClientName(appointment.ownerId);
                    const owner = users.find((u) => u.id === appointment.ownerId);
                    const service = services.find((s) => s.id === appointment.serviceId);

                    return (
                      <div
                        key={appointment.id}
                        className="bg-white rounded-xl shadow-sm border-l-4 border-blue-500 overflow-hidden"
                      >
                        <div className="p-6">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4">
                            <div className="flex items-center space-x-4">
                              <div className="bg-blue-50 text-blue-700 font-bold text-lg px-4 py-2 rounded-lg border border-blue-100">
                                {formatTime12Hour(appointment.time)}
                              </div>
                              <div>
                                <h3 className="text-lg font-bold text-gray-900">
                                  {clientName}
                                </h3>
                                <p className="text-sm text-gray-500">
                                  {service?.name}
                                </p>
                              </div>
                            </div>
                            <div className="mt-4 sm:mt-0 flex items-center space-x-3">
                              {getStatusBadge(appointment.status)}
                              <Link
                                to={`/provider/appointment/${appointment.id}`}
                                className="text-blue-600 hover:text-blue-800 text-sm font-medium"
                              >
                                View Details →
                              </Link>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm text-gray-600 bg-gray-50 p-4 rounded-lg">
                            <div className="flex items-center">
                              <UserIcon className="h-4 w-4 mr-2 text-gray-400" />
                              Owner: {owner?.name}
                            </div>
                            <div className="flex items-center">
                              <ClockIcon className="h-4 w-4 mr-2 text-gray-400" />
                              Service: {service?.name} ({service?.duration}m)
                            </div>
                          </div>

                          <div className="mt-4 flex flex-wrap gap-2 justify-end">
                            {renderAppointmentActions(appointment)}
                          </div>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="space-y-4">
                    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center">
                      <CalendarIcon className="h-12 w-12 mx-auto text-gray-300 mb-4" />
                      <h3 className="text-lg font-medium text-gray-900 mb-2">
                        No appointments on this date
                      </h3>
                      <p className="text-gray-500">
                        Change the date above or pick a booking below.
                      </p>
                    </div>
                    {otherDayUpcoming.length > 0 && (
                      <div className="bg-white rounded-xl shadow-sm border border-blue-200 p-6">
                        <h3 className="text-base font-semibold text-gray-900 mb-3">
                          Upcoming on other dates ({otherDayUpcoming.length})
                        </h3>
                        <div className="space-y-3">
                          {otherDayUpcoming.map((appointment) => {
                            const service = services.find(
                              (s) => s.id === appointment.serviceId
                            );
                            return (
                              <div
                                key={appointment.id}
                                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 border border-gray-200 rounded-lg hover:bg-gray-50">
                                <div>
                                  <p className="font-medium text-gray-900">
                                    {getClientName(appointment.ownerId)} —{' '}
                                    {service?.name}
                                  </p>
                                  <p className="text-sm text-gray-500">
                                    {new Date(
                                      appointment.date + 'T12:00:00'
                                    ).toLocaleDateString()}{' '}
                                    at {formatTime12Hour(appointment.time)}
                                  </p>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                  {getStatusBadge(appointment.status)}
                                  <button
                                    type="button"
                                    onClick={() => setSelectedDate(appointment.date)}
                                    className="text-sm font-medium text-blue-600 hover:text-blue-800">
                                    Open this day →
                                  </button>
                                  {renderAppointmentActions(appointment, true)}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {viewMode === 'week' && (
              <div className="space-y-4">
                <h2 className="text-lg font-semibold text-gray-900 mb-4">
                  Upcoming schedule
                </h2>
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                  <div className="space-y-3">
                    {upcomingAppointments.length === 0 && (
                      <p className="text-center text-gray-500 py-6">
                        No upcoming appointments.
                      </p>
                    )}
                    {upcomingAppointments.map((appointment) => {
                      const clientName = getClientName(appointment.ownerId);
                      return (
                        <div key={appointment.id} className="flex items-center justify-between p-3 border border-gray-200 rounded-lg">
                          <div className="flex-1">
                            <p className="font-medium text-gray-900">
                              {clientName} - {new Date(appointment.date).toLocaleDateString()}
                            </p>
                            <p className="text-sm text-gray-500">
                              {formatTime12Hour(appointment.time)} • {services.find((s) => s.id === appointment.serviceId)?.name}
                            </p>
                          </div>
                          <div className="flex items-center space-x-2">
                            {getStatusBadge(appointment.status)}
                            <div className="flex flex-wrap gap-1 justify-end">
                              {renderAppointmentActions(appointment, true)}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {viewMode === 'all' && (
              <div className="space-y-4">
                <h2 className="text-lg font-semibold text-gray-900 mb-4">
                  All upcoming & active
                </h2>
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                  <div className="divide-y divide-gray-200">
                    {upcomingAppointments.length === 0 && (
                      <p className="text-center text-gray-500 py-8">
                        No active appointments.
                      </p>
                    )}
                    {upcomingAppointments.map((appointment) => {
                      const clientName = getClientName(appointment.ownerId);
                      const owner = users.find((u) => u.id === appointment.ownerId);
                      const service = services.find((s) => s.id === appointment.serviceId);

                      return (
                        <div key={appointment.id} className="p-6 hover:bg-gray-50 transition">
                          <div className="flex items-center justify-between">
                            <div className="flex-1">
                              <div className="flex items-center space-x-4">
                                <div>
                                  <h3 className="text-lg font-bold text-gray-900">
                                    {clientName}
                                  </h3>
                                  <p className="text-sm text-gray-500">
                                    {service?.name}
                                  </p>
                                </div>
                              </div>
                            </div>
                            <div className="text-right">
                              <p className="text-sm text-gray-500">
                                {new Date(appointment.date).toLocaleDateString()}
                              </p>
                              <p className="text-lg font-bold text-gray-900">
                                {formatTime12Hour(appointment.time)}
                              </p>
                              {getStatusBadge(appointment.status)}
                            </div>
                          </div>
                          <div className="mt-3 flex flex-wrap gap-2 justify-end items-center">
                            {renderAppointmentActions(appointment, true)}
                            <Link
                              to={`/provider/appointment/${appointment.id}`}
                              className="text-blue-600 hover:text-blue-800 text-sm font-medium"
                            >
                              Details →
                            </Link>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Real-time Clock */}
          <div className="space-y-6">
            <div className="bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl shadow-sm p-6 text-white">
              <h2 className="text-lg font-semibold mb-2">
                Current Time
              </h2>
              <div className="text-3xl font-bold mb-1">
                {currentTime.toLocaleTimeString()}
              </div>
              <div className="text-sm text-indigo-100">
                {currentTime.toLocaleDateString('en-US', { 
                  weekday: 'long', 
                  year: 'numeric', 
                  month: 'long', 
                  day: 'numeric' 
                })}
              </div>
            </div>

            {/* Daily Summary */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">
                Daily Summary - {new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-US', { 
                  weekday: 'short', 
                  month: 'short', 
                  day: 'numeric' 
                })}
                {(() => {
                const today = new Date();
                const offset = today.getTimezoneOffset();
                const localToday = new Date(today.getTime() - (offset * 60 * 1000));
                return selectedDate === localToday.toISOString().split('T')[0];
              })() && (
                  <span className="ml-2 text-xs bg-green-100 text-green-800 px-2 py-1 rounded-full">
                    Today
                  </span>
                )}
              </h2>
              <div className="space-y-4">
                <div className="flex justify-between items-center pb-3 border-b border-gray-100">
                  <span className="text-gray-600">Total Appointments</span>
                  <span className="font-bold text-gray-900">
                    {dayAppointments.length}
                  </span>
                </div>
                <div className="flex justify-between items-center pb-3 border-b border-gray-100">
                  <span className="text-gray-600">Completed</span>
                  <span className="font-bold text-green-600">
                    {dayAppointments.filter((a) => a.status === 'completed').length}
                  </span>
                </div>
                <div className="flex justify-between items-center pb-3 border-b border-gray-100">
                  <span className="text-gray-600">Checked In</span>
                  <span className="font-bold text-blue-600">
                    {dayAppointments.filter((a) => a.status === 'checked-in').length}
                  </span>
                </div>
                <div className="flex justify-between items-center pb-3 border-b border-gray-100">
                  <span className="text-gray-600">Cancelled</span>
                  <span className="font-bold text-red-600">
                    {dayAppointments.filter((a) => a.status === 'cancelled').length}
                  </span>
                </div>
                <div className="flex justify-between items-center pb-3 border-b border-gray-100">
                  <span className="text-gray-600">Revenue (₱)</span>
                  <span className="font-bold text-green-600">
                    {dayAppointments
                      .filter((a) => a.status === 'completed')
                      .reduce((total, appointment) => {
                        const service = services.find((s) => s.id === appointment.serviceId);
                        return total + (service?.price || 0);
                      }, 0)
                      .toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-600">Remaining</span>
                  <span className="font-bold text-gray-900">
                    {dayAppointments.filter((a) => needsBarberConfirmation(a.status)).length}
                  </span>
                </div>
              </div>
            </div>

            {/* Next Appointment */}
            <div className="bg-gradient-to-br from-amber-500 to-orange-600 rounded-xl shadow-sm p-6 text-white">
              <h2 className="text-lg font-semibold mb-2">Next Appointment</h2>
              {(() => {
                const nextAppointment = upcomingAppointments.find(
                  (a) => a.date >= todayStr
                );
                
                if (nextAppointment) {
                  const service = services.find(s => s.id === nextAppointment.serviceId);
                  return (
                    <div className="space-y-2">
                      <div className="flex items-center">
                        <ClockIcon className="h-4 w-4 mr-2 text-amber-200" />
                        <span className="font-medium">
                          {formatTime12Hour(nextAppointment.time)}
                        </span>
                      </div>
                      <div className="text-sm text-amber-100">
                        {getClientName(nextAppointment.ownerId)} - {service?.name}
                      </div>
                      <div className="text-xs text-amber-200">
                        {nextAppointment.date}
                      </div>
                    </div>
                  );
                } else {
                  return (
                    <div className="text-amber-100">
                      No upcoming appointments today
                    </div>
                  );
                }
              })()}
            </div>

            <div className="bg-gradient-to-br from-blue-500 to-teal-500 rounded-xl shadow-sm p-6 text-white">
              <h2 className="text-lg font-semibold mb-2">Quick Actions</h2>
              <ul className="space-y-3 text-sm text-blue-50">
                <li className="flex items-start">
                  <CheckCircleIcon className="h-5 w-5 mr-2 flex-shrink-0 text-blue-200" />
                  <span>
                    Confirm pending appointments so clients see &quot;Confirmed&quot;
                  </span>
                </li>
                <li className="flex items-start">
                  <CheckCircleIcon className="h-5 w-5 mr-2 flex-shrink-0 text-blue-200" />
                  <span>
                    Reschedule appointments with client approval
                  </span>
                </li>
                <li className="flex items-start">
                  <CheckCircleIcon className="h-5 w-5 mr-2 flex-shrink-0 text-blue-200" />
                  <span>
                    Manage your daily schedule efficiently
                  </span>
                </li>
                <li className="flex items-start">
                  <CheckCircleIcon className="h-5 w-5 mr-2 flex-shrink-0 text-blue-200" />
                  <span>
                    <Link
                      to="/provider/schedule"
                      className="text-blue-100 hover:text-blue-200 underline"
                    >
                      Manage your schedule
                    </Link>
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {barberId && (
          <div className="mt-10 bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-xl font-semibold text-gray-900">Appointment history</h2>
              <p className="text-sm text-gray-500 mt-1">
                Completed and cancelled visits only. New bookings appear above in your
                schedule — use Select here to remove old records.
              </p>
            </div>
            <div className="px-6 py-4 border-b border-gray-100 bg-gray-50">
              <AppointmentHistoryToolbar
                appointments={historyAppointments}
                selection={historySelection}
                onDeleteIds={deleteAppointments}
                emptyMessage="No appointments yet."
              />
            </div>
            {historyAppointments.length > 0 ? (
              <div className="divide-y divide-gray-100 max-h-[28rem] overflow-y-auto">
                {historyAppointments.map((appointment) => {
                  const service = services.find((s) => s.id === appointment.serviceId);
                  const rowSelected = historySelection.isSelected(appointment.id);
                  return (
                    <div
                      key={appointment.id}
                      className={`px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        rowSelected ? 'bg-amber-50' : 'hover:bg-gray-50'
                      }`}
                      onClick={() => {
                        if (historySelection.selectMode) {
                          historySelection.toggleOne(appointment.id);
                        }
                      }}>
                      <div className="flex items-start gap-3 min-w-0">
                        <AppointmentSelectCheckbox
                          appointmentId={appointment.id}
                          selection={historySelection}
                          onToggle={() =>
                            historySelection.toggleOne(appointment.id)
                          }
                        />
                        <div>
                          <p className="font-medium text-gray-900">
                            {getClientName(appointment.ownerId)} — {service?.name}
                          </p>
                          <p className="text-sm text-gray-500">
                            {appointment.date} at {formatTime12Hour(appointment.time)}
                          </p>
                        </div>
                      </div>
                      {getStatusBadge(appointment.status)}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="px-6 py-8 text-center text-gray-500 text-sm">
                No completed or cancelled visits yet. Active bookings stay in the schedule
                above.
              </p>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}
