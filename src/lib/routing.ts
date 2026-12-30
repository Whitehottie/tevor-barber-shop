import type { UserRole } from '../data/types';

export function dashboardPathForRole(role: UserRole): string {
  switch (role) {
    case 'admin':
      return '/admin/dashboard';
    case 'provider':
      return '/provider/dashboard';
    case 'client':
    default:
      return '/client/dashboard';
  }
}

export function settingsPathForRole(role: UserRole): string {
  switch (role) {
    case 'admin':
      return '/admin/settings';
    case 'provider':
      return '/provider/settings';
    case 'client':
    default:
      return '/client/settings';
  }
}

export function roleDisplayName(role: UserRole): string {
  switch (role) {
    case 'admin':
      return 'Barber Shop Owner';
    case 'provider':
      return 'Barber';
    case 'client':
    default:
      return 'Client';
  }
}
