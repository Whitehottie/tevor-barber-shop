import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { useApp } from '../../data/store';
import { getLocalDateString } from '../../lib/bookingConstants';
import {
  entryTotal,
  statsForProfile
} from '../../lib/barberRecords';
import {
  PlusIcon,
  Trash2Icon,
  UserIcon,
  ClipboardListIcon
} from 'lucide-react';

function StatCard({
  label,
  walkIn,
  online,
  total
}: {
  label: string;
  walkIn: number;
  online: number;
  total: number;
}) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-2">
        {label}
      </p>
      <div className="grid grid-cols-3 gap-2 text-center">
        <div>
          <p className="text-lg font-bold text-gray-900">{walkIn}</p>
          <p className="text-xs text-gray-500">Walk-in</p>
        </div>
        <div>
          <p className="text-lg font-bold text-blue-600">{online}</p>
          <p className="text-xs text-gray-500">Online</p>
        </div>
        <div>
          <p className="text-lg font-bold text-amber-600">{total}</p>
          <p className="text-xs text-gray-500">Total</p>
        </div>
      </div>
    </div>
  );
}

export function ManageBarberRecords() {
  const {
    barberRecordProfiles,
    barberRecordEntries,
    refreshBarberRecords,
    addBarberRecordProfile,
    deleteBarberRecordProfile,
    addBarberRecordEntry,
    deleteBarberRecordEntry,
    loading
  } = useApp();

  const today = getLocalDateString();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newStartDate, setNewStartDate] = useState(today);
  const [entryDate, setEntryDate] = useState(today);
  const [walkIn, setWalkIn] = useState(0);
  const [online, setOnline] = useState(0);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void refreshBarberRecords().catch((err) => {
      setError(err instanceof Error ? err.message : 'Could not load records.');
    });
  }, [refreshBarberRecords]);

  const selected = useMemo(
    () => barberRecordProfiles.find((p) => p.id === selectedId) ?? null,
    [barberRecordProfiles, selectedId]
  );

  const profileEntries = useMemo(
    () =>
      selected
        ? barberRecordEntries
            .filter((e) => e.profileId === selected.id)
            .sort((a, b) => b.entryDate.localeCompare(a.entryDate))
        : [],
    [barberRecordEntries, selected]
  );

  const stats = selected ? statsForProfile(selected, barberRecordEntries, today) : null;

  const handleAddBarber = async () => {
    if (!newName.trim()) {
      setError('Barber name is required.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const profile = await addBarberRecordProfile(newName.trim(), newStartDate);
      setSelectedId(profile.id);
      setNewName('');
      setNewStartDate(today);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add barber.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddEntry = async () => {
    if (!selected) return;
    if (entryDate < selected.recordStartDate) {
      setError(`Records for this barber start on ${selected.recordStartDate}.`);
      return;
    }
    if (walkIn + online <= 0) {
      setError('Enter at least one walk-in or online client.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await addBarberRecordEntry({
        profileId: selected.id,
        entryDate,
        walkInClients: walkIn,
        onlineClients: online
      });
      setWalkIn(0);
      setOnline(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save entry.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Barber Client Records</h1>
        <p className="text-gray-600 mt-2">
          Add barbers, choose when tracking starts, and log daily walk-in and online
          clients. Totals show today, this month, and all time since the start date.
        </p>
      </div>

      {error && (
        <div className="mb-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <h2 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
              <PlusIcon className="h-5 w-5 text-amber-500" />
              Add barber
            </h2>
            <label className="block text-sm mb-2">
              <span className="font-medium text-gray-700">Barber name</span>
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg"
                placeholder="e.g. Marco"
              />
            </label>
            <label className="block text-sm mb-3">
              <span className="font-medium text-gray-700">Start recording from</span>
              <input
                type="date"
                value={newStartDate}
                onChange={(e) => setNewStartDate(e.target.value)}
                className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg"
              />
            </label>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleAddBarber()}
              className="w-full py-2 bg-amber-500 text-white font-semibold rounded-lg hover:bg-amber-600 disabled:opacity-50">
              Create barber record
            </button>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="px-5 py-3 border-b border-gray-100 bg-gray-50 font-semibold text-gray-900">
              Barbers ({barberRecordProfiles.length})
            </div>
            {loading && barberRecordProfiles.length === 0 ? (
              <p className="p-5 text-sm text-gray-500">Loading…</p>
            ) : barberRecordProfiles.length === 0 ? (
              <p className="p-5 text-sm text-gray-500">No barbers yet. Add one above.</p>
            ) : (
              <ul className="divide-y divide-gray-100">
                {barberRecordProfiles.map((profile) => (
                  <li key={profile.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(profile.id);
                        setError('');
                      }}
                      className={`w-full text-left px-5 py-3 hover:bg-gray-50 flex items-center justify-between ${
                        selectedId === profile.id ? 'bg-amber-50' : ''
                      }`}>
                      <div>
                        <p className="font-medium text-gray-900">{profile.name}</p>
                        <p className="text-xs text-gray-500">
                          Since {profile.recordStartDate}
                        </p>
                      </div>
                      <UserIcon className="h-4 w-4 text-gray-400" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="lg:col-span-2 space-y-4">
          {!selected ? (
            <div className="bg-white rounded-xl border border-dashed border-gray-300 p-12 text-center text-gray-500">
              <ClipboardListIcon className="h-12 w-12 mx-auto text-gray-300 mb-3" />
              Select a barber to view totals and daily records.
            </div>
          ) : (
            <>
              <div className="bg-white rounded-xl border border-gray-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-gray-900">{selected.name}</h2>
                  <p className="text-sm text-gray-500">
                    Tracking since {selected.recordStartDate}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (
                      window.confirm(
                        `Delete all records for ${selected.name}? This cannot be undone.`
                      )
                    ) {
                      void deleteBarberRecordProfile(selected.id).then(() =>
                        setSelectedId(null)
                      );
                    }
                  }}
                  className="inline-flex items-center gap-1 text-sm text-red-600 hover:text-red-800 font-medium">
                  <Trash2Icon className="h-4 w-4" />
                  Remove barber
                </button>
              </div>

              {stats && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <StatCard label="Today" {...stats.today} />
                  <StatCard label="This month" {...stats.month} />
                  <StatCard label="All time" {...stats.allTime} />
                </div>
              )}

              <div className="bg-white rounded-xl border border-gray-200 p-5">
                <h3 className="font-semibold text-gray-900 mb-3">Add daily record</h3>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 mb-3">
                  <label className="text-sm">
                    <span className="font-medium text-gray-700">Date</span>
                    <input
                      type="date"
                      min={selected.recordStartDate}
                      value={entryDate}
                      onChange={(e) => setEntryDate(e.target.value)}
                      className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg"
                    />
                  </label>
                  <label className="text-sm">
                    <span className="font-medium text-gray-700">Walk-in</span>
                    <input
                      type="number"
                      min={0}
                      value={walkIn}
                      onChange={(e) => setWalkIn(Number(e.target.value))}
                      className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg"
                    />
                  </label>
                  <label className="text-sm">
                    <span className="font-medium text-gray-700">Online</span>
                    <input
                      type="number"
                      min={0}
                      value={online}
                      onChange={(e) => setOnline(Number(e.target.value))}
                      className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg"
                    />
                  </label>
                  <div className="flex items-end">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleAddEntry()}
                      className="w-full py-2 bg-amber-500 text-white font-semibold rounded-lg hover:bg-amber-600 disabled:opacity-50">
                      Add record
                    </button>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                <div className="px-5 py-3 border-b border-gray-100 bg-gray-50 font-semibold text-gray-900">
                  Daily records
                </div>
                {profileEntries.length === 0 ? (
                  <p className="p-5 text-sm text-gray-500">No daily entries yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                        <tr>
                          <th className="px-5 py-3">Date</th>
                          <th className="px-5 py-3">Walk-in</th>
                          <th className="px-5 py-3">Online</th>
                          <th className="px-5 py-3">Total</th>
                          <th className="px-5 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {profileEntries.map((entry) => (
                          <tr key={entry.id} className="hover:bg-gray-50">
                            <td className="px-5 py-3 font-medium text-gray-900">
                              {new Date(entry.entryDate + 'T12:00:00').toLocaleDateString()}
                            </td>
                            <td className="px-5 py-3">{entry.walkInClients}</td>
                            <td className="px-5 py-3">{entry.onlineClients}</td>
                            <td className="px-5 py-3 font-semibold text-amber-700">
                              {entryTotal(entry)}
                            </td>
                            <td className="px-5 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  if (window.confirm('Delete this daily record?')) {
                                    void deleteBarberRecordEntry(entry.id);
                                  }
                                }}
                                className="text-red-600 hover:text-red-800">
                                Delete
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </motion.div>
  );
}
