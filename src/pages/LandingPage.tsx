import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Footer } from '../components/Footer';
import { BRAND_NAME, DEFAULT_LANDING_SERVICE } from '../lib/bookingConstants';
import { StarRating } from '../components/StarRating';
import { computeFeedbackStats } from '../lib/feedback';
import * as api from '../data/supabaseApi';
import type { AppointmentFeedback } from '../data/types';
import {
  ScissorsIcon,
  CalendarIcon,
  BellIcon,
  ClockIcon,
  CheckCircleIcon,
  UsersIcon,
  ShieldIcon,
  SparklesIcon,
  UserIcon,
  StarIcon
} from 'lucide-react';

export function LandingPage() {
  const mainService = DEFAULT_LANDING_SERVICE;
  const [feedbacks, setFeedbacks] = useState<AppointmentFeedback[]>([]);

  useEffect(() => {
    void api.fetchAppointmentFeedback().then(setFeedbacks).catch(() => setFeedbacks([]));
  }, []);

  const stats = useMemo(() => computeFeedbackStats(feedbacks), [feedbacks]);
  const featured = feedbacks.filter((f) => f.comment).slice(0, 3);

  return (
    <div className="min-h-screen bg-stone-950 text-stone-100">
      <section className="relative overflow-hidden border-b border-stone-800">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-amber-900/30 via-stone-950 to-stone-950" />
        <div className="absolute top-20 right-10 w-72 h-72 bg-amber-500/10 rounded-full blur-3xl" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 md:py-32">
          <div className="max-w-3xl">
            <img
              src="/tevor-logo.png"
              alt="Tevor's BarberShop"
              className="h-28 w-28 sm:h-32 sm:w-32 rounded-full object-cover border-2 border-amber-500/40 shadow-lg shadow-amber-900/30 mb-8"
            />
            <p className="text-amber-400/90 text-sm font-semibold tracking-wide mb-2">
              Tevor&apos;s BarberShop
            </p>
            <div className="inline-flex items-center gap-2 bg-amber-500/10 border border-amber-500/30 rounded-full px-4 py-1.5 text-amber-400 text-sm font-medium mb-8">
              <ScissorsIcon className="h-4 w-4" />
              Online booking · 30-minute slots
            </div>
            <h1 className="text-5xl md:text-6xl font-bold tracking-tight text-white mb-6">
              Look sharp.
              <br />
              <span className="text-amber-400">Book in minutes.</span>
            </h1>
            <p className="text-xl text-stone-400 mb-10 leading-relaxed">
              {BRAND_NAME} makes it easy to pick your barber, book a {mainService.name},
              and reserve your chair—any time, from any device.
            </p>
            <div className="flex flex-wrap gap-4">
              <Link
                to="/signup"
                className="bg-amber-500 text-stone-950 px-8 py-4 rounded-lg text-lg font-semibold hover:bg-amber-400 transition">
                Book Your {mainService.name}
              </Link>
              <a
                href="#services"
                className="border border-stone-600 text-stone-200 px-8 py-4 rounded-lg text-lg font-semibold hover:border-amber-500/50 hover:text-amber-400 transition">
                View Service
              </a>
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="py-20 bg-stone-900/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <p className="text-amber-400 font-semibold mb-2 uppercase tracking-wider text-sm">
              Why book online
            </p>
            <h2 className="text-4xl font-bold text-white">
              Built for the chair, not the phone tag
            </h2>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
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
              <div
                key={item.title}
                className="bg-stone-900 border border-stone-800 rounded-2xl p-6 hover:border-amber-500/30 transition">
                <item.icon className="h-8 w-8 text-amber-400 mb-4" />
                <h3 className="text-lg font-bold text-white mb-2">{item.title}</h3>
                <p className="text-stone-400 text-sm">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="services" className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <p className="text-amber-400 font-semibold mb-2 uppercase tracking-wider text-sm">
              Our service
            </p>
            <h2 className="text-4xl font-bold text-white">What we offer</h2>
            <p className="text-stone-400 mt-4 max-w-xl mx-auto">
              Start with our signature {mainService.name}. More services can be added by the shop anytime.
            </p>
          </div>
          <div className="max-w-md mx-auto">
            <div className="bg-stone-900 border-2 border-amber-500/40 rounded-2xl p-8 text-center hover:border-amber-500 transition">
              <ScissorsIcon className="h-12 w-12 text-amber-400 mx-auto mb-4" />
              <h3 className="text-2xl font-bold text-white mb-2 capitalize">
                {mainService.name}
              </h3>
              <p className="text-stone-400 text-sm mb-6">
                {mainService.duration} minutes · professional cut &amp; style
              </p>
              <Link
                to="/signup"
                className="inline-block w-full bg-amber-500 text-stone-950 py-3 rounded-lg font-semibold hover:bg-amber-400 transition">
                Book Now
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="py-20 bg-stone-900/50 border-y border-stone-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-4xl font-bold text-white">For everyone in the shop</h2>
          </div>
          <div className="grid md:grid-cols-3 gap-8">
            <div className="bg-stone-900 border-l-4 border-amber-500 rounded-xl p-8">
              <UsersIcon className="h-8 w-8 text-amber-400 mb-4" />
              <h3 className="text-xl font-bold text-white mb-2">Clients</h3>
              <p className="text-stone-400 text-sm">
                Book appointments, track visits, and manage your schedule online.
              </p>
            </div>
            <div className="bg-stone-900 border-l-4 border-stone-500 rounded-xl p-8">
              <ScissorsIcon className="h-8 w-8 text-stone-300 mb-4" />
              <h3 className="text-xl font-bold text-white mb-2">Barbers</h3>
              <p className="text-stone-400 text-sm">
                View your daily schedule, check in clients, and complete appointments.
              </p>
            </div>
            <div className="bg-stone-900 border-l-4 border-amber-600 rounded-xl p-8">
              <ShieldIcon className="h-8 w-8 text-amber-400 mb-4" />
              <h3 className="text-xl font-bold text-white mb-2">Shop manager</h3>
              <p className="text-stone-400 text-sm">
                Manage staff, services, appointments, and shop reports.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-4xl font-bold text-white">How it works</h2>
          </div>
          <div className="grid md:grid-cols-3 gap-10">
            {[
              { step: '1', title: 'Sign up', text: 'Create your free client account in seconds.' },
              {
                step: '2',
                title: 'Book',
                text: `Pick ${mainService.name}, your barber, date, and 30-minute time slot.`
              },
              {
                step: '3',
                title: 'Show up',
                text: 'Get a reminder and enjoy your appointment.'
              }
            ].map((item) => (
              <div key={item.step} className="text-center">
                <div className="bg-amber-500 text-stone-950 rounded-full w-14 h-14 flex items-center justify-center text-xl font-bold mx-auto mb-4">
                  {item.step}
                </div>
                <h3 className="text-xl font-bold text-white mb-2">{item.title}</h3>
                <p className="text-stone-400">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-12 border-y border-stone-800 bg-stone-900/30">
        <div className="max-w-3xl mx-auto px-4 text-center">
          {stats.totalRatings > 0 ? (
            <>
              <p className="text-amber-400 text-sm font-semibold uppercase tracking-wider mb-2">
                Rated by {stats.totalRatings} client{stats.totalRatings === 1 ? '' : 's'}
              </p>
              <p className="text-4xl font-bold text-white mb-2">
                {stats.averageRating.toFixed(1)}
              </p>
              <div className="flex justify-center mb-4">
                <StarRating value={stats.averageRating} size="lg" />
              </div>
              {featured[0]?.comment ? (
                <>
                  <p className="text-lg text-stone-300 italic">
                    &ldquo;{featured[0].comment}&rdquo;
                  </p>
                  <p className="text-stone-500 text-sm mt-3">
                    — {featured[0].clientName}
                    {featured[0].barberName ? ` · ${featured[0].barberName}` : ''}
                  </p>
                </>
              ) : (
                <p className="text-stone-400 text-sm">
                  Thank you to everyone who rated their visit.
                </p>
              )}
            </>
          ) : (
            <>
              <div className="flex justify-center gap-1 mb-4">
                {[1, 2, 3, 4, 5].map((i) => (
                  <StarIcon key={i} className="h-5 w-5 text-stone-600" />
                ))}
              </div>
              <p className="text-lg text-stone-400">
                Be the first to rate your visit after a completed appointment.
              </p>
            </>
          )}
        </div>
      </section>

      <section className="py-20 bg-gradient-to-r from-amber-600 to-amber-500">
        <div className="max-w-4xl mx-auto px-4 text-center">
          <SparklesIcon className="h-10 w-10 text-stone-950/80 mx-auto mb-4" />
          <h2 className="text-4xl font-bold text-stone-950 mb-4">
            Ready for your next cut?
          </h2>
          <p className="text-stone-900/80 text-lg mb-8">
            Join {BRAND_NAME} and book your chair today.
          </p>
          <Link
            to="/signup"
            className="inline-block bg-stone-950 text-amber-400 px-8 py-4 rounded-lg text-lg font-semibold hover:bg-stone-900 transition">
            Get Started
          </Link>
        </div>
      </section>

      <Footer />
    </div>
  );
}
