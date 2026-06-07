import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { useApp } from '../../data/store';
import {
  AppointmentHistoryToolbar,
  AppointmentSelectCheckbox,
  useAppointmentSelection
} from '../../components/AppointmentHistoryToolbar';
import {
  getAppointmentStatusBadgeClass,
  getAppointmentStatusLabel,
  needsBarberConfirmation,
  canBarberCheckIn
} from '../../lib/appointmentStatus';
import type { AppointmentStatus } from '../../data/types';
import { SearchIcon, FilterIcon } from 'lucide-react';

export function ManageAppointments() {
  const {
    appointments,
    users,
    services,
    barbers,
    updateAppointment,
    cancelAppointment,
    deleteAppointment,
    deleteAppointments
  } = useApp();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('');
  const [rescheduleBarberId, setRescheduleBarberId] = useState('');
  const [actionError, setActionError] = useState('');

  const filteredAppointments = appointments
    .filter((appointment) => {
      const owner = users.find((u) => u.id === appointment.ownerId);
      const service = services.find((s) => s.id === appointment.serviceId);
      const barber = barbers.find((b) => b.id === appointment.barberId);
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        owner?.name.toLowerCase().includes(q) ||
        service?.name.toLowerCase().includes(q) ||
        barber?.name.toLowerCase().includes(q);
      const matchesStatus =
        statusFilter === 'all' || appointment.status === statusFilter;
      return matchesSearch && matchesStatus;
    })
    .sort(
      (a, b) =>
        new Date(`${b.date}T${b.time}`).getTime() -
        new Date(`${a.date}T${a.time}`).getTime()
    );

  const visibleIds = useMemo(
    () => filteredAppointments.map((a) => a.id),
    [filteredAppointments]
  );
  const selection = useAppointmentSelection(visibleIds);

  const statusBadge = (status: AppointmentStatus) => (
    <span
      className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${getAppointmentStatusBadgeClass(status)}`}>
      {getAppointmentStatusLabel(status)}
    </span>
  );

  const openReschedule = (appointmentId: string) => {
    const a = appointments.find((x) => x.id === appointmentId);
    if (!a) return;
    setRescheduleId(appointmentId);
    setRescheduleDate(a.date);
    setRescheduleTime(a.time);
    setRescheduleBarberId(a.barberId);
    setActionError('');
  };

  const submitReschedule = async () => {
    if (!rescheduleId || !rescheduleDate || !rescheduleTime || !rescheduleBarberId) {
      setActionError('Date, time, and barber are required.');
      return;
    }
    try {
      await updateAppointment(rescheduleId, {
        date: rescheduleDate,
        time: rescheduleTime,
        barberId: rescheduleBarberId,
        status: 'pending'
      });
      setRescheduleId(null);
      setActionError('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not reschedule.');
    }
  };

  const handleConfirm = async (id: string) => {
    try {
      await updateAppointment(id, { status: 'confirmed' });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not confirm.');
    }
  };

  const handleCheckIn = async (id: string) => {
    try {
      await updateAppointment(id, { status: 'checked-in' });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not check in.');
    }
  };

  const handleComplete = async (id: string) => {
    try {
      await updateAppointment(id, { status: 'completed' });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not mark completed.');
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Permanently delete this appointment record?')) return;
    try {
      await deleteAppointment(id);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not delete.');
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Manage Appointments</h1>
        <p className="text-gray-600 mt-2">
          Confirm, reschedule, check in, complete, cancel, or delete any client booking.
        </p>
      </div>

      {actionError && (
        <div className="mb-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
          {actionError}
        </div>
      )}

      {rescheduleId && (
        <div className="mb-6 bg-white border border-amber-300 rounded-xl p-5 shadow-sm">
          <h3 className="font-semibold text-gray-900 mb-4">Reschedule appointment</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
            <label className="text-sm">
              <span className="font-medium text-gray-700">Date</span>
              <input
                type="date"
                value={rescheduleDate}
                onChange={(e) => setRescheduleDate(e.target.value)}
                className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg"
              />
            </label>
            <label className="text-sm">
              <span className="font-medium text-gray-700">Time</span>
              <input
                type="text"
                value={rescheduleTime}
                onChange={(e) => setRescheduleTime(e.target.value)}
                placeholder="e.g. 9:00 AM"
                className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg"
              />
            </label>
            <label className="text-sm">
              <span className="font-medium text-gray-700">Barber</span>
              <select
                value={rescheduleBarberId}
                onChange={(e) => setRescheduleBarberId(e.target.value)}
                className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg">
                {barbers.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void submitReschedule()}
              className="px-4 py-2 bg-amber-500 text-white text-sm font-semibold rounded-lg hover:bg-amber-600">
              Save reschedule
            </button>
            <button
              type="button"
              onClick={() => setRescheduleId(null)}
              className="px-4 py-2 border border-gray-300 text-sm font-medium rounded-lg hover:bg-gray-50">
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="p-4 border-b border-gray-200 bg-gray-50 flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <SearchIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search client, service, or barber..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent"
            />
          </div>
          <div className="flex items-center space-x-2">
            <FilterIcon className="h-5 w-5 text-gray-400" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-amber-500 focus:border-transparent">
              <option value="all">All Statuses</option>
              <option value="pending">Awaiting confirmation</option>
              <option value="confirmed">Confirmed</option>
              <option value="upcoming">Upcoming (legacy)</option>
              <option value="checked-in">Checked In</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        </div>

        <div className="px-4 py-3 border-b border-gray-100 bg-white">
          <AppointmentHistoryToolbar
            appointments={filteredAppointments}
            selection={selection}
            onDeleteIds={deleteAppointments}
            emptyMessage="No appointments match your filters."
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 text-gray-500 text-sm uppercase tracking-wider border-b border-gray-200">
                {selection.selectMode && (
                  <th className="px-4 py-4 font-medium w-12" aria-label="Select" />
                )}
                <th className="px-6 py-4 font-medium">Date & Time</th>
                <th className="px-6 py-4 font-medium">Client</th>
                <th className="px-6 py-4 font-medium">Service</th>
                <th className="px-6 py-4 font-medium">Barber</th>
                <th className="px-6 py-4 font-medium">Status</th>
                <th className="px-6 py-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {filteredAppointments.map((appointment) => {
                const owner = users.find((u) => u.id === appointment.ownerId);
                const service = services.find(
                  (s) => s.id === appointment.serviceId
                );
                const barber = barbers.find(
                  (v) => v.id === appointment.barberId
                );
                const rowSelected = selection.isSelected(appointment.id);
                const canConfirm = needsBarberConfirmation(appointment.status);
                const canCheckIn = canBarberCheckIn(appointment.status);
                const canComplete = appointment.status === 'checked-in';
                const canReschedule =
                  appointment.status !== 'completed' &&
                  appointment.status !== 'cancelled';
                return (
                  <tr
                    key={appointment.id}
                    className={`hover:bg-gray-50 ${rowSelected ? 'bg-amber-50/60' : ''}`}
                    onClick={() => {
                      if (selection.selectMode) selection.toggleOne(appointment.id);
                    }}>
                    {selection.selectMode && (
                      <td className="px-4 py-4">
                        <AppointmentSelectCheckbox
                          appointmentId={appointment.id}
                          selection={selection}
                          onToggle={() => selection.toggleOne(appointment.id)}
                        />
                      </td>
                    )}
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">
                        {new Date(appointment.date).toLocaleDateString()}
                      </div>
                      <div className="text-sm text-gray-500">{appointment.time}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm font-medium text-gray-900">
                        {owner?.name}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm text-gray-900">{service?.name}</div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-flex text-sm font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2 py-1">
                        {barber?.name ?? 'Unknown barber'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {statusBadge(appointment.status)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right">
                      <div className="flex flex-wrap justify-end gap-2 text-sm font-medium">
                        {canConfirm && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleConfirm(appointment.id);
                            }}
                            className="text-green-700 hover:text-green-900">
                            Confirm
                          </button>
                        )}
                        {canCheckIn && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleCheckIn(appointment.id);
                            }}
                            className="text-blue-700 hover:text-blue-900">
                            Check in
                          </button>
                        )}
                        {canComplete && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleComplete(appointment.id);
                            }}
                            className="text-emerald-700 hover:text-emerald-900">
                            Complete
                          </button>
                        )}
                        {canReschedule && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openReschedule(appointment.id);
                            }}
                            className="text-amber-700 hover:text-amber-900">
                            Reschedule
                          </button>
                        )}
                        {canReschedule && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (window.confirm('Cancel this appointment?')) {
                                cancelAppointment(appointment.id);
                              }
                            }}
                            className="text-orange-600 hover:text-orange-800">
                            Cancel
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleDelete(appointment.id);
                          }}
                          className="text-red-600 hover:text-red-900">
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredAppointments.length === 0 && (
                <tr>
                  <td
                    colSpan={selection.selectMode ? 7 : 6}
                    className="px-6 py-12 text-center text-gray-500">
                    No appointments found matching your criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </motion.div>
  );
}
