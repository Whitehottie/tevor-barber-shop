import { useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useApp } from '../../data/store';
import { FeedbackView } from '../admin/ManageFeedback';
import type { ScheduleContext } from './BarberScheduleLayout';

export function BarberFeedback() {
  const { barber, shopAppointments } = useOutletContext<ScheduleContext>();
  const { appointmentFeedback, feedbackStatus } = useApp();
  const loading = feedbackStatus === 'loading';
  const error = feedbackStatus === 'error' ? 'Could not load feedback. Retrying automatically.' : '';

  const myFeedback = useMemo(() => {
    const appointmentIds = new Set(shopAppointments.map(item => item.id));
    return appointmentFeedback.filter(review =>
      review.barberId
        ? review.barberId === barber.id
        : Boolean(review.appointmentId && appointmentIds.has(review.appointmentId))
    );
  }, [appointmentFeedback, barber.id, shopAppointments]);

  return (
    <FeedbackView
      feedback={myFeedback}
      loading={loading}
      error={error}
      allPath="/provider/feedback"
      canDelete={false}
      showBarber={false}
      emptyMessage="No reviews from your clients yet."
    />
  );
}
