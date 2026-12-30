import { UserIcon } from 'lucide-react';
import { initials } from '../pages/admin/dashboardUtils';

const sizeMap = {
  sm: 'h-10 w-10',
  md: 'h-14 w-14',
  lg: 'h-20 w-20'
};

interface BarberAvatarProps {
  name: string;
  avatarUrl?: string | null;
  size?: keyof typeof sizeMap;
  selected?: boolean;
  showInitials?: boolean;
}

export function BarberAvatar({
  name,
  avatarUrl,
  size = 'md',
  selected = false,
  showInitials = false
}: BarberAvatarProps) {
  const dim = sizeMap[size];
  const ring = selected ? 'ring-1 ring-amber-500 ring-offset-2' : 'ring-1 ring-gray-200';

  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={`${name} profile`}
        className={`${dim} rounded-full object-cover shrink-0 ${ring}`}
      />
    );
  }

  if (showInitials) {
    return (
      <span className={`${dim} account-avatar grid shrink-0 place-items-center rounded-full text-base font-bold ${ring}`} aria-hidden="true">
        {initials(name.trim() || 'Barber')}
      </span>
    );
  }

  return (
    <div
      className={`${dim} rounded-full shrink-0 flex items-center justify-center bg-gray-100 ${ring} ${
        selected ? 'text-amber-500' : 'text-gray-400'
      }`}>
      <UserIcon className={size === 'sm' ? 'h-5 w-5' : size === 'lg' ? 'h-9 w-9' : 'h-7 w-7'} />
    </div>
  );
}
