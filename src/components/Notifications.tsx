import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useFeedback } from './ActionFeedback';
import {
  Bell, BellRing, CalendarCheck, CalendarPlus, CalendarX, Check, CheckCheck, ChevronLeft,
  ChevronRight, Clock, Scissors, Star, Trash2, UserPlus, X
} from 'lucide-react';
import type { UserRole } from '../data/types';
import { bookingDate } from '../pages/admin/dashboardUtils';
import { pageSize, useNotifications, type InboxFilter, type InboxItem } from '../lib/useNotifications';
import './notifications.css';

const icons = {
  booked: CalendarPlus, confirmed: CalendarCheck, cancelled: CalendarX, completed: CheckCheck,
  rescheduled: Clock, client: UserPlus, feedback: Star, walk_in: Scissors, reminder: BellRing
};

function destination(role: UserRole, item: InboxItem) {
  const id = encodeURIComponent(item.target_id);
  if (role === 'provider') {
    if (item.kind === 'feedback') return '/provider/feedback?booking=' + id;
    return item.kind === 'booked'
      ? '/provider/appointments/all?booking=' + id
      : '/provider/appointment/' + id;
  }
  if (role === 'client') return '/client/appointments?booking=' + id + (item.kind === 'completed' ? '&rate=1' : '');
  if (item.kind === 'client') return '/admin/users?tab=clients&client=' + id;
  if (item.kind === 'walk_in') return '/admin/barber-records?profile=' + id;
  if (item.kind === 'feedback') return '/admin/feedback?booking=' + id;
  return '/admin/appointments?booking=' + id;
}

const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
function elapsed(iso: string) {
  const minutes = Math.floor((Date.now() - Date.parse(iso)) / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return relative.format(-minutes, 'minute');
  if (minutes < 1440) return relative.format(-Math.floor(minutes / 60), 'hour');
  return relative.format(-Math.floor(minutes / 1440), 'day');
}

type Props = { userId: string; role: UserRole; pending: number; bookingsPath: string };

export function Notifications({ userId, role, pending, bookingsPath }: Props) {
  const [filter, setFilter] = useState<InboxFilter>('all');
  const { confirmAction } = useFeedback();
  const { inbox, page, setPage, load, failed, markRead, deleteNotification, saving, saveError } =
    useNotifications(userId, filter);
  const filters: readonly (readonly [InboxFilter, string])[] = role === 'client'
    ? [['all', 'All notifications'], ['appointments', 'Appointments'], ['unread', 'Unread']]
    : role === 'provider'
      ? [
        ['all', 'All notifications'],
        ['appointments', 'Appointments'],
        ['feedback', 'Feedback'],
        ['unread', 'Unread']
      ]
      : [
      ['all', 'All notifications'],
      ['appointments', 'Appointments'],
      ['feedback', 'Feedback'],
      ['other', 'Other'],
      ['unread', 'Unread']
    ];
  const menu = useRef<HTMLDetailsElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [expanded, setExpanded] = useState(false);
  const unread = inbox?.unread ?? 0;

  useEffect(() => {
    if ((role === 'client' && (filter === 'feedback' || filter === 'other')) ||
      (role === 'provider' && filter === 'other')) {
      setPage(0);
      setFilter('all');
    }
  }, [role, filter, setPage]);

  useEffect(() => {
    if (expanded) dialog.current?.showModal();
  }, [expanded]);

  function closeHistory() {
    dialog.current?.close();
    setPage(0);
    setFilter('all');
    setExpanded(false);
  }

  function openItem(item: InboxItem) {
    if (!item.read_at) void markRead(item.id);
    if (menu.current) menu.current.open = false;
    if (expanded) closeHistory();
  }

  function confirmDelete(item: InboxItem) {
    confirmAction({
      title: 'Delete notification?',
      message: `This will permanently delete "${item.title}" from your notifications.`,
      cancelLabel: 'Cancel',
      label: 'Delete',
      action: () => deleteNotification(item.id),
      success: 'Notification deleted.'
    });
  }

  function content(history: boolean) {
    const rows = inbox?.filter === filter && inbox.page === page
      ? inbox.rows.slice(0, history ? pageSize : 5)
      : undefined;
    return (
      <>
        <div className="inbox-header">
          <div>
            <strong id={history ? 'inbox-title' : undefined}>Notifications</strong>
            {history && <p>Last 30 days</p>}
          </div>
          {unread > 0 && (
            <button type="button" disabled={saving} onClick={() => void markRead()} className="inbox-action">
              <CheckCheck aria-hidden="true" />Mark all as read
            </button>
          )}
          {!history && !!inbox?.count && <button type="button" className="inbox-action" onClick={() => {
            if (menu.current) menu.current.open = false;
            setExpanded(true);
          }}>View all notifications <ChevronRight aria-hidden="true" /></button>}
          {history && <button type="button" aria-label="Close notifications" className="inbox-icon"
            onClick={closeHistory}><X aria-hidden="true" /></button>}
        </div>
        {history && (
          <div className="inbox-filters" role="group" aria-label="Filter notifications">
            {filters.map(([value, label]) => (
              <button key={value} type="button" aria-pressed={filter === value}
                onClick={() => { setPage(0); setFilter(value); }}>
                {label}
              </button>
            ))}
          </div>
        )}
        {failed && <div role="alert" className="inbox-error">
          Could not refresh notifications. <button type="button" onClick={() => void load()}>Retry</button>
        </div>}
        {saveError && <div role="alert" className="inbox-error">Could not mark as read. Please try again.</div>}
        {!rows && <p className="inbox-empty" role="status">
          {failed ? 'Notifications unavailable.' : 'Loading notifications…'}
        </p>}
        {failed && !inbox && <Link className="inbox-link" to={bookingsPath}>
          {pending ? pending + ' awaiting confirmation' : 'View appointments'} <ChevronRight aria-hidden="true" />
        </Link>}
        {rows?.length === 0 && <div className="inbox-empty">
          <Bell aria-hidden="true" />
          <strong>No notifications yet</strong>
          <p>{filter === 'all'
            ? 'New updates will appear here.'
            : 'No notifications match the selected filters.'}</p>
        </div>}
        {!!rows?.length && (
          <ul className="inbox-items" key={page}>
            {rows.map(item => {
              const Icon = icons[item.kind] ?? Bell;
              return (
                <li key={item.id} className={item.read_at ? '' : 'is-unread'}>
                  <Link to={destination(role, item)} onClick={() => openItem(item)}>
                    <span className="inbox-symbol" data-kind={item.kind}><Icon aria-hidden="true" /></span>
                    <span>
                      {!item.read_at && <span className="sr-only">Unread. </span>}
                      <strong>{item.title}</strong>
                      <span className="inbox-message">{item.message.replace(/\b\d{4}-\d{2}-\d{2}\b/g, date =>
                        Number.isNaN(Date.parse(date)) ? date : bookingDate(date))}</span>
                      <span className="inbox-time" title={new Date(item.created_at).toLocaleString()}>{elapsed(item.created_at)}</span>
                    </span>
                  </Link>
                  {!item.read_at && <button type="button" disabled={saving} className="inbox-icon"
                    aria-label={'Mark as read: ' + item.title} title="Mark as read"
                    onClick={() => void markRead(item.id)}><Check aria-hidden="true" /></button>}
                  <button type="button" disabled={saving} className="inbox-icon inbox-delete-icon"
                    aria-label={'Delete notification: ' + item.title} title="Delete notification"
                    onClick={() => confirmDelete(item)}><Trash2 aria-hidden="true" /></button>
                </li>
              );
            })}
          </ul>
        )}
        {history && inbox?.filter === filter && inbox.count > pageSize && (
          <div className="inbox-paging">
            <button type="button" aria-label="Previous page" className="inbox-icon" disabled={!page}
              onClick={() => setPage(page - 1)}><ChevronLeft aria-hidden="true" /></button>
            Page {page + 1} of {Math.ceil(inbox.count / pageSize)}
            <button type="button" aria-label="Next page" className="inbox-icon" disabled={(page + 1) * pageSize >= inbox.count}
              onClick={() => setPage(page + 1)}><ChevronRight aria-hidden="true" /></button>
          </div>
        )}
      </>
    );
  }

  return (
    <>
      <details className="admin-notifications" ref={menu}>
        <summary aria-label={`Notifications, ${unread} unread`}>
          <Bell aria-hidden="true" />
          {unread > 0 && <span>{unread > 99 ? '99+' : unread}</span>}
        </summary>
        <div className="admin-panel inbox-panel">{!expanded && content(false)}</div>
      </details>
      <dialog ref={dialog} aria-labelledby="inbox-title" className="admin-panel inbox-panel inbox-history"
        onCancel={closeHistory} onClose={() => menu.current?.querySelector('summary')?.focus()}>
        {expanded && content(true)}
      </dialog>
    </>
  );
}
