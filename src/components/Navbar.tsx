import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BRAND_NAME } from '../lib/bookingConstants';
import { MenuIcon, XIcon } from 'lucide-react';

const landingNavLinks = [
  { id: 'home', label: 'Home' },
  { id: 'features', label: 'Features' },
  { id: 'services', label: 'Services' },
  { id: 'for-the-shop', label: 'Shop' },
  { id: 'how-it-works', label: 'How it works' },
  { id: 'reviews', label: 'Reviews' }
];

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeLandingSection, setActiveLandingSection] = useState('home');

  useEffect(() => {
    const sections = landingNavLinks
      .map((link) => document.getElementById(link.id))
      .filter((section): section is HTMLElement => section !== null);

    const updateActiveSection = () => {
      const activationPoint = window.innerHeight * 0.3;
      const activeSection = sections.find((section) => {
        const bounds = section.getBoundingClientRect();
        return bounds.top <= activationPoint && bounds.bottom > activationPoint;
      });

      if (activeSection) {
        setActiveLandingSection(activeSection.id);
      }
    };

    let animationFrame = 0;
    const scheduleUpdate = () => {
      if (animationFrame) return;
      animationFrame = window.requestAnimationFrame(() => {
        animationFrame = 0;
        updateActiveSection();
      });
    };

    updateActiveSection();
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate);

    return () => {
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
      if (animationFrame) window.cancelAnimationFrame(animationFrame);
    };
  }, []);

  return (
    <nav aria-label="Main navigation" className="sticky top-0 z-50 border-b border-stone-800 bg-stone-950/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex min-w-0 items-center gap-2">
          <img src="/tevor-logo.png" alt="" width={40} height={40}
            className="h-9 w-9 shrink-0 rounded-full object-contain sm:h-10 sm:w-10" />
          <span className="truncate text-sm font-bold text-white sm:text-base">
            {BRAND_NAME}
          </span>
        </Link>

        <div className="hidden items-center gap-4 lg:flex">
          {landingNavLinks.map((link) => (
            <a
              key={link.id}
              href={`/#${link.id}`}
              aria-current={activeLandingSection === link.id ? 'location' : undefined}
              className={`rounded px-1.5 py-2 text-sm transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300 ${
                activeLandingSection === link.id
                  ? 'bg-amber-500/10 font-semibold text-amber-400'
                  : 'text-stone-300 hover:text-amber-400'
              }`}>
              {link.label}
            </a>
          ))}
        </div>

        <div className="hidden shrink-0 items-center gap-3 lg:flex">
          <Link
            to="/signin"
            className="rounded px-2 py-2 text-sm font-medium text-stone-300 transition hover:text-amber-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300">
            Sign In
          </Link>
          <Link
            to="/signup"
            className="inline-flex min-h-10 items-center rounded-lg bg-amber-500 px-3 py-2 text-sm font-semibold text-stone-950 transition hover:bg-amber-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 sm:px-4">
            Sign Up
          </Link>
        </div>
        <div className="flex shrink-0 items-center gap-2 lg:hidden">
          <Link
            to="/signup"
            className="inline-flex min-h-10 items-center rounded-lg bg-amber-500 px-3 py-2 text-sm font-semibold text-stone-950 transition hover:bg-amber-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300">
            Sign Up
          </Link>
          <button
            type="button"
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-stone-200 transition hover:bg-stone-800 hover:text-amber-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300"
            aria-label={mobileOpen ? 'Close landing navigation' : 'Open landing navigation'}
            aria-expanded={mobileOpen}
            aria-controls="landing-mobile-navigation"
            onClick={() => setMobileOpen((open) => !open)}>
            {mobileOpen ? (
              <XIcon aria-hidden="true" className="h-5 w-5" />
            ) : (
              <MenuIcon aria-hidden="true" className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>
      {mobileOpen && (
        <div
          id="landing-mobile-navigation"
          className="bg-stone-950 px-4 pb-3 shadow-xl sm:px-6 lg:hidden">
          <div className="mx-auto grid max-w-7xl gap-1">
            {landingNavLinks.map((link) => (
              <a
                key={link.id}
                href={`/#${link.id}`}
                aria-current={activeLandingSection === link.id ? 'location' : undefined}
                onClick={() => setMobileOpen(false)}
                className={`flex min-h-11 items-center rounded-lg px-3 text-sm font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300 ${
                  activeLandingSection === link.id
                    ? 'bg-stone-900 text-amber-400'
                    : 'text-stone-200 hover:bg-stone-900 hover:text-amber-400'
                }`}>
                {link.label}
              </a>
            ))}
            <Link
              to="/signin"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-stone-200 transition hover:bg-stone-900 hover:text-amber-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300">
              Sign In
            </Link>
          </div>
        </div>
      )}
    </nav>
  );
}
