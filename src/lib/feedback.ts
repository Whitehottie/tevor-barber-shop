import type { AppointmentFeedback } from '../data/types';

export interface FeedbackStats {
  averageRating: number;
  totalRatings: number;
}

export function computeFeedbackStats(
  feedbacks: Pick<AppointmentFeedback, 'rating'>[]
): FeedbackStats {
  if (feedbacks.length === 0) {
    return { averageRating: 0, totalRatings: 0 };
  }
  const sum = feedbacks.reduce((acc, f) => acc + f.rating, 0);
  const average = sum / feedbacks.length;
  return {
    averageRating: Math.round(average * 10) / 10,
    totalRatings: feedbacks.length
  };
}

export function formatAverageRating(value: number): string {
  if (value <= 0) return '—';
  return value.toFixed(1);
}
