import React from 'react';
import { motion } from 'framer-motion';
import { useApp } from '../../data/store';
import { ScissorsIcon, PlusIcon, Trash2Icon } from 'lucide-react';
export function ManageStaff() {
  const { users, barbers, addBarber, deleteBarber, deleteUser } =
    useApp();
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
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Manage Staff</h1>
          <p className="text-gray-600 mt-2">
            Barber accounts created via Add Barber. Only linked accounts appear for
            client booking.
          </p>
        </div>
        <a
          href="/admin/create-provider"
          className="bg-amber-500 text-white px-4 py-2 rounded-lg font-medium hover:bg-amber-600 transition flex items-center"
        >
          <PlusIcon className="h-5 w-5 mr-1" />
          Add Barber
        </a>
      </div>

      
      <div className="space-y-6">
        {/* Barber accounts & profiles */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
            <h2 className="text-lg font-semibold text-gray-900">Barber Accounts & Profiles</h2>
          </div>
          <div className="divide-y divide-gray-200">
            {users.filter(u => u.role === 'provider').map((provider) => {
              const correspondingBarber = barbers.find(
                (vet) => vet.userId === provider.id || vet.name === provider.name
              );
              return (
                <div key={provider.id} className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center space-x-3 mb-3">
                        <div className="bg-amber-100 p-2 rounded-lg">
                          <ScissorsIcon className="h-5 w-5 text-amber-600" />
                        </div>
                        <div>
                          <h3 className="text-lg font-semibold text-gray-900">{provider.name}</h3>
                          <p className="text-sm text-amber-600 font-medium">Barber Account</p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 ml-10">
                        <div>
                          <h4 className="text-sm font-medium text-gray-500 mb-2">Account Information</h4>
                          <div className="space-y-1">
                            <p className="text-sm"><span className="font-medium">Email:</span> {provider.email}</p>
                            <p className="text-sm"><span className="font-medium">Phone:</span> {provider.phone}</p>
                            <p className="text-sm"><span className="font-medium">Status:</span> <span className="text-green-600">Active</span></p>
                          </div>
                        </div>

                        <div>
                          <h4 className="text-sm font-medium text-gray-500 mb-2">Barber Profile</h4>
                          {correspondingBarber ? (
                            <div className="space-y-1">
                              <p className="text-sm"><span className="font-medium">Specialty:</span> {correspondingBarber.specialty}</p>
                              <p className="text-sm"><span className="font-medium">Profile Status:</span> <span className="text-green-600">Created</span></p>
                            </div>
                          ) : (
                            <div className="space-y-1">
                              <p className="text-sm text-red-600">No barber profile found</p>
                              <button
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
                                className="text-xs bg-green-500 text-white px-2 py-1 rounded hover:bg-green-600 transition"
                              >
                                Create Profile
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex space-x-2 ml-4">
                      <button
                        onClick={() => {
                          if (window.confirm('Are you sure you want to delete this barber account? This will also remove their barber profile if it exists.')) {
                            deleteUser(provider.id);
                            if (correspondingBarber) {
                              deleteBarber(correspondingBarber.id);
                            }
                          }
                        }}
                        className="text-red-600 hover:text-red-800 p-2"
                        title="Delete Barber Account"
                      >
                        <Trash2Icon className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            {users.filter(u => u.role === 'provider').length === 0 && (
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