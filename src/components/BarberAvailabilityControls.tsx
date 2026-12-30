import { useFeedback } from './ActionFeedback';
import { useEffect, useState } from 'react';
import {
  ALLOWED_SLOT_INTERVALS,
  formatDisplayDate,
  getLocalDateString,
  getMaxBookableDateString,
  generateTimeSlotsForSession,
  inputValueToTimeLabel,
  isBarberListedForBooking,
  normalizeAvailabilitySettings,
  sortDateStrings,
  timeLabelToInputValue,
  type BarberAvailabilitySettings
} from '../lib/bookingConstants';
import {
  PowerIcon,
  CalendarCheckIcon,
  CalendarDaysIcon,
  ClockIcon,
  PlusIcon,
  PencilIcon,
  Trash2Icon,
  CheckIcon,
  XIcon,
  Loader2Icon
} from 'lucide-react';

const panelClass = 'admin-panel min-w-0 p-4 sm:p-5';
const fieldClass = 'block h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-normal text-slate-900';
const primaryButtonClass = 'inline-flex h-11 items-center justify-center rounded-lg bg-amber-400 px-3 text-sm font-semibold text-slate-950 hover:bg-amber-500 disabled:bg-slate-100 disabled:text-slate-500';
const statusButtonClass = 'flex h-10 items-center justify-center gap-1.5 rounded-lg border border-transparent px-2 text-sm font-semibold text-slate-600 hover:text-slate-900 disabled:opacity-60';
const selectedStatusClass = '!border-amber-300 bg-white !text-amber-900 shadow-sm';
const iconButtonClass = 'grid h-10 w-10 place-items-center rounded-lg disabled:opacity-50';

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
  const { error, run } = useFeedback();

  useEffect(() => {
    if (!editingDate) return;
    if (!offDuty.includes(editingDate)) {
      setEditingDate(null);
      setEditValue('');
    }
  }, [offDuty, editingDate]);

  const save = async (next: BarberAvailabilitySettings) => {
    setSaving(true);
    const saved = await run(() => onSave(normalizeAvailabilitySettings(next)), 'Availability updated.');
    setSaving(false);
    return saved;
  };

  const setAcceptingBookings = async (acceptingBookings: boolean) => {
    await save({ ...availability, acceptingBookings });
  };

  const addOffDutyDate = async () => {
    if (!newDate) return;
    if (newDate < today) {
      error('Off-duty date cannot be in the past.');
      return;
    }
    if (offDuty.includes(newDate)) {
      error('That date is already on your off-duty list.');
      return;
    }
    const saved = await save({
      ...availability,
      offDutyDates: sortDateStrings([...offDuty, newDate])
    });
    if (saved) setNewDate('');
  };

  const removeOffDutyDate = async (date: string) => {
    const saved = await save({
      ...availability,
      offDutyDates: offDuty.filter((d) => d !== date)
    });
    if (saved && editingDate === date) {
      setEditingDate(null);
      setEditValue('');
    }
  };

  const startEdit = (date: string) => {
    setEditingDate(date);
    setEditValue(date);
  };

  const cancelEdit = () => {
    setEditingDate(null);
    setEditValue('');
  };

  const confirmEdit = async () => {
    if (!editingDate || !editValue) return;
    if (editValue < today) {
      error('Off-duty date cannot be in the past.');
      return;
    }
    if (editValue !== editingDate && offDuty.includes(editValue)) {
      error('That date is already on your off-duty list.');
      return;
    }
    const next = offDuty.map((d) => (d === editingDate ? editValue : d));
    if (!await save({ ...availability, offDutyDates: sortDateStrings(next) })) return;
    setEditingDate(null);
    setEditValue('');
  };

  return (
    <div className="grid min-w-0 gap-4">
      <section className={panelClass} aria-labelledby="availability-status-title">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="availability-status-title">Booking status</h2>
              {saving && (
                <span className="inline-flex items-center gap-1 text-xs text-amber-800" role="status">
                  <Loader2Icon aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
                  Saving…
                </span>
              )}
            </div>
            {listed && (
              <p id="availability-status-description" className="mt-1 text-sm text-slate-600">
                Clients can book up to 60 days ahead.
              </p>
            )}
          </div>

          <div className="grid w-full grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 sm:w-auto sm:min-w-60"
            role="group" aria-labelledby="availability-status-title" aria-describedby="availability-status-description">
            <button type="button" disabled={disabled || saving} aria-pressed={listed}
              onClick={() => setAcceptingBookings(true)}
              className={`${statusButtonClass} ${listed ? selectedStatusClass : ''}`}>
              <CalendarCheckIcon aria-hidden="true" className="h-4 w-4 shrink-0" />
              Available
            </button>
            <button type="button" disabled={disabled || saving} aria-pressed={!listed}
              onClick={() => setAcceptingBookings(false)}
              className={`${statusButtonClass} ${!listed ? selectedStatusClass : ''}`}>
              <PowerIcon aria-hidden="true" className="h-4 w-4 shrink-0" />
              On Leave
            </button>
          </div>
        </div>
      </section>

      {listed ? (
        <div className="grid min-w-0 items-start gap-4 [@container_(min-width:50rem)]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <SessionScheduleEditor
            availability={availability}
            disabled={disabled}
            saving={saving}
            onSave={save}
            onError={error}
          />

          <section className={panelClass} aria-labelledby="off-duty-dates-title">
            <div className="flex items-center gap-2">
              <CalendarDaysIcon aria-hidden="true" className="h-5 w-5 shrink-0 text-amber-700" />
              <h2 id="off-duty-dates-title">Off-duty dates</h2>
            </div>
            <p className="mt-1 text-sm text-slate-600">Block new bookings for a date. Existing appointments stay scheduled.</p>

            <form className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2" noValidate
              onSubmit={event => {
                event.preventDefault();
                if (!disabled && !saving) void addOffDutyDate();
              }}>
              <label htmlFor="new-off-duty-date" className="min-w-0 font-medium text-slate-700">
                Off-duty date
                <input id="new-off-duty-date" type="date" min={today} max={maxDate} value={newDate}
                  disabled={disabled || saving} onChange={event => setNewDate(event.target.value)}
                  className={`mt-1 ${fieldClass}`} />
              </label>
              <button type="submit" disabled={disabled || saving || !newDate}
                className={`gap-1.5 ${primaryButtonClass}`}>
                <PlusIcon aria-hidden="true" className="h-4 w-4 shrink-0" />
                Add date
              </button>
            </form>

            {offDuty.length > 0 ? (
              <ul className="mt-4 divide-y divide-slate-200 rounded-lg border border-slate-200" aria-label="Saved off-duty dates">
                {offDuty.map(date => {
                  const label = formatDisplayDate(date);
                  return (
                    <li key={date} className="flex items-center justify-between gap-2 px-2 py-1.5 sm:px-3">
                      {editingDate === date ? (
                        <input type="date" aria-label="Edit off-duty date" min={today} max={maxDate} value={editValue}
                          disabled={disabled || saving} onChange={event => setEditValue(event.target.value)}
                          className={`max-w-44 flex-1 ${fieldClass}`} />
                      ) : (
                        <time dateTime={date} className="min-w-0 font-medium text-slate-900">{label}</time>
                      )}

                      <div className="flex shrink-0 gap-1">
                        {editingDate === date ? (
                          <>
                            <button type="button" disabled={disabled || saving || !editValue}
                              onClick={() => void confirmEdit()} className={`${iconButtonClass} text-green-700 hover:bg-green-50`}
                              title="Save date" aria-label={`Save changes to ${label}`}>
                              <CheckIcon aria-hidden="true" className="h-4 w-4" />
                            </button>
                            <button type="button" disabled={saving} onClick={cancelEdit}
                              className={`${iconButtonClass} text-slate-600 hover:bg-slate-100`}
                              title="Cancel edit" aria-label={`Cancel editing ${label}`}>
                              <XIcon aria-hidden="true" className="h-4 w-4" />
                            </button>
                          </>
                        ) : (
                          <>
                            <button type="button" disabled={disabled || saving} onClick={() => startEdit(date)}
                              className={`${iconButtonClass} text-amber-700 hover:bg-amber-50`}
                              title="Edit date" aria-label={`Edit ${label}`}>
                              <PencilIcon aria-hidden="true" className="h-4 w-4" />
                            </button>
                            <button type="button" disabled={disabled || saving} onClick={() => void removeOffDutyDate(date)}
                              className={`${iconButtonClass} text-red-700 hover:bg-red-50`}
                              title="Delete date" aria-label={`Delete ${label}`}>
                              <Trash2Icon aria-hidden="true" className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-4 rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-sm text-slate-600">
                No off-duty dates added.
              </p>
            )}
          </section>
        </div>
      ) : (
        <div role="status" className="admin-panel px-4 py-7 text-center sm:py-9">
          <span className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-amber-100 text-amber-800">
            <PowerIcon aria-hidden="true" className="h-5 w-5" />
          </span>
          <h2 className="mt-2">On Leave</h2>
          <p id="availability-status-description" className="mt-1 text-sm text-slate-600">
            New bookings are paused. Existing appointments stay scheduled.
          </p>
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
  onSave: (next: BarberAvailabilitySettings) => Promise<boolean>;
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

  const start = inputValueToTimeLabel(startInput);
  const end = inputValueToTimeLabel(endInput);
  const previewSlots = startInput && endInput ? generateTimeSlotsForSession(start, end, interval) : [];

  const applySchedule = async () => {
    if (previewSlots.length === 0) {
      onError('Enter a start and end time with room for at least one slot.');
      return;
    }
    await onSave({
      ...availability,
      slotIntervalMinutes: interval,
      sessionStartTime: start,
      sessionEndTime: end
    });
  };

  return (
    <section className={panelClass} aria-labelledby="working-hours-title">
      <div className="flex items-center gap-2">
        <ClockIcon aria-hidden="true" className="h-5 w-5 shrink-0 text-amber-700" />
        <h2 id="working-hours-title">Working hours</h2>
      </div>
      <p className="mt-1 text-sm text-slate-600">Applies to every bookable day.</p>

      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        <label className="block min-w-0 font-medium text-slate-700">
          Start time
          <input type="time" value={startInput} disabled={disabled || saving}
            onChange={event => setStartInput(event.target.value)} className={`mt-1 ${fieldClass}`} />
        </label>
        <label className="block min-w-0 font-medium text-slate-700">
          End time
          <input type="time" value={endInput} disabled={disabled || saving}
            onChange={event => setEndInput(event.target.value)} className={`mt-1 ${fieldClass}`} />
        </label>
        <label className="col-span-2 block min-w-0 font-medium text-slate-700 sm:col-span-1">
          Booking interval
          <select value={interval} disabled={disabled || saving} onChange={event => setInterval(Number(event.target.value))}
            className={`mt-1 ${fieldClass}`}>
            {ALLOWED_SLOT_INTERVALS.map(minutes => (
              <option key={minutes} value={minutes}>{minutes} minutes</option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-1">
          <h3 className="text-sm font-semibold text-slate-800">Slot preview</h3>
          {previewSlots.length > 0 && (
            <span className="text-xs text-slate-600">{previewSlots.length} {previewSlots.length === 1 ? 'slot' : 'slots'}</span>
          )}
        </div>
        {previewSlots.length > 0 ? (
          <div className="grid max-h-36 grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-1.5 overflow-y-auto">
            {previewSlots.map(slot => (
              <span key={slot} className="rounded-md border border-slate-200 bg-white px-1 py-1 text-center text-xs tabular-nums text-slate-700">
                {slot}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-xs text-red-700">Adjust the start time, end time, or interval to create a slot.</p>
        )}
      </div>

      <div className="mt-4 flex justify-end">
        <button type="button" disabled={disabled || saving} onClick={() => void applySchedule()}
          className={`w-full sm:w-auto ${primaryButtonClass}`}>
          Save schedule
        </button>
      </div>
    </section>
  );
}
