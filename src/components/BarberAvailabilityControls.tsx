import { useEffect, useState } from 'react';
import {
  ALLOWED_SLOT_INTERVALS,
  formatDisplayDate,
  getLocalDateString,
  getMaxBookableDateString,
  getSessionScheduleLabel,
  getSessionSlots,
  inputValueToTimeLabel,
  isBarberListedForBooking,
  normalizeAvailabilitySettings,
  normalizeOffDutyDates,
  sortDateStrings,
  timeLabelToInputValue,
  type BarberAvailabilitySettings
} from '../lib/bookingConstants';
import {
  PowerIcon,
  CalendarCheckIcon,
  PlusIcon,
  PencilIcon,
  Trash2Icon,
  CheckIcon,
  XIcon,
  Loader2Icon
} from 'lucide-react';

interface BarberAvailabilityControlsProps {
  availability: BarberAvailabilitySettings;
  onSave: (next: BarberAvailabilitySettings) => Promise<void>;
  disabled?: boolean;
}

export function BarberAvailabilityControls({
  availability,
  onSave,
  disabled = false
}: BarberAvailabilityControlsProps) {
  const today = getLocalDateString();
  const maxDate = getMaxBookableDateString();
  const listed = isBarberListedForBooking(availability);
  const offDuty = sortDateStrings(availability.offDutyDates);

  const [newDate, setNewDate] = useState('');
  const [editingDate, setEditingDate] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!editingDate) return;
    if (!offDuty.includes(editingDate)) {
      setEditingDate(null);
      setEditValue('');
    }
  }, [offDuty, editingDate]);

  const save = async (next: BarberAvailabilitySettings) => {
    setSaving(true);
    setError('');
    try {
      await onSave(normalizeAvailabilitySettings(next));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save availability');
      throw err;
    } finally {
      setSaving(false);
    }
  };

  const setOnline = async (acceptingBookings: boolean) => {
    await save({ ...availability, acceptingBookings });
  };

  const addOffDutyDate = async () => {
    if (!newDate) return;
    if (newDate < today) {
      setError('Off-duty date cannot be in the past.');
      return;
    }
    if (offDuty.includes(newDate)) {
      setError('That date is already on your off-duty list.');
      return;
    }
    setError('');
    await save({
      ...availability,
      offDutyDates: sortDateStrings([...offDuty, newDate])
    });
    setNewDate('');
  };

  const removeOffDutyDate = async (date: string) => {
    await save({
      ...availability,
      offDutyDates: offDuty.filter((d) => d !== date)
    });
    if (editingDate === date) {
      setEditingDate(null);
      setEditValue('');
    }
  };

  const startEdit = (date: string) => {
    setEditingDate(date);
    setEditValue(date);
    setError('');
  };

  const cancelEdit = () => {
    setEditingDate(null);
    setEditValue('');
  };

  const confirmEdit = async () => {
    if (!editingDate || !editValue) return;
    if (editValue < today) {
      setError('Off-duty date cannot be in the past.');
      return;
    }
    if (editValue !== editingDate && offDuty.includes(editValue)) {
      setError('That date is already on your off-duty list.');
      return;
    }
    const next = offDuty.map((d) => (d === editingDate ? editValue : d));
    await save({ ...availability, offDutyDates: sortDateStrings(next) });
    setEditingDate(null);
    setEditValue('');
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-gray-700">Your availability</p>
        {saving && (
          <span className="inline-flex items-center gap-1 text-xs text-amber-700">
            <Loader2Icon className="h-3.5 w-3.5 animate-spin" />
            Saving…
          </span>
        )}
      </div>

      {error && (
        <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          disabled={disabled || saving}
          onClick={() => setOnline(true)}
          className={`flex items-center gap-3 p-4 rounded-xl border-2 text-left transition ${
            listed
              ? 'border-amber-500 bg-amber-50 text-amber-900'
              : 'border-gray-200 bg-white text-gray-600 hover:border-amber-300'
          } disabled:opacity-50`}>
          <CalendarCheckIcon
            className={`h-6 w-6 shrink-0 ${listed ? 'text-amber-600' : 'text-gray-400'}`}
          />
          <div>
            <span className="block text-sm font-semibold">Online</span>
            <span className="block text-xs text-gray-500 mt-0.5">
              Clients can book today and any day up to 60 days ahead
            </span>
          </div>
        </button>

        <button
          type="button"
          disabled={disabled || saving}
          onClick={() => setOnline(false)}
          className={`flex items-center gap-3 p-4 rounded-xl border-2 text-left transition ${
            !listed
              ? 'border-gray-700 bg-gray-100 text-gray-900'
              : 'border-gray-200 bg-white text-gray-600 hover:border-gray-400'
          } disabled:opacity-50`}>
          <PowerIcon
            className={`h-6 w-6 shrink-0 ${!listed ? 'text-gray-700' : 'text-gray-400'}`}
          />
          <div>
            <span className="block text-sm font-semibold">Offline</span>
            <span className="block text-xs text-gray-500 mt-0.5">
              Hidden from booking — no new appointments
            </span>
          </div>
        </button>
      </div>

      {listed && (
        <SessionScheduleEditor
          availability={availability}
          disabled={disabled}
          saving={saving}
          onSave={save}
          onError={setError}
        />
      )}

      {listed && (
        <div className="border border-gray-200 rounded-xl p-4 bg-gray-50 space-y-4">
          <div>
            <h4 className="text-sm font-semibold text-gray-900">Off-duty dates</h4>
            <p className="text-xs text-gray-500 mt-1">
              Add days you are not available (including today). Clients cannot book you on
              these dates. You can add, edit, or remove as many as you need.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="date"
              min={today}
              max={maxDate}
              value={newDate}
              disabled={disabled || saving}
              onChange={(e) => {
                setNewDate(e.target.value);
                setError('');
              }}
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-amber-500"
            />
            <button
              type="button"
              disabled={disabled || saving || !newDate}
              onClick={() => void addOffDutyDate()}
              className="inline-flex items-center justify-center gap-1 px-4 py-2 bg-amber-500 text-white text-sm font-semibold rounded-lg hover:bg-amber-600 disabled:opacity-50">
              <PlusIcon className="h-4 w-4" />
              Add date
            </button>
          </div>

          {offDuty.length > 0 ? (
            <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">
                  <tr>
                    <th className="px-4 py-2">Date</th>
                    <th className="px-4 py-2 text-right w-28">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {offDuty.map((date) => (
                    <tr key={date}>
                      <td className="px-4 py-3">
                        {editingDate === date ? (
                          <input
                            type="date"
                            min={today}
                            max={maxDate}
                            value={editValue}
                            disabled={saving}
                            onChange={(e) => setEditValue(e.target.value)}
                            className="w-full max-w-[11rem] px-2 py-1.5 border border-amber-400 rounded-lg text-sm focus:ring-2 focus:ring-amber-500"
                          />
                        ) : (
                          <span className="font-medium text-gray-900">
                            {formatDisplayDate(date)}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          {editingDate === date ? (
                            <>
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => void confirmEdit()}
                                className="p-2 rounded-lg text-green-700 hover:bg-green-50"
                                title="Save">
                                <CheckIcon className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                disabled={saving}
                                onClick={cancelEdit}
                                className="p-2 rounded-lg text-gray-500 hover:bg-gray-100"
                                title="Cancel">
                                <XIcon className="h-4 w-4" />
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                disabled={disabled || saving}
                                onClick={() => startEdit(date)}
                                className="p-2 rounded-lg text-amber-700 hover:bg-amber-50"
                                title="Edit date">
                                <PencilIcon className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                disabled={disabled || saving}
                                onClick={() => void removeOffDutyDate(date)}
                                className="p-2 rounded-lg text-red-600 hover:bg-red-50"
                                title="Delete">
                                <Trash2Icon className="h-4 w-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-xs text-gray-500 rounded-lg border border-dashed border-gray-300 bg-white px-3 py-4 text-center">
              No off-duty dates — you are bookable every day (within 60 days).
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function SessionScheduleEditor({
  availability,
  disabled,
  saving,
  onSave,
  onError
}: {
  availability: BarberAvailabilitySettings;
  disabled: boolean;
  saving: boolean;
  onSave: (next: BarberAvailabilitySettings) => Promise<void>;
  onError: (msg: string) => void;
}) {
  const [interval, setInterval] = useState(availability.slotIntervalMinutes);
  const [startInput, setStartInput] = useState(
    timeLabelToInputValue(availability.sessionStartTime)
  );
  const [endInput, setEndInput] = useState(
    timeLabelToInputValue(availability.sessionEndTime)
  );

  useEffect(() => {
    setInterval(availability.slotIntervalMinutes);
    setStartInput(timeLabelToInputValue(availability.sessionStartTime));
    setEndInput(timeLabelToInputValue(availability.sessionEndTime));
  }, [
    availability.slotIntervalMinutes,
    availability.sessionStartTime,
    availability.sessionEndTime
  ]);

  const previewSettings = normalizeAvailabilitySettings({
    ...availability,
    slotIntervalMinutes: interval,
    sessionStartTime: inputValueToTimeLabel(startInput),
    sessionEndTime: inputValueToTimeLabel(endInput)
  });
  const previewSlots = getSessionSlots(previewSettings);

  const applySchedule = async () => {
    const start = inputValueToTimeLabel(startInput);
    const end = inputValueToTimeLabel(endInput);
    const normalized = normalizeAvailabilitySettings({
      ...availability,
      slotIntervalMinutes: interval,
      sessionStartTime: start,
      sessionEndTime: end
    });
    if (getSessionSlots(normalized).length === 0) {
      onError('End time must be after start time, with at least one slot.');
      return;
    }
    onError('');
    await onSave(normalized);
  };

  return (
    <div className="border border-amber-200 rounded-xl p-4 bg-amber-50/50 space-y-4">
      <div>
        <h4 className="text-sm font-semibold text-gray-900">Today&apos;s session</h4>
        <p className="text-xs text-gray-500 mt-1">
          Set your slot interval and working hours. Clients see these times when they
          book you (including today — past slots are hidden automatically).
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <label className="block text-sm">
          <span className="font-medium text-gray-700">Interval</span>
          <select
            value={interval}
            disabled={disabled || saving}
            onChange={(e) => setInterval(Number(e.target.value))}
            className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-amber-500">
            {ALLOWED_SLOT_INTERVALS.map((m) => (
              <option key={m} value={m}>
                {m} minutes
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className="font-medium text-gray-700">Start</span>
          <input
            type="time"
            value={startInput}
            disabled={disabled || saving}
            onChange={(e) => setStartInput(e.target.value)}
            className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-amber-500"
          />
        </label>
        <label className="block text-sm">
          <span className="font-medium text-gray-700">End</span>
          <input
            type="time"
            value={endInput}
            disabled={disabled || saving}
            onChange={(e) => setEndInput(e.target.value)}
            className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-amber-500"
          />
        </label>
      </div>

      <button
        type="button"
        disabled={disabled || saving}
        onClick={() => void applySchedule()}
        className="px-4 py-2 bg-amber-500 text-white text-sm font-semibold rounded-lg hover:bg-amber-600 disabled:opacity-50">
        Save session schedule
      </button>

      <div className="rounded-lg border border-gray-200 bg-white p-3">
        <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">
          Preview — {getSessionScheduleLabel(previewSettings)}
        </p>
        {previewSlots.length > 0 ? (
          <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
            {previewSlots.map((slot) => (
              <span
                key={slot}
                className="text-xs px-2 py-1 rounded-md bg-gray-100 text-gray-700">
                {slot}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-xs text-red-600">No valid slots — adjust start, end, or interval.</p>
        )}
      </div>
    </div>
  );
}
