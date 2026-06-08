import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useApp } from '../../data/store';
import { resolveProviderBarber } from '../../data/supabaseApi';
import { BarberAvailabilityControls } from '../../components/BarberAvailabilityControls';
import { BarberProfilePictureUpload } from '../../components/BarberProfilePictureUpload';
import { ArrowLeftIcon, ScissorsIcon } from 'lucide-react';
import {
  BOOKING_TIME_SLOTS,
  getAvailabilityLabel,
  isBarberListedForBooking
} from '../../lib/bookingConstants';

export function ManageSchedule() {
  const {
    currentUser,
    barbers,
    updateBarber,
    uploadBarberAvatar,
    removeBarberAvatar,
    ensureMyBarberProfile
  } = useApp();
  const [linkingProfile, setLinkingProfile] = useState(false);

  const myBarber = useMemo(
    () => resolveProviderBarber(currentUser, barbers),
    [currentUser, barbers]
  );

  useEffect(() => {
    if (!currentUser || myBarber) return;
    setLinkingProfile(true);
    ensureMyBarberProfile().finally(() => setLinkingProfile(false));
  }, [currentUser, myBarber, ensureMyBarberProfile]);

  if (!myBarber) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center">
        <h2 className="text-xl font-bold text-gray-900 mb-2">
          {linkingProfile ? 'Linking barber profile…' : 'Barber profile not linked'}
        </h2>
        <p className="text-gray-600 mb-4">
          {linkingProfile
            ? 'Please wait a moment.'
            : 'Ask the shop admin to match your login name to your barber listing.'}
        </p>
        <Link to="/provider/dashboard" className="text-amber-600 hover:underline">
          Back to schedule
        </Link>
      </div>
    );
  }

  const listed = isBarberListedForBooking(myBarber.availability);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <Link
        to="/provider/dashboard"
        className="flex items-center text-gray-500 hover:text-amber-600 mb-6 w-fit">
        <ArrowLeftIcon className="h-4 w-4 mr-1" />
        Back to schedule
      </Link>

      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Availability</h1>
        <p className="text-gray-600 mt-2">
          Go <strong>Online</strong> to accept bookings from today through 60 days ahead.
          Add <strong>off-duty dates</strong> for days you are not available.
        </p>
      </div>

      <div className="mb-6">
        <BarberProfilePictureUpload
          barber={myBarber}
          onUpload={(file) => uploadBarberAvatar(myBarber.id, file)}
          onRemove={() => removeBarberAvatar(myBarber.id)}
        />
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm mb-6">
        <div className="flex items-center justify-between mb-6">
          <span className="text-sm text-gray-500">Current status</span>
          <span
            className={`px-3 py-1 rounded-full text-xs font-semibold ${
              listed ? 'bg-green-100 text-green-800' : 'bg-gray-200 text-gray-700'
            }`}>
            {getAvailabilityLabel(myBarber.availability)}
          </span>
        </div>
        <BarberAvailabilityControls
          availability={myBarber.availability}
          onSave={(availability) => updateBarber(myBarber.id, { availability })}
        />
      </div>

      <div className="bg-stone-900 text-stone-100 rounded-xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <ScissorsIcon className="h-5 w-5 text-amber-400" />
          <h3 className="font-semibold">Booking rules</h3>
        </div>
        <ul className="text-stone-400 text-sm space-y-2 list-disc list-inside">
          <li>
            <strong className="text-stone-200">Online</strong> — today and future dates
            (up to 60 days).
          </li>
          <li>
            <strong className="text-stone-200">Off-duty dates</strong> — block specific
            days; clients cannot book those dates.
          </li>
          <li>
            <strong className="text-stone-200">Offline</strong> — hidden from booking.
          </li>
        </ul>
        <p className="text-stone-500 text-xs mt-4">
          Slots: {BOOKING_TIME_SLOTS[0]} – {BOOKING_TIME_SLOTS[BOOKING_TIME_SLOTS.length - 1]}
          (lunch 12:00–1:00 PM)
        </p>
      </div>
    </motion.div>
  );
}
