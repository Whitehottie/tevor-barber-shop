import { initials } from '../pages/admin/dashboardUtils';

export function AccountAvatar({ name, avatarUrl, large = false }: {
  name: string;
  avatarUrl?: string | null;
  large?: boolean;
}) {
  const className = `admin-avatar account-avatar${large ? ' account-avatar-large' : ''}`;

  return avatarUrl ? (
    <img src={avatarUrl} alt={large ? `${name} profile` : ''} className={`${className} object-cover`} />
  ) : (
    <span className={className} aria-hidden="true">{initials(name)}</span>
  );
}
