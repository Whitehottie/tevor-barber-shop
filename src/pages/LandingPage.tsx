import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Footer } from '../components/Footer';
import { BRAND_NAME, DEFAULT_LANDING_SERVICE } from '../lib/bookingConstants';
import { StarRating } from '../components/StarRating';
import { useApp } from '../data/store';
import type { AppointmentFeedback } from '../data/types';
import {
  BellIcon,
  CalendarIcon,
  ClockIcon,
  ScissorsIcon,
  ShieldIcon,
  StarIcon,
  XIcon,
  UserIcon,
  UsersIcon
} from 'lucide-react';

const LOCAL_RATING_PREVIEW: AppointmentFeedback = {
  id: 'local-rating-preview',
  clientName: 'Roilan Jay Ocon',
  barberName: 'Tevor D. Shop',
  rating: 5,
  comment: 'Very nice!',
  createdAt: ''
};

function SectionHeading({
  eyebrow,
  title,
  className = 'mb-8'
}: {
  eyebrow: string;
  title: string;
  className?: string;
}) {
  return (
    <div className={`text-center ${className}`}>
      <p className="text-sm font-semibold uppercase tracking-wider text-amber-400">
        {eyebrow}
      </p>
      <h2 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
        {title}
      </h2>
    </div>
  );
}

export function LandingPage() {
  const mainService = DEFAULT_LANDING_SERVICE;
  const { isConfigured, appointmentFeedback } = useApp();
  const feedbacks = [...appointmentFeedback].sort((a,b) => b.createdAt.localeCompare(a.createdAt));
  const [selectedId, setSelectedFeedback] = useState<string | null>(null);
  const selectedFeedback = feedbacks.find(row => row.id === selectedId)
    ?? (!isConfigured && selectedId === LOCAL_RATING_PREVIEW.id ? LOCAL_RATING_PREVIEW : null);
  const feedbackDialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = feedbackDialogRef.current;
    if (!dialog) return;

    if (selectedFeedback && !dialog.open) {
      dialog.showModal();
    } else if (!selectedFeedback && dialog.open) {
      dialog.close();
    }
  }, [selectedFeedback]);

  const showLocalRatingPreview =
    import.meta.env.DEV && !isConfigured && feedbacks.length === 0;
  const displayedFeedbacks = showLocalRatingPreview
    ? [LOCAL_RATING_PREVIEW]
    : feedbacks;

  return (
    <main className="min-h-screen bg-stone-950 text-stone-100">
      <section id="home" className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(ellipse_at_68%_45%,rgba(180,83,9,0.18),transparent_48%)]"
        />
        <div className="relative mx-auto grid max-w-7xl items-center gap-8 px-4 py-12 sm:px-6 sm:py-14 md:grid-cols-2 md:gap-10 lg:min-h-[calc(100svh-4.125rem)] lg:px-8 lg:py-6">
          <div className="max-w-xl">
            <div className="mb-4 flex items-center gap-4">
              <img
                src="/tevor-logo.png"
                alt=""
                className="h-14 w-14 shrink-0 rounded-full object-cover sm:h-16 sm:w-16"
              />
              <div>
                <p className="text-sm font-semibold uppercase tracking-wider text-amber-400">
                  {BRAND_NAME}
                </p>
                <p className="mt-1 text-sm text-stone-400">Sharp cuts. Easy booking.</p>
              </div>
            </div>
            <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-amber-500/10 px-3 py-1.5 text-sm font-medium text-amber-300">
              <ScissorsIcon aria-hidden="true" className="h-4 w-4" />
              Online booking · 30-minute slots
            </div>
            <h1 className="text-4xl font-bold leading-tight tracking-tight text-white sm:text-5xl">
              Look sharp.
              <span className="block text-amber-400">Book in minutes.</span>
            </h1>
            <p className="mt-4 max-w-lg leading-7 text-stone-300">
              {BRAND_NAME} makes it easy to pick your barber, book a {mainService.name},
              and reserve your chair—any time, from any device.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link
                to="/signup"
                className="inline-flex min-h-12 items-center justify-center rounded-lg bg-amber-500 px-5 py-3 font-semibold text-stone-950 transition hover:bg-amber-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300">
                Book Your {mainService.name}
              </Link>
              <a
                href="#services"
                className="inline-flex min-h-12 items-center justify-center rounded-lg border border-stone-600 px-5 py-3 font-semibold text-stone-100 transition hover:border-amber-500/60 hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300">
                View Service
              </a>
            </div>
          </div>

          <div className="relative mx-auto hidden w-full max-w-xl md:block md:max-w-none">
            <div className="relative overflow-hidden rounded-xl bg-stone-900 shadow-xl shadow-black/30">
              <img
                src="https://images.unsplash.com/photo-1621605815971-fbc98d665033?auto=format&fit=crop&w=1400&q=85"
                alt="Barber tools arranged for a haircut"
                className="aspect-[4/3] w-full object-cover lg:aspect-[16/10]"
              />
              <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-stone-950/85 px-3 py-1.5 text-sm text-amber-300 backdrop-blur-sm">
                <ClockIcon aria-hidden="true" className="h-4 w-4" />
                30 min
              </span>
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="bg-stone-900/50">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
          <SectionHeading
            eyebrow="Why book online"
            title="Built for the chair, not the phone tag"
          />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: CalendarIcon,
                title: 'Live availability',
                text: 'See open 30-minute slots instantly—no double bookings.'
              },
              {
                icon: BellIcon,
                title: 'Reminders',
                text: 'Stay on schedule with appointment notifications.'
              },
              {
                icon: UserIcon,
                title: 'Pick your barber',
                text: 'Choose the stylist who knows your cut.'
              },
              {
                icon: ClockIcon,
                title: 'Book 24/7',
                text: 'Reserve your spot anytime—no waiting on hold.'
              }
            ].map((item) => (
              <article
                key={item.title}
                className="h-full min-h-40 rounded-xl bg-stone-900 p-5 transition hover:bg-stone-800">
                <item.icon aria-hidden="true" className="mb-3 h-6 w-6 text-amber-400" />
                <h3 className="font-semibold text-white">{item.title}</h3>
                <p className="mt-2 text-sm leading-6 text-stone-400">{item.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="services" className="scroll-mt-20">
        <div className="mx-auto max-w-7xl px-4 py-10 text-center sm:px-6 sm:py-12 lg:px-8">
          <SectionHeading eyebrow="Our service" title="What we offer" className="mb-3" />
          <p className="mx-auto max-w-xl leading-6 text-stone-400">
            Start with our signature {mainService.name}. More services can be added by the shop anytime.
          </p>
          <div className="mx-auto mt-8 max-w-md rounded-xl bg-stone-900 p-6 text-center shadow-lg shadow-black/20">
            <ScissorsIcon aria-hidden="true" className="mx-auto mb-3 h-9 w-9 text-amber-400" />
            <h3 className="text-xl font-bold capitalize text-white">{mainService.name}</h3>
            <p className="mt-2 text-sm text-stone-400">
              {mainService.duration} minutes · professional cut &amp; style
            </p>
            <Link
              to="/signup"
              className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-amber-500 px-5 py-2.5 font-semibold text-stone-950 transition hover:bg-amber-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300">
              Book Now
            </Link>
          </div>
        </div>
      </section>

      <section id="for-the-shop" className="bg-stone-900/50">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
          <SectionHeading eyebrow="For the shop" title="For everyone in the shop" />
          <div className="grid gap-4 md:grid-cols-3">
            {[
              {
                icon: UsersIcon,
                title: 'Clients',
                text: 'Book appointments, track visits, and manage your schedule online.'
              },
              {
                icon: ScissorsIcon,
                title: 'Barbers',
                text: 'View your daily schedule, check in clients, and complete appointments.'
              },
              {
                icon: ShieldIcon,
                title: 'Shop manager',
                text: 'Manage staff, services, appointments, and shop reports.'
              }
            ].map((item) => (
              <article
                key={item.title}
                className="h-full min-h-40 rounded-xl bg-stone-900 p-5">
                <item.icon aria-hidden="true" className="mb-3 h-6 w-6 text-amber-400" />
                <h3 className="font-semibold text-white">{item.title}</h3>
                <p className="mt-2 text-sm leading-6 text-stone-400">{item.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-20">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
          <SectionHeading eyebrow="The process" title="How it works" />
          <ol className="grid gap-8 text-center md:grid-cols-3 md:gap-6">
            {[
              { title: 'Sign up', text: 'Create your free client account in seconds.' },
              {
                title: 'Book',
                text: `Pick ${mainService.name}, your barber, date, and 30-minute time slot.`
              },
              {
                title: 'Show up',
                text: 'Get a reminder and enjoy your appointment.'
              }
            ].map((item, index) => (
              <li key={item.title} className="px-2">
                <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-amber-500 font-semibold text-stone-950">
                  {index + 1}
                </span>
                <h3 className="mt-3 font-semibold text-white">{item.title}</h3>
                <p className="mx-auto mt-1 max-w-xs text-sm leading-6 text-stone-400">
                  {item.text}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="reviews" aria-label="Client feedback" className="bg-stone-900/30">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
          <SectionHeading
            eyebrow="Client feedback"
            title="What clients say"
            className="mb-6"
          />

          {displayedFeedbacks.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {displayedFeedbacks.map((feedback) => {
                const comment = feedback.comment?.trim();
                return (
                  <button
                    type="button"
                    key={feedback.id}
                    aria-haspopup="dialog"
                    aria-label={`View feedback from ${feedback.clientName}`}
                    onClick={() => setSelectedFeedback(feedback.id)}
                    className="flex h-full flex-col rounded-xl bg-stone-900 p-5 text-left transition hover:bg-stone-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400">
                    <span className="flex w-full flex-wrap items-start justify-between gap-3">
                      <span className="min-w-0">
                        <span className="block break-words font-semibold text-white">
                          {feedback.clientName}
                        </span>
                        {feedback.barberName && (
                          <span className="mt-1 block text-sm text-stone-400">
                            Barber: {feedback.barberName}
                          </span>
                        )}
                      </span>
                      <span className="flex shrink-0 items-center gap-2">
                        <span className="flex gap-0.5" aria-hidden="true">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <StarIcon
                              key={star}
                              className={`h-4 w-4 ${
                                star <= Math.round(feedback.rating)
                                  ? 'fill-amber-400 text-amber-400'
                                  : 'text-stone-600'
                              }`}
                            />
                          ))}
                        </span>
                        <span className="text-sm font-medium text-stone-300">
                          {feedback.rating}/5
                        </span>
                      </span>
                    </span>
                    <span className="mt-4 min-h-12 w-full flex-1 text-sm leading-6 text-stone-300">
                      {comment ? `“${comment}”` : 'No written comment provided.'}
                    </span>
                    <span className="mt-4 text-sm font-semibold text-amber-400">
                      View full feedback
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="mx-auto max-w-2xl rounded-xl border border-dashed border-stone-700 bg-stone-900/60 px-6 py-8 text-center">
              <div className="flex justify-center gap-1" aria-hidden="true">
                {[1, 2, 3, 4, 5].map((star) => (
                  <StarIcon key={star} className="h-5 w-5 text-stone-600" />
                ))}
              </div>
              <p className="mt-4 font-semibold text-white">No client feedback yet</p>
              <p className="mt-2 text-sm text-stone-400">
                Be the first to rate your visit after a completed appointment.
              </p>
            </div>
          )}
        </div>
        <dialog
          ref={feedbackDialogRef}
          aria-labelledby="feedback-dialog-title"
          onCancel={(event) => {
            event.preventDefault();
            setSelectedFeedback(null);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault();
              setSelectedFeedback(null);
            }
          }}
          onClose={() => setSelectedFeedback(null)}
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedFeedback(null);
            }
          }}
          className="m-auto max-h-[85vh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border border-stone-700 bg-stone-900 p-0 text-stone-100 shadow-2xl backdrop:bg-stone-950/80">
          {selectedFeedback && (
            <div className="p-6 sm:p-8">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold uppercase tracking-wider text-amber-400">
                    Client feedback
                  </p>
                  <h2
                    id="feedback-dialog-title"
                    className="mt-2 break-words text-2xl font-bold text-white">
                    {selectedFeedback.clientName}
                  </h2>
                </div>
                <button
                  type="button"
                  autoFocus
                  onClick={() => setSelectedFeedback(null)}
                  aria-label="Close feedback details"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-stone-300 transition hover:bg-stone-800 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400">
                  <XIcon aria-hidden="true" className="h-5 w-5" />
                </button>
              </div>
              <div className="mt-5 flex items-center gap-3">
                <StarRating value={selectedFeedback.rating} size="md" />
                <span className="font-semibold text-stone-200">
                  {selectedFeedback.rating}/5
                </span>
              </div>
              {selectedFeedback.barberName && (
                <p className="mt-4 text-sm text-stone-400">
                  Barber: {selectedFeedback.barberName}
                </p>
              )}
              <p className="mt-5 whitespace-pre-wrap break-words text-base leading-7 text-stone-200">
                {selectedFeedback.comment?.trim()
                  ? `“${selectedFeedback.comment.trim()}”`
                  : 'No written comment was provided for this rating.'}
              </p>
            </div>
          )}
        </dialog>
      </section>

      <Footer />
    </main>
  );
}
