import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useApp } from '../../data/store';
import { resolveProviderBarber } from '../../data/supabaseApi';
import { BarberAvailabilityControls } from '../../components/BarberAvailabilityControls';

export function ManageSchedule() {
  const {
    currentUser,
    barbers,
    updateBarber,
    loading, ensureMyBarberProfile
  } = useApp();
  const [linkingProfile, setLinkingProfile] = useState(false);

  const myBarber = useMemo(
    () => resolveProviderBarber(currentUser, barbers),
    [currentUser, barbers]
  );

  useEffect(() => {
    if (loading || !currentUser || myBarber) return;
    setLinkingProfile(true);
    ensureMyBarberProfile().finally(() => setLinkingProfile(false));
  }, [loading, currentUser, myBarber, ensureMyBarberProfile]);

  if (!myBarber) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center">
        <h2 className="text-xl font-bold text-gray-900 mb-2">
          {linkingProfile ? 'Linking barber profile…' : 'Barber profile not linked'}
        </h2>
        <p className="text-gray-600 mb-4">
          {linkingProfile
            ? 'Please wait a moment.'
            : 'Ask the barber shop owner to match your login name to your barber listing.'}
        </p>
        <Link to="/provider/dashboard" className="text-amber-600 hover:underline">
          Back to schedule
        </Link>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="min-w-0 [container-type:inline-size]">
      <BarberAvailabilityControls
        availability={myBarber.availability}
        onSave={availability => updateBarber(myBarber.id, { availability })}
      />
    </motion.div>
  );
}
