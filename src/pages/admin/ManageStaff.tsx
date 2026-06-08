import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useApp } from '../../data/store';
import {
  getAvailabilityLabel,
  isBarberListedForBooking
} from '../../lib/bookingConstants';
import { BarberAvatar } from '../../components/BarberAvatar';
import {
  ScissorsIcon,
  PlusIcon,
  Trash2Icon,
  PowerIcon,
  CalendarCheckIcon,
  Loader2Icon
} from 'lucide-react';

export function ManageStaff() {
  const { users, barbers, addBarber, updateBarber, deleteBarber, deleteUser } =
    useApp();
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [toggleError, setToggleError] = useState('');

  const setBarberOnline = async (barberId: string, online: boolean) => {
    const barber = barbers.find((b) => b.id === barberId);
    if (!barber) return;
    setTogglingId(barberId);
    setToggleError('');
    try {
      await updateBarber(barberId, {
        availability: {
          ...barber.availability,
          acceptingBookings: online
        }
      });
    } catch (err) {
      setToggleError(
        err instanceof Error ? err.message : 'Could not update barber availability.'
      );
    } finally {
      setTogglingId(null);
    }
  };

  const providers = users.filter((u) => u.role === 'provider');

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Manage Staff</h1>
          <p className="text-gray-600 mt-2">
            Barber accounts and booking visibility. Set a barber{' '}
            <strong>Offline</strong> to hide them from client booking, or{' '}
            <strong>Online</strong> to show them again.
          </p>
        </div>
        <Link
          to="/admin/create-provider"
          className="bg-amber-500 text-white px-4 py-2 rounded-lg font-medium hover:bg-amber-600 transition flex items-center">
          <PlusIcon className="h-5 w-5 mr-1" />
          Add Barber
        </Link>
      </div>

      {toggleError && (
        <div className="mb-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
          {toggleError}
        </div>
      )}

      <div className="space-y-6">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
            <h2 className="text-lg font-semibold text-gray-900">
              Barber Accounts & Profiles
            </h2>
          </div>
          <div className="divide-y divide-gray-200">
            {providers.map((provider) => {
              const correspondingBarber = barbers.find(
                (b) => b.userId === provider.id || b.name === provider.name
              );
              const listed = correspondingBarber
                ? isBarberListedForBooking(correspondingBarber.availability)
                : false;
              const isToggling = correspondingBarber
                ? togglingId === correspondingBarber.id
                : false;

              return (
                <div key={provider.id} className="p-6">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-3 mb-3">
                        {correspondingBarber ? (
                          <BarberAvatar
                            name={correspondingBarber.name}
                            avatarUrl={correspondingBarber.avatarUrl}
                            size="sm"
                          />
                        ) : (
                          <div className="bg-amber-100 p-2 rounded-lg">
                            <ScissorsIcon className="h-5 w-5 text-amber-600" />
                          </div>
                        )}
                        <div>
                          <h3 className="text-lg font-semibold text-gray-900">
                            {provider.name}
                          </h3>
                          <p className="text-sm text-amber-600 font-medium">
                            Barber Account
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 ml-0 md:ml-14">
                        <div>
                          <h4 className="text-sm font-medium text-gray-500 mb-2">
                            Account Information
                          </h4>
                          <div className="space-y-1">
                            <p className="text-sm">
                              <span className="font-medium">Email:</span>{' '}
                              {provider.email}
                            </p>
                            <p className="text-sm">
                              <span className="font-medium">Phone:</span>{' '}
                              {provider.phone}
                            </p>
                          </div>
                        </div>

                        <div>
                          <h4 className="text-sm font-medium text-gray-500 mb-2">
                            Barber Profile
                          </h4>
                          {correspondingBarber ? (
                            <div className="space-y-3">
                              <p className="text-sm">
                                <span className="font-medium">Specialty:</span>{' '}
                                {correspondingBarber.specialty}
                              </p>
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-medium text-gray-700">
                                  Booking status:
                                </span>
                                <span
                                  className={`text-xs font-semibold px-2 py-1 rounded-full ${
                                    listed
                                      ? 'bg-green-100 text-green-800'
                                      : 'bg-gray-200 text-gray-700'
                                  }`}>
                                  {getAvailabilityLabel(
                                    correspondingBarber.availability
                                  )}
                                </span>
                                {isToggling && (
                                  <Loader2Icon className="h-4 w-4 animate-spin text-amber-600" />
                                )}
                              </div>
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  disabled={isToggling || listed}
                                  onClick={() =>
                                    void setBarberOnline(correspondingBarber.id, true)
                                  }
                                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold border transition disabled:opacity-50 ${
                                    listed
                                      ? 'border-amber-500 bg-amber-50 text-amber-900'
                                      : 'border-gray-300 bg-white text-gray-700 hover:border-amber-400 hover:bg-amber-50'
                                  }`}>
                                  <CalendarCheckIcon className="h-4 w-4" />
                                  Online
                                </button>
                                <button
                                  type="button"
                                  disabled={isToggling || !listed}
                                  onClick={() =>
                                    void setBarberOnline(correspondingBarber.id, false)
                                  }
                                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold border transition disabled:opacity-50 ${
                                    !listed
                                      ? 'border-gray-700 bg-gray-100 text-gray-900'
                                      : 'border-gray-300 bg-white text-gray-700 hover:border-gray-500 hover:bg-gray-50'
                                  }`}>
                                  <PowerIcon className="h-4 w-4" />
                                  Offline
                                </button>
                              </div>
                              <p className="text-xs text-gray-500">
                                Clients only see this barber when status is Online.
                                The barber can also change this on their Availability
                                page.
                              </p>
                            </div>
                          ) : (
                            <div className="space-y-1">
                              <p className="text-sm text-red-600">
                                No barber profile found
                              </p>
                              <button
                                type="button"
                                onClick={() =>
                                  addBarber({
                                    name: provider.name,
                                    specialty: 'Classic Cuts',
                                    userId: provider.id,
                                    availability: {
                                      acceptingBookings: true,
                                      offDutyDates: [],
                                      slotIntervalMinutes: 30,
                                      sessionStartTime: '9:00 AM',
                                      sessionEndTime: '4:00 PM'
                                    }
                                  })
                                }
                                className="text-xs bg-green-500 text-white px-2 py-1 rounded hover:bg-green-600 transition">
                                Create Profile
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            window.confirm(
                              'Are you sure you want to delete this barber account? This will also remove their barber profile if it exists.'
                            )
                          ) {
                            deleteUser(provider.id);
                            if (correspondingBarber) {
                              deleteBarber(correspondingBarber.id);
                            }
                          }
                        }}
                        className="text-red-600 hover:text-red-800 p-2"
                        title="Delete Barber Account">
                        <Trash2Icon className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            {providers.length === 0 && (
              <div className="p-6 text-center text-gray-500">
                <ScissorsIcon className="h-12 w-12 mx-auto mb-3 text-gray-300" />
                <p>No barber accounts found. Add your first barber to get started.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
