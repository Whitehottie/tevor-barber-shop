import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { useApp } from '../../data/store';
import {
  canClientCancel,
  getAppointmentStatusBadgeClass,
  getAppointmentStatusLabel
} from '../../lib/appointmentStatus';
import type { AppointmentStatus } from '../../data/types';
import {
  AppointmentHistoryToolbar,
  AppointmentSelectCheckbox,
  useAppointmentSelection
} from '../../components/AppointmentHistoryToolbar';
import { StarRating } from '../../components/StarRating';
import { CalendarIcon, ClockIcon, UserIcon } from 'lucide-react';

export function MyAppointments() {
  const {
    currentUser,
    appointments,
    services,
    barbers,
    appointmentFeedback,
    cancelAppointment,
    deleteAppointments,
    refreshAppointmentFeedback,
    submitClientFeedback
  } = useApp();

  const [feedbackForId, setFeedbackForId] = useState<string | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [feedbackError, setFeedbackError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    void refreshAppointmentFeedback().catch(() => {});
  }, [refreshAppointmentFeedback]);

  const feedbackByAppointment = useMemo(() => {
    const map = new Map<string, (typeof appointmentFeedback)[0]>();
    for (const f of appointmentFeedback) {
      if (f.appointmentId) map.set(f.appointmentId, f);
    }
    return map;
  }, [appointmentFeedback]);

  const userAppointments = appointments
    .filter((a) => a.ownerId === currentUser?.id)
    .sort(
      (a, b) =>
        new Date(`${b.date}T${b.time}`).getTime() -
        new Date(`${a.date}T${a.time}`).getTime()
    );

  const visibleIds = useMemo(
    () => userAppointments.map((a) => a.id),
    [userAppointments]
  );
  const selection = useAppointmentSelection(visibleIds);

  const getStatusBadge = (status: AppointmentStatus) => (
    <span
      className={`text-xs px-2 py-1 rounded-full font-medium ${getAppointmentStatusBadgeClass(status)}`}>
      {getAppointmentStatusLabel(status)}
    </span>
  );

  const openFeedback = (appointmentId: string) => {
    setFeedbackForId(appointmentId);
    setRating(5);
    setComment('');
    setFeedbackError('');
  };

  const submitFeedback = async () => {
    if (!feedbackForId || rating < 1) return;
    setSubmitting(true);
    setFeedbackError('');
    try {
      await submitClientFeedback(feedbackForId, rating, comment);
      setFeedbackForId(null);
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : 'Could not submit feedback.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">My Appointments</h1>
        <p className="text-gray-600 mt-2">
          View visits and rate completed appointments.
        </p>
      </div>

      {feedbackForId && (
        <div className="mb-6 bg-white border border-amber-300 rounded-xl p-5 shadow-sm">
          <h3 className="font-semibold text-gray-900 mb-3">Rate your visit</h3>
          <p className="text-sm text-gray-600 mb-3">How was your experience?</p>
          <StarRating value={rating} interactive onChange={setRating} size="lg" />
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={3}
            placeholder="Share your feedback (optional)"
            className="mt-4 w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
          {feedbackError && (
            <p className="mt-2 text-sm text-red-600">{feedbackError}</p>
          )}
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => void submitFeedback()}
              className="px-4 py-2 bg-amber-500 text-white text-sm font-semibold rounded-lg hover:bg-amber-600 disabled:opacity-50">
              Submit feedback
            </button>
            <button
              type="button"
              onClick={() => setFeedbackForId(null)}
              className="px-4 py-2 border border-gray-300 text-sm font-medium rounded-lg hover:bg-gray-50">
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        {userAppointments.length > 0 && (
          <div className="px-6 py-4 border-b border-gray-100 bg-gray-50">
            <AppointmentHistoryToolbar
              appointments={userAppointments}
              selection={selection}
              onDeleteIds={deleteAppointments}
            />
          </div>
        )}

        {userAppointments.length > 0 ? (
          <div className="divide-y divide-gray-200">
            {userAppointments.map((appointment) => {
              const service = services.find(
                (s) => s.id === appointment.serviceId
              );
              const barber = barbers.find(
                (v) => v.id === appointment.barberId
              );
              const existingFeedback = feedbackByAppointment.get(appointment.id);
              const showCancel = canClientCancel(appointment.status);
              const canRate =
                appointment.status === 'completed' && !existingFeedback;
              const rowSelected = selection.isSelected(appointment.id);
              return (
                <div
                  key={appointment.id}
                  role={selection.selectMode ? 'button' : undefined}
                  tabIndex={selection.selectMode ? 0 : undefined}
                  onClick={() => {
                    if (selection.selectMode) selection.toggleOne(appointment.id);
                  }}
                  onKeyDown={(e) => {
                    if (selection.selectMode && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      selection.toggleOne(appointment.id);
                    }
                  }}
                  className={`p-6 transition ${
                    rowSelected ? 'bg-amber-50' : 'hover:bg-gray-50'
                  }`}>
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-start space-x-3 min-w-0">
                      <AppointmentSelectCheckbox
                        appointmentId={appointment.id}
                        selection={selection}
                        onToggle={() => selection.toggleOne(appointment.id)}
                      />
                      <div className="bg-amber-50 rounded-lg p-3 text-center min-w-[80px] border border-amber-100 shrink-0">
                        <div className="text-xs text-amber-600 font-semibold uppercase">
                          {new Date(appointment.date).toLocaleDateString('en-US', {
                            month: 'short'
                          })}
                        </div>
                        <div className="text-xl font-bold text-amber-600">
                          {new Date(appointment.date).getDate()}
                        </div>
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <h3 className="text-lg font-semibold text-gray-900">
                            {service?.name}
                          </h3>
                          {getStatusBadge(appointment.status)}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 mt-2 text-sm text-gray-600">
                          <div className="flex items-center">
                            <UserIcon className="h-4 w-4 mr-2 text-gray-400 shrink-0" />
                            {barber?.name}
                          </div>
                          <div className="flex items-center">
                            <ClockIcon className="h-4 w-4 mr-2 text-gray-400 shrink-0" />
                            {appointment.time}
                          </div>
                        </div>
                        {existingFeedback && (
                          <div className="mt-3 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
                            <p className="text-xs font-medium text-amber-800 mb-1">
                              Your rating
                            </p>
                            <StarRating value={existingFeedback.rating} size="sm" />
                            {existingFeedback.comment && (
                              <p className="text-sm text-gray-700 mt-1">
                                {existingFeedback.comment}
                              </p>
                            )}
                          </div>
                        )}
                        {appointment.status === 'confirmed' && (
                          <p className="mt-2 text-sm text-green-700 bg-green-50 border border-green-100 rounded-md px-3 py-2">
                            Your barber confirmed this appointment.
                          </p>
                        )}
                        {appointment.visitNotes && (
                          <div className="mt-3 bg-gray-50 p-3 rounded-md text-sm text-gray-700 border border-gray-200">
                            <strong>Service notes:</strong> {appointment.visitNotes}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="md:ml-4 flex-shrink-0 flex flex-col gap-2">
                      {canRate && !selection.selectMode && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openFeedback(appointment.id);
                          }}
                          className="text-amber-700 hover:text-amber-900 text-sm font-semibold px-3 py-2 rounded-md hover:bg-amber-50 border border-amber-200 transition">
                          Leave feedback
                        </button>
                      )}
                      {showCancel && !selection.selectMode && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (
                              window.confirm(
                                'Are you sure you want to cancel this appointment?'
                              )
                            ) {
                              cancelAppointment(appointment.id);
                            }
                          }}
                          className="text-red-600 hover:text-red-800 text-sm font-medium px-3 py-2 rounded-md hover:bg-red-50 transition">
                          Cancel Appointment
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-12">
            <CalendarIcon className="h-12 w-12 mx-auto text-gray-300 mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              No appointments found
            </h3>
            <p className="text-gray-500">
              You haven&apos;t booked any appointments yet.
            </p>
          </div>
        )}
      </div>
    </motion.div>
  );
}
