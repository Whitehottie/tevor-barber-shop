import React from 'react';
import { Link } from 'react-router-dom';
import { ScissorsIcon } from 'lucide-react';
import { BRAND_NAME, BRAND_TAGLINE } from '../lib/bookingConstants';

export function Footer() {
  return (
    <footer className="bg-stone-950 border-t border-stone-800 text-stone-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="col-span-1">
            <div className="flex items-center space-x-2 mb-4">
              <ScissorsIcon className="h-8 w-8 text-amber-400" />
              <span className="text-2xl font-bold text-white">{BRAND_NAME}</span>
            </div>
            <p className="text-stone-500 text-sm">{BRAND_TAGLINE}</p>
          </div>

          <div>
            <h3 className="font-semibold text-white mb-4">For clients</h3>
            <ul className="space-y-2 text-sm text-stone-500">
              <li>
                <Link to="/signup" className="hover:text-amber-400">
                  Book appointment
                </Link>
              </li>
              <li>
                <a href="/#services" className="hover:text-amber-400">
                  Services
                </a>
              </li>
              <li>
                <a href="/#features" className="hover:text-amber-400">
                  How it works
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-semibold text-white mb-4">For the shop</h3>
            <ul className="space-y-2 text-sm text-stone-500">
              <li>
                <Link to="/signin" className="hover:text-amber-400">
                  Staff sign in
                </Link>
              </li>
              <li>
                <a href="/#features" className="hover:text-amber-400">
                  Features
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-semibold text-white mb-4">Hours</h3>
            <ul className="space-y-2 text-sm text-stone-500">
              <li>Mon – Sat: 9:00 AM – 5:00 PM</li>
              <li>30-min appointment slots</li>
              <li>Sunday: Closed</li>
            </ul>
          </div>
        </div>

        <div className="border-t border-stone-800 mt-8 pt-8 text-center text-sm text-stone-600">
          <p>&copy; {new Date().getFullYear()} {BRAND_NAME}. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
