import { useOutletContext } from 'react-router-dom';
import type { ScheduleContext } from './BarberScheduleLayout';
import { motion } from 'framer-motion';
import { useApp } from '../../data/store';
import { BarberAvailabilityControls } from '../../components/BarberAvailabilityControls';

export function ManageSchedule() {
  const { updateBarber } = useApp();
  const { barber: myBarber } = useOutletContext<ScheduleContext>();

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
