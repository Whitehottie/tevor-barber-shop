import React from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../data/store';
import { BRAND_NAME } from '../lib/bookingConstants';
import {
  ScissorsIcon,
  HomeIcon,
  CalendarIcon,
  UsersIcon,
  SettingsIcon,
  ActivityIcon,
  ClipboardListIcon,
  MessageSquareIcon
} from 'lucide-react';
import { settingsPathForRole } from '../lib/routing';

export function Navbar() {
  const { currentUser } = useApp();

  if (!currentUser) {
    return (
      <nav className="bg-stone-950 border-b border-stone-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <Link to="/" className="flex items-center space-x-2">
              <ScissorsIcon className="h-8 w-8 text-amber-400" />
              <span className="text-xl font-bold text-white">{BRAND_NAME}</span>
            </Link>
            <div className="flex items-center space-x-4">
              <Link
                to="/signin"
                className="text-stone-300 hover:text-amber-400 font-medium">
                Sign In
              </Link>
              <Link
                to="/signup"
                className="bg-amber-500 text-stone-950 px-4 py-2 rounded-lg hover:bg-amber-400 font-medium">
                Sign Up
              </Link>
            </div>
          </div>
        </div>
      </nav>
    );
  }

  const getDashboardLink = () => {
    switch (currentUser.role) {
      case 'client':
        return '/client/dashboard';
      case 'provider':
        return '/provider/dashboard';
      case 'admin':
        return '/admin/dashboard';
      default:
        return '/';
    }
  };

  const getNavLinks = () => {
    switch (currentUser.role) {
      case 'client':
        return [
          { to: '/client/dashboard', label: 'Dashboard', icon: HomeIcon },
          { to: '/client/book', label: 'Book', icon: CalendarIcon },
          {
            to: '/client/appointments',
            label: 'My Appointments',
            icon: CalendarIcon
          },
          { to: '/client/settings', label: 'Settings', icon: SettingsIcon }
        ];
      case 'provider':
        return [
          { to: '/provider/dashboard', label: 'Schedule', icon: CalendarIcon },
          { to: '/provider/schedule', label: 'Availability', icon: CalendarIcon },
          { to: '/provider/settings', label: 'Settings', icon: SettingsIcon }
        ];
      case 'admin':
        return [
          { to: '/admin/dashboard', label: 'Dashboard', icon: HomeIcon },
          { to: '/admin/appointments', label: 'Appointments', icon: CalendarIcon },
          { to: '/admin/clients', label: 'Clients', icon: UsersIcon },
          { to: '/admin/services', label: 'Services', icon: SettingsIcon },
          { to: '/admin/barber-records', label: 'Barber Records', icon: ClipboardListIcon },
          { to: '/admin/feedback', label: 'Feedback', icon: MessageSquareIcon },
          { to: '/admin/settings', label: 'Settings', icon: SettingsIcon }
        ];
      default:
        return [];
    }
  };

  return (
    <nav className="bg-stone-950 border-b border-stone-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <Link to={getDashboardLink()} className="flex items-center space-x-2">
            <ScissorsIcon className="h-8 w-8 text-amber-400" />
            <span className="text-xl font-bold text-white">{BRAND_NAME}</span>
          </Link>

          <div className="flex items-center space-x-6">
            {getNavLinks().map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className="flex items-center space-x-1 text-stone-300 hover:text-amber-400 font-medium">
                <link.icon className="h-4 w-4" />
                <span className="hidden sm:inline">{link.label}</span>
              </Link>
            ))}

            <div className="flex items-center space-x-3 border-l border-stone-700 pl-6">
              <span className="text-sm text-stone-400 hidden md:inline">
                {currentUser.name}
              </span>
              <Link
                to={settingsPathForRole(currentUser.role)}
                className="flex items-center space-x-1 text-stone-300 hover:text-amber-400 font-medium">
                <SettingsIcon className="h-4 w-4" />
                <span className="hidden sm:inline">Settings</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </nav>
  );
}
