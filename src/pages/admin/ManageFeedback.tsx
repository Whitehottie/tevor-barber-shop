import { useFeedback } from '../../components/ActionFeedback';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Ellipsis, Eye, Star, Trash2, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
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
  showBarber = true,
  onView
}: {
  review: AppointmentFeedback;
  canDelete?: boolean;
  showBarber?: boolean;
  onView: (review: AppointmentFeedback) => void;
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

  function view() {
    if (menu.current) menu.current.open = false;
    onView(review);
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
      <details ref={menu} className="review-menu">
        <summary aria-label={`More actions for ${client}`}><Ellipsis aria-hidden="true" /></summary>
        <div className="review-menu-actions">
          <button type="button" className="review-menu-view" aria-haspopup="dialog" onClick={view}>
            <Eye size={16} aria-hidden="true" />View feedback
          </button>
          {canDelete && <button type="button" className="review-menu-delete" onClick={remove}>
            <Trash2 size={16} aria-hidden="true" />Delete review
          </button>}
        </div>
      </details>
    </li>
  );
}

function FeedbackDetailsDialog({
  review,
  showBarber,
  close
}: {
  review: AppointmentFeedback;
  showBarber: boolean;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const client = review.clientName.trim() || 'Client';

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  function dismiss() {
    dialog.current?.close();
    close();
  }

  return (
    <dialog ref={dialog} aria-labelledby="feedback-detail-title"
      onCancel={event => { event.preventDefault(); dismiss(); }}
      onClick={event => { if (event.target === event.currentTarget) dismiss(); }}
      className="m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-xl border border-gray-200 bg-white p-0 text-gray-900 shadow-2xl backdrop:bg-slate-950/50">
      <header className="flex items-start justify-between gap-3 border-b border-gray-200 px-4 py-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">Client feedback</p>
          <h2 id="feedback-detail-title" className="mt-0.5 break-words text-lg font-bold">{client}</h2>
        </div>
        <button type="button" autoFocus aria-label="Close feedback details" onClick={dismiss}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-gray-500 hover:bg-gray-100">
          <X aria-hidden="true" />
        </button>
      </header>
      <div className="space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <ReviewStars rating={review.rating} />
          <strong>{review.rating}/5</strong>
        </div>
        {showBarber && review.barberName && (
          <p className="text-sm text-gray-600">Barber: <strong className="text-gray-900">{review.barberName}</strong></p>
        )}
        <section>
          <h3 className="text-sm font-semibold text-gray-600">Comment</h3>
          <p className="mt-1 whitespace-pre-wrap break-words leading-5">
            {review.comment?.trim() || 'No written comment was provided for this rating.'}
          </p>
        </section>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 border-t border-gray-200 pt-3 text-sm">
          <dt className="text-gray-600">Submitted</dt>
          <dd className="text-right font-medium">{reviewDate.format(new Date(review.createdAt))}</dd>
          <dt className="text-gray-600">Source</dt>
          <dd className="text-right font-medium">{review.appointmentId ? 'Completed booking' : 'Added by admin'}</dd>
        </dl>
      </div>
    </dialog>
  );
}

export function FeedbackView({
  feedback,
  loading,
  error,
  canDelete = true,
  showBarber = true,
  emptyMessage = 'No reviews yet.'
}: {
  feedback: AppointmentFeedback[];
  loading: boolean;
  error: string;
  canDelete?: boolean;
  showBarber?: boolean;
  emptyMessage?: string;
}) {
  const [params, setParams] = useSearchParams();
  const booking = params.get('booking');
  const [sort, setSort] = useState('newest');
  const [selectedReview, setSelectedReview] = useState<AppointmentFeedback | null>(null);

  const reviews = useMemo(() => [...feedback].sort((a, b) => {
    const newest = Date.parse(b.createdAt) - Date.parse(a.createdAt);
    if (sort === 'highest') return b.rating - a.rating || newest;
    if (sort === 'lowest') return a.rating - b.rating || newest;
    return sort === 'oldest' ? -newest : newest;
  }), [feedback, sort]);

  const linkedReview = booking ? reviews.find(item => item.appointmentId === booking) ?? null : null;
  const activeReview = booking ? linkedReview : selectedReview;

  function closeFeedback() {
    setSelectedReview(null);
    if (booking) {
      const nextParams = new URLSearchParams(params);
      nextParams.delete('booking');
      setParams(nextParams, { replace: true });
    }
  }

  return (
    <div className="admin-page admin-feedback">
      {error && <p className="mb-4 rounded-lg bg-red-50 p-3 text-red-700" role="alert">{error}</p>}
      <RatingSummary reviews={reviews} />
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
              <ClientReview key={review.id} review={review} canDelete={canDelete} showBarber={showBarber}
                onView={setSelectedReview} />
            ))}
          </ul>
        ) : (
          <p className="py-10 text-center text-gray-600" role="status">
            {loading ? 'Loading reviews…' : error ? 'Reviews unavailable.' : emptyMessage}
          </p>
        )}
      </section>
      {activeReview && (
        <FeedbackDetailsDialog review={activeReview} showBarber={showBarber}
          close={closeFeedback} />
      )}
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
    />
  );
}
