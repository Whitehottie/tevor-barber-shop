import { useFeedback } from '../../components/ActionFeedback';
import { useMemo, useRef, useState } from 'react';
import { Ellipsis, Star, Trash2 } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useApp } from '../../data/store';
import type { AppointmentFeedback } from '../../data/types';
import { computeFeedbackStats, formatAverageRating } from '../../lib/feedback';
import { initials } from './dashboardUtils';
import './feedback.css';

const reviewDate = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: 'numeric', year: 'numeric'
});

function ReviewStars({ rating }: { rating: number }) {
  return (
    <span className="review-stars" role="img" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map(star => (
        <span key={star}>
          <Star aria-hidden="true" />
          {rating > star - 1 && (
            <Star aria-hidden="true" style={{ clipPath: `inset(0 ${Math.max(0, star - rating) * 100}% 0 0)` }} />
          )}
        </span>
      ))}
    </span>
  );
}

function RatingSummary({ reviews }: { reviews: AppointmentFeedback[] }) {
  const { averageRating, totalRatings } = computeFeedbackStats(reviews);
  const counts = [0, 0, 0, 0, 0];
  for (const review of reviews) counts[review.rating - 1]++;

  return (
    <section className="admin-panel feedback-summary" aria-label="Rating summary">
      <div className="feedback-average">
        <p>Average rating</p>
        <div>
          <strong>{formatAverageRating(averageRating)}</strong>
          <ReviewStars rating={averageRating} />
        </div>
        <p>{totalRatings} client {totalRatings === 1 ? 'review' : 'reviews'}</p>
      </div>
      <ul aria-label="Reviews by star rating">
        {[5, 4, 3, 2, 1].map(stars => {
          const count = counts[stars - 1];
          const percentage = totalRatings ? count / totalRatings * 100 : 0;
          return (
            <li key={stars}>
              <strong>{stars}<Star aria-hidden="true" /><span className="sr-only">{stars === 1 ? ' star' : ' stars'}</span></strong>
              <span className="feedback-bar" aria-hidden="true"><span style={{ width: `${percentage}%` }} /></span>
              <span>{count}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function ClientReview({
  review,
  canDelete = true,
  showBarber = true
}: {
  review: AppointmentFeedback;
  canDelete?: boolean;
  showBarber?: boolean;
}) {
  const { deleteAppointmentFeedback } = useApp();
  const menu = useRef<HTMLDetailsElement>(null);
  const { confirmAction } = useFeedback();
  const client = review.clientName.trim() || 'Client';
  const fromClient = review.appointmentId || review.ownerId;

  function remove() {
    if (menu.current) menu.current.open = false;
    confirmAction({
      title: 'Delete review?',
      message: `This will permanently delete the review from ${client}.`,
      label: 'Delete review',
      action: () => deleteAppointmentFeedback(review.id),
      success: 'Review deleted.'
    });
  }

  return (
    <li className={canDelete ? 'client-review' : 'client-review client-review-readonly'}>
      <span className="admin-avatar" aria-hidden="true">{initials(client)}</span>
      <div className="review-body">
        <div className="review-author">
          <h3>{client}</h3>
          <ReviewStars rating={review.rating} />
        </div>
        {review.comment && <p className="whitespace-pre-wrap">{review.comment}</p>}
        <p className="review-meta">
          {showBarber && review.barberName && <>Barber: {review.barberName} · </>}
          {fromClient ? 'From completed booking' : 'Added by admin'}
        </p>
      </div>
      <time dateTime={review.createdAt}>{reviewDate.format(new Date(review.createdAt))}</time>
      {canDelete && (
        <details ref={menu} className="review-menu">
          <summary aria-label={`More actions for ${client}`}><Ellipsis aria-hidden="true" /></summary>
          <button type="button" onClick={remove}>
            <Trash2 size={16} aria-hidden="true" />Delete review
          </button>
        </details>
      )}
    </li>
  );
}

export function FeedbackView({
  feedback,
  loading,
  error,
  allPath,
  canDelete = true,
  showBarber = true,
  emptyMessage = 'No reviews yet.'
}: {
  feedback: AppointmentFeedback[];
  loading: boolean;
  error: string;
  allPath: string;
  canDelete?: boolean;
  showBarber?: boolean;
  emptyMessage?: string;
}) {
  const [params] = useSearchParams();
  const booking = params.get('booking');
  const [sort, setSort] = useState('newest');

  const reviews = useMemo(() => feedback.filter(review => !booking || review.appointmentId === booking).sort((a, b) => {
    const newest = Date.parse(b.createdAt) - Date.parse(a.createdAt);
    if (sort === 'highest') return b.rating - a.rating || newest;
    if (sort === 'lowest') return a.rating - b.rating || newest;
    return sort === 'oldest' ? -newest : newest;
  }), [feedback, sort, booking]);

  return (
    <div className="admin-page admin-feedback">
      {error && <p className="mb-4 rounded-lg bg-red-50 p-3 text-red-700" role="alert">{error}</p>}
      {booking ? <Link to={allPath} className="font-semibold text-amber-800 hover:underline">← Show all feedback</Link>
        : <RatingSummary reviews={reviews} />}

      <section className="admin-panel feedback-reviews" aria-labelledby="reviews-title">
        <div className="feedback-toolbar">
          <h2 id="reviews-title">Client reviews</h2>
          <label>
            <select aria-label="Sort client reviews" value={sort} onChange={event => setSort(event.target.value)}>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="highest">Highest rating</option>
              <option value="lowest">Lowest rating</option>
            </select>
          </label>
        </div>
        {reviews.length > 0 ? (
          <ul>
            {reviews.map(review => (
              <ClientReview key={review.id} review={review} canDelete={canDelete} showBarber={showBarber} />
            ))}
          </ul>
        ) : (
          <p className="py-10 text-center text-gray-600" role="status">
            {loading ? 'Loading reviews…' : error ? 'Reviews unavailable.' : emptyMessage}
          </p>
        )}
      </section>
    </div>
  );
}

export function ManageFeedback() {
  const { appointmentFeedback, feedbackStatus } = useApp();
  const loading = feedbackStatus === 'loading';
  const error = feedbackStatus === 'error' ? 'Could not load feedback. Retrying automatically.' : '';

  return (
    <FeedbackView
      feedback={appointmentFeedback}
      loading={loading}
      error={error}
      allPath="/admin/feedback"
    />
  );
}
