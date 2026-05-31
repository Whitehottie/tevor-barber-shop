import React, { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useApp } from '../../data/store';
import {
  canBarberCheckIn,
  getAppointmentStatusBadgeClass,
  getAppointmentStatusLabel,
  needsBarberConfirmation
} from '../../lib/appointmentStatus';
import {
  ArrowLeftIcon,
  UserIcon,
  ClockIcon,
  FileTextIcon,
  HistoryIcon,
  ScissorsIcon
} from 'lucide-react';

export function AppointmentDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { appointments, users, services, updateAppointment } = useApp();
  const appointment = appointments.find((a) => a.id === id);
  const [visitNotes, setVisitNotes] = useState(appointment?.visitNotes || '');
  const [isSaving, setIsSaving] = useState(false);

  if (!appointment) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12 text-center">
        <h2 className="text-2xl font-bold text-gray-900">Appointment not found</h2>
        <button
          onClick={() => navigate('/provider/dashboard')}
          className="mt-4 text-blue-600 hover:underline">
          Return to Dashboard
        </button>
      </div>
    );
  }

  const owner = users.find((u) => u.id === appointment.ownerId);
  const service = services.find((s) => s.id === appointment.serviceId);
  const clientHistory = appointments
    .filter(
      (a) =>
        a.ownerId === appointment.ownerId &&
        a.status === 'completed' &&
        a.id !== appointment.id
    )
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const handleSaveNotes = () => {
    setIsSaving(true);
    setTimeout(() => {
      updateAppointment(appointment.id, { visitNotes });
      setIsSaving(false);
    }, 500);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-6">
        <Link
          to="/provider/dashboard"
          className="flex items-center text-gray-500 hover:text-blue-600 transition mb-4 w-fit">
          <ArrowLeftIcon className="h-4 w-4 mr-1" />
          Back to Schedule
        </Link>
        <div className="flex flex-col md:flex-row md:items-center justify-between">
          <h1 className="text-3xl font-bold text-gray-900">Appointment Details</h1>
          <div className="mt-4 md:mt-0 flex space-x-3">
            {needsBarberConfirmation(appointment.status) && (
              <button
                onClick={() =>
                  updateAppointment(appointment.id, { status: 'confirmed' })
                }
                className="bg-green-50 text-green-600 px-4 py-2 rounded-lg font-medium hover:bg-green-100 transition">
                Confirm for client
              </button>
            )}
            {canBarberCheckIn(appointment.status) && (
              <button
                onClick={() =>
                  updateAppointment(appointment.id, { status: 'checked-in' })
                }
                className="bg-blue-50 text-blue-600 px-4 py-2 rounded-lg font-medium hover:bg-blue-100 transition">
                Check In Client
              </button>
            )}
            {appointment.status === 'checked-in' && (
              <button
                onClick={() =>
                  updateAppointment(appointment.id, { status: 'completed' })
                }
                className="bg-green-500 text-white px-4 py-2 rounded-lg font-medium hover:bg-green-600 transition">
                Complete Appointment
              </button>
            )}
            <span
              className={`px-4 py-2 rounded-lg font-medium text-sm flex items-center ${getAppointmentStatusBadgeClass(appointment.status)}`}>
              {getAppointmentStatusLabel(appointment.status)}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="bg-amber-50 px-6 py-4 border-b border-amber-100 flex items-center">
              <UserIcon className="h-5 w-5 text-amber-600 mr-2" />
              <h2 className="text-lg font-semibold text-amber-900">
                Client Information
              </h2>
            </div>
            <div className="p-6">
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-gray-600">Name:</span>
                  <span className="font-semibold text-gray-900">{owner?.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Phone:</span>
                  <span className="font-semibold text-gray-900">{owner?.phone}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Email:</span>
                  <span className="font-semibold text-gray-900">{owner?.email}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="bg-amber-50 px-6 py-4 border-b border-amber-100 flex items-center justify-between">
              <div className="flex items-center">
                <FileTextIcon className="h-5 w-5 text-amber-600 mr-2" />
                <h2 className="text-lg font-semibold text-amber-900">Service Notes</h2>
              </div>
              <button
                onClick={handleSaveNotes}
                disabled={isSaving}
                className="text-sm bg-amber-600 text-white px-3 py-1 rounded hover:bg-amber-700 transition disabled:opacity-50">
                {isSaving ? 'Saving...' : 'Save Notes'}
              </button>
            </div>
            <div className="p-6">
              <textarea
                value={visitNotes}
                onChange={(e) => setVisitNotes(e.target.value)}
                rows={6}
                placeholder="Record cut details, products used, and follow-up recommendations..."
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent"
              />
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">
              Appointment Summary
            </h2>
            <div className="space-y-4">
              <div className="flex items-start">
                <ClockIcon className="h-5 w-5 text-gray-400 mt-0.5 mr-3" />
                <div>
                  <p className="text-sm text-gray-500">Date & Time</p>
                  <p className="font-semibold text-gray-900">
                    {new Date(appointment.date).toLocaleDateString()} at{' '}
                    {appointment.time}
                  </p>
                </div>
              </div>
              <div className="flex items-start">
                <ScissorsIcon className="h-5 w-5 text-gray-400 mt-0.5 mr-3" />
                <div>
                  <p className="text-sm text-gray-500">Service</p>
                  <p className="font-semibold text-gray-900">{service?.name}</p>
                </div>
              </div>
              {appointment.notes && (
                <div className="pt-4 border-t border-gray-100">
                  <p className="text-sm text-gray-500 mb-1">Client Notes</p>
                  <p className="text-sm text-gray-700 italic">
                    &ldquo;{appointment.notes}&rdquo;
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center mb-4">
              <HistoryIcon className="h-5 w-5 text-gray-400 mr-2" />
              <h2 className="text-lg font-semibold text-gray-900">Visit History</h2>
            </div>
            {clientHistory.length > 0 ? (
              <div className="space-y-3">
                {clientHistory.map((history) => (
                  <div
                    key={history.id}
                    className="bg-gray-50 p-3 rounded border border-gray-100">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-semibold text-sm text-gray-900">
                        {services.find((s) => s.id === history.serviceId)?.name}
                      </span>
                      <span className="text-xs text-gray-500">
                        {new Date(history.date).toLocaleDateString()}
                      </span>
                    </div>
                    {history.visitNotes && (
                      <p className="text-xs text-gray-600 line-clamp-2">
                        {history.visitNotes}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-500 text-center py-4">
                No previous visit history.
              </p>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
