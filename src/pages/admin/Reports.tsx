import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { useApp } from '../../data/store';
import { isLegacyVetService } from '../../lib/bookingConstants';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';

const COLORS = ['#f59e0b', '#3b82f6', '#10b981', '#8b5cf6', '#ec4899', '#64748b'];

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function Reports() {
  const { appointments, services } = useApp();

  const shopAppointments = useMemo(
    () =>
      appointments.filter((a) => {
        const service = services.find((s) => s.id === a.serviceId);
        return !service || !isLegacyVetService(service.name);
      }),
    [appointments, services]
  );

  const weeklyData = useMemo(() => {
    const counts: Record<string, number> = {
      Mon: 0,
      Tue: 0,
      Wed: 0,
      Thu: 0,
      Fri: 0,
      Sat: 0,
      Sun: 0
    };
    shopAppointments.forEach((a) => {
      const day = DAY_LABELS[new Date(a.date).getDay()];
      counts[day] = (counts[day] ?? 0) + 1;
    });
    return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((name) => ({
      name,
      appointments: counts[name]
    }));
  }, [shopAppointments]);

  const pieData = useMemo(() => {
    const serviceCounts: Record<string, number> = {};
    shopAppointments.forEach((app) => {
      const serviceName =
        services.find((s) => s.id === app.serviceId)?.name ?? 'Unknown';
      if (isLegacyVetService(serviceName)) return;
      serviceCounts[serviceName] = (serviceCounts[serviceName] || 0) + 1;
    });
    return Object.keys(serviceCounts).map((name) => ({
      name,
      value: serviceCounts[name]
    }));
  }, [shopAppointments, services]);

  const totalBookings = shopAppointments.length;
  const completed = shopAppointments.filter((a) => a.status === 'completed').length;
  const completionRate =
    totalBookings > 0 ? Math.round((completed / totalBookings) * 100) : 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Reports & Analytics</h1>
        <p className="text-gray-600 mt-2">
          Shop performance from real appointment data (barber services only).
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <p className="text-sm text-gray-500">Total bookings</p>
          <p className="text-2xl font-bold text-gray-900">{totalBookings}</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <p className="text-sm text-gray-500">Completed</p>
          <p className="text-2xl font-bold text-gray-900">{completed}</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <p className="text-sm text-gray-500">Completion rate</p>
          <p className="text-2xl font-bold text-gray-900">{completionRate}%</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-6">
            Appointments by day
          </h2>
          {totalBookings === 0 ? (
            <p className="text-center text-gray-500 py-16">No appointment data yet.</p>
          ) : (
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} />
                  <YAxis axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="appointments" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-6">
            Service breakdown
          </h2>
          {pieData.length === 0 ? (
            <p className="text-center text-gray-500 py-16">No service data yet.</p>
          ) : (
            <>
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={80}
                      outerRadius={120}
                      paddingAngle={5}
                      dataKey="value">
                      {pieData.map((_, index) => (
                        <Cell key={index} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap justify-center gap-4 mt-4">
                {pieData.map((entry, index) => (
                  <div key={entry.name} className="flex items-center text-sm text-gray-600">
                    <div
                      className="w-3 h-3 rounded-full mr-2"
                      style={{ backgroundColor: COLORS[index % COLORS.length] }}
                    />
                    {entry.name} ({entry.value})
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </motion.div>
  );
}
