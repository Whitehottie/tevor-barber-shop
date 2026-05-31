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
  getAppointmentStatusLabel
} from '../../lib/appointmentStatus';
import type { AppointmentStatus } from '../../data/types';
import { SearchIcon, FilterIcon } from 'lucide-react';

export function ManageAppointments() {
  const { appointments, users, services, barbers, cancelAppointment, deleteAppointments } =
    useApp();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const filteredAppointments = appointments
    .filter((appointment) => {
      const owner = users.find((u) => u.id === appointment.ownerId);
      const service = services.find((s) => s.id === appointment.serviceId);
      const matchesSearch =
        owner?.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        service?.name.toLowerCase().includes(searchTerm.toLowerCase());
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

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Manage Appointments</h1>
        <p className="text-gray-600 mt-2">
          View and manage all shop appointments. Select records to remove them from history
          (especially cancelled).
        </p>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="p-4 border-b border-gray-200 bg-gray-50 flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <SearchIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search by client or service..."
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
                <th className="px-6 py-4 font-medium">Service & Barber</th>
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
                      <div className="text-sm text-gray-500">{barber?.name}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {statusBadge(appointment.status)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      {(appointment.status === 'pending' ||
                        appointment.status === 'upcoming' ||
                        appointment.status === 'confirmed') && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (window.confirm('Cancel this appointment?')) {
                              cancelAppointment(appointment.id);
                            }
                          }}
                          className="text-red-600 hover:text-red-900">
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {filteredAppointments.length === 0 && (
                <tr>
                  <td
                    colSpan={selection.selectMode ? 6 : 5}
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
