import { Link } from 'react-router-dom';
import { BRAND_NAME, BRAND_TAGLINE } from '../lib/bookingConstants';

export function Footer() {
  return (
    <footer className="bg-stone-950 text-stone-300">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-4 sm:gap-6">
          <div className="col-span-2 sm:col-span-1">
            <div className="mb-3 flex items-center gap-2.5">
              <img src="/tevor-logo.png" alt="" width={40} height={40}
                className="h-9 w-9 shrink-0 rounded-full object-contain sm:h-10 sm:w-10" />
              <span className="text-lg font-bold text-white">{BRAND_NAME}</span>
            </div>
            <p className="text-stone-500 text-sm">{BRAND_TAGLINE}</p>
          </div>

          <div>
            <h3 className="mb-3 font-semibold text-white">For clients</h3>
            <ul className="space-y-2 text-sm text-stone-400">
              <li>
                <Link to="/signin" className="transition hover:text-amber-400">
                  Client sign in
                </Link>
              </li>
              <li>
                <Link to="/signup" className="transition hover:text-amber-400">
                  Book appointment
                </Link>
              </li>
              <li>
                <a href="/#services" className="transition hover:text-amber-400">
                  Services
                </a>
              </li>
              <li>
                <a href="/#how-it-works" className="transition hover:text-amber-400">
                  How it works
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="mb-3 font-semibold text-white">For the shop</h3>
            <ul className="space-y-2 text-sm text-stone-400">
              <li>
                <Link to="/signin" className="transition hover:text-amber-400">
                  Barber sign in
                </Link>
              </li>
              <li>
                <a href="/#features" className="transition hover:text-amber-400">
                  Features
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="mb-3 font-semibold text-white">Hours</h3>
            <ul className="space-y-2 text-sm text-stone-400">
              <li>Mon – Sat: 9:00 AM – 5:00 PM</li>
              <li>30-min appointment slots</li>
              <li>Sunday: Closed</li>
            </ul>
          </div>
        </div>

        <div className="mt-8 pt-5 text-center text-xs text-stone-500">
          <p>&copy; {new Date().getFullYear()} {BRAND_NAME}. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
