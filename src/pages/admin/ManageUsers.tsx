import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useApp } from '../../data/store';
import type { User } from '../../data/types';
import { ChevronLeft, ChevronRight, ContactRound, Pencil, Plus, SearchIcon, ShieldCheck, Trash2, Users, X } from 'lucide-react';
import { useFeedback } from '../../components/ActionFeedback';
import { roleDisplayName } from '../../lib/routing';
import { initials } from './dashboardUtils';
import { ManageStaff } from './ManageStaff';

const pageSize = 6;
const tabs = [
  { key: 'clients', label: 'Clients', role: 'client', icon: Users },
  { key: 'staff', label: 'Barbers', role: 'provider', icon: ContactRound },
  { key: 'admins', label: 'Admins', role: 'admin', icon: ShieldCheck }
] as const;

export function ManageUsers() {
  const { users, loading } = useApp();
  const [params] = useSearchParams();
  const active = tabs.find(tab => tab.key === params.get('tab')) ?? tabs[0];
  const accounts = users.filter(user => user.role === active.role);
  const focused = accounts.find(user => user.id === params.get('client'));
  const initialLoad = loading && !users.length;

  return (
    <section className="admin-page admin-panel client-panel" aria-label="User accounts">
      <div className="user-nav">
        <nav aria-label="Account type">
          {tabs.map(({ key, label, role, icon: Icon }) => (
            <Link key={key} to={`?tab=${key}`} aria-current={active.key === key ? 'page' : undefined}>
              <Icon aria-hidden="true" />
              {label}
              <span>{initialLoad ? '…' : users.filter(user => user.role === role).length}</span>
            </Link>
          ))}
        </nav>
        {active.key === 'staff' && (
          <Link to="/admin/create-provider" state={{ fromStaff: true }} className="user-add-barber">
            <Plus aria-hidden="true" />Add Barber
          </Link>
        )}
      </div>
      {initialLoad ? <p className="client-empty" role="status">Loading accounts…</p> :
        <UserDirectory key={focused?.id ?? active.key} accounts={accounts} tab={active} initialSearch={focused?.email} />}
    </section>
  );
}

function UserDirectory({ accounts, tab, initialSearch }: { accounts: User[]; tab: typeof tabs[number]; initialSearch?: string }) {
  const [searchTerm, setSearchTerm] = useState(initialSearch ?? '');
  const [sortOrder, setSortOrder] = useState<'name-asc' | 'name-desc'>('name-asc');
  const [page, setPage] = useState(1);
  const accountType = tab.label.toLowerCase();
  const query = searchTerm.trim().toLowerCase();
  const filtered = accounts.filter(
    user => user.name.toLowerCase().includes(query) || user.email.toLowerCase().includes(query)
  ).sort((a, b) => sortOrder === 'name-asc'
    ? a.name.localeCompare(b.name)
    : b.name.localeCompare(a.name));
  const totalPages = Math.ceil(filtered.length / pageSize);
  const currentPage = Math.min(page, Math.max(totalPages, 1));
  const start = (currentPage - 1) * pageSize;
  const visible = filtered.slice(start, start + pageSize);
  const firstPage = Math.max(1, Math.min(currentPage - 2, totalPages - 4));
  const pageNumbers = Array.from({ length: Math.min(totalPages, 5) }, (_, index) => firstPage + index);

  return (
    <>
      <div className="client-toolbar">
        <label className="admin-search-field client-search">
          <SearchIcon aria-hidden="true" />
          <input
            type="search"
            aria-label={`Search ${accountType} by name or email`}
            placeholder={`Search ${accountType} by name or email`}
            value={searchTerm}
            onChange={(event) => {
              setSearchTerm(event.target.value);
              setPage(1);
            }}
            className="admin-search" />
        </label>
        <label className="client-sort">
          <span className="sr-only">Sort {accountType}</span>
          <select
            value={sortOrder}
            onChange={(event) => {
              setSortOrder(event.target.value === 'name-desc' ? 'name-desc' : 'name-asc');
              setPage(1);
            }}>
            <option value="name-asc">Name A-Z</option>
            <option value="name-desc">Name Z-A</option>
          </select>
        </label>
      </div>

      {visible.length === 0 ? (
        <p role="status" className="client-empty">
          {query ? 'No matching accounts found.' : `No ${accountType} found.`}
        </p>
      ) : tab.key === 'staff' ? (
        <ManageStaff providers={visible} />
      ) : (
        <AccountTable accounts={visible} isAdmin={tab.key === 'admins'} />
      )}

      <footer className="client-pagination">
        <span aria-live="polite">
          {filtered.length
            ? `Showing ${start + 1}–${start + visible.length} of ${filtered.length}`
            : 'Showing 0 of 0'}
        </span>
        <nav aria-label={`${tab.label} pages`}>
          <button type="button" aria-label="Previous page" disabled={currentPage === 1}
            onClick={() => setPage(currentPage - 1)}>
            <ChevronLeft aria-hidden="true" />
          </button>
          {pageNumbers.map((pageNumber) => (
            <button key={pageNumber} type="button"
              aria-label={`Page ${pageNumber}`}
              aria-current={currentPage === pageNumber ? 'page' : undefined}
              onClick={() => setPage(pageNumber)}>
              {pageNumber}
            </button>
          ))}
          <button type="button" aria-label="Next page" disabled={currentPage === totalPages || totalPages === 0}
            onClick={() => setPage(currentPage + 1)}>
            <ChevronRight aria-hidden="true" />
          </button>
        </nav>
      </footer>
    </>
  );
}

function AccountTable({ accounts, isAdmin }: { accounts: User[]; isAdmin: boolean }) {
  const { currentUser, deleteClientAccount } = useApp();
  const { confirmAction } = useFeedback();
  const [selectedId, setSelected] = useState<string | null>(null);
  const selected = accounts.find(row => row.id === selectedId);

  function confirmDelete(client: User) {
    confirmAction({
      title: 'Delete client account?',
      message: `This permanently deletes the login and profile for ${client.name} (${client.email}). This cannot be undone.`,
      label: 'Delete account',
      action: () => deleteClientAccount(client.id),
      success: 'Client account deleted.'
    });
  }

  return (
    <div className="client-table-wrap">
      <table className={isAdmin ? 'admin-client-list' : 'admin-client-list client-accounts'} aria-label={isAdmin ? 'Admin accounts' : 'Client accounts'}>
        <thead>
          <tr>
            <th>{isAdmin ? 'Admin' : 'Full Name'}</th>
            {isAdmin ? <th>Contact details</th> : (
              <>
                <th>Email Address</th>
                <th>Phone Number</th>
              </>
            )}
            <th>Role</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {accounts.map(account => (
            <tr key={account.id}>
              <td>
                <div className="client-identity">
                  <span className="client-avatar" aria-hidden="true">{initials(account.name.trim() || '?')}</span>
                  <strong>{account.name || 'Unnamed account'}</strong>
                  {currentUser?.id === account.id && <span className="rounded-full bg-amber-100 px-2 py-1 text-xs font-semibold">You</span>}
                </div>
              </td>
              {isAdmin ? (
                <td className="client-contact">
                  <span>{account.email}</span>
                  <span>{account.phone || 'No phone number'}</span>
                </td>
              ) : (
                <>
                  <td className="client-contact" data-label="Email Address">{account.email}</td>
                  <td data-label="Phone Number">{account.phone || 'No phone number'}</td>
                </>
              )}
              <td data-label="Role">
                <span className="inline-block rounded-xl bg-amber-50 px-2 py-1 text-center text-xs font-semibold text-amber-900">
                  {isAdmin ? roleDisplayName(account.role) : 'Client'}
                </span>
              </td>
              <td data-label="Actions">
                {isAdmin ? (
                  <button type="button" className="font-semibold text-amber-800 hover:underline"
                    aria-label={`View details for ${account.name || account.email}`}
                    onClick={() => setSelected(account.id)}>
                    View Details
                  </button>
                ) : (
                  <div className="client-actions">
                    <button type="button" aria-label={`Edit ${account.name || account.email}`}
                      onClick={() => setSelected(account.id)}>
                      <Pencil aria-hidden="true" /> Edit
                    </button>
                    <button type="button" aria-label={`Delete ${account.name || account.email}`}
                      onClick={() => confirmDelete(account)}>
                      <Trash2 aria-hidden="true" /> Delete
                    </button>
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {selected && <AccountDialog account={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

function AccountDialog({ account, onClose }: { account: User; onClose: () => void }) {
  const { currentUser, updateClient } = useApp();
  const { success } = useFeedback();
  const dialog = useRef<HTMLDialogElement>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const editing = account.role === 'client';

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !editing) return;
    const form = new FormData(event.currentTarget);
    const name = String(form.get('name') ?? '').trim();
    const phone = String(form.get('phone') ?? '').trim();
    if (!name) return setError('Enter a full name.');
    if (phone !== account.phone && !/^(?:09|\+639)\d{9}$/.test(phone.replace(/[\s-]/g, ''))) {
      return setError('Enter a Philippine mobile number, such as 0917 123 4567.');
    }
    setSaving(true);
    setError('');
    try {
      await updateClient(account.id, { name, phone });
      success('Client account updated.');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save changes. Please try again.');
      setSaving(false);
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="account-title"
      onCancel={event => { event.preventDefault(); if (!saving) onClose(); }}
      className="m-auto max-h-[85dvh] w-[min(28rem,92vw)] rounded-xl bg-white p-5 shadow-xl backdrop:bg-slate-950/50">
      <div className="flex items-center justify-between gap-3">
        <h2 id="account-title">{editing ? 'Edit client' : 'Admin details'}</h2>
        <button type="button" aria-label="Close" className="rounded-lg p-2 hover:bg-gray-100"
          disabled={saving} onClick={onClose}><X size={18} /></button>
      </div>
      {editing ? (
        <form className="client-editor" onSubmit={save} noValidate>
          <p className="break-all text-sm text-slate-600">{account.email}</p>
          <label>Full Name
            <input name="name" defaultValue={account.name} required disabled={saving} />
          </label>
          <label>Phone Number
            <input name="phone" type="tel" placeholder="+63 917 123 4567" defaultValue={account.phone} disabled={saving} />
          </label>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <div className="flex justify-end gap-2 pt-1 text-sm font-semibold">
            <button type="button" className="rounded-lg border border-slate-300 px-4 hover:bg-slate-50"
              disabled={saving} onClick={onClose}>Cancel</button>
            <button type="submit" className="rounded-lg bg-amber-400 px-4 hover:bg-amber-500 disabled:opacity-60"
              disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button>
          </div>
        </form>
      ) : (
        <div className="mt-3 space-y-1 text-sm [overflow-wrap:anywhere]">
          <strong>{account.name}</strong>
          <p>{account.email}</p>
          <p>{account.phone || 'No phone number'}</p>
          {account.id === currentUser?.id && (
            <Link className="inline-block pt-3 font-semibold text-amber-800 hover:underline" to="/admin/settings">
              Account settings
            </Link>
          )}
        </div>
      )}
    </dialog>
  );
}
