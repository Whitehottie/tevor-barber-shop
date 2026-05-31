import { useMemo, useState } from 'react';
import type { Appointment } from '../data/types';
import { CheckSquareIcon, SquareIcon, Trash2Icon, Loader2Icon } from 'lucide-react';

export function useAppointmentSelection(visibleIds: string[]) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [selectMode, setSelectMode] = useState(false);

  const toggleSelectMode = () => {
    setSelectMode((on) => {
      if (on) setSelectedIds(new Set());
      return !on;
    });
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllVisible = () => {
    setSelectedIds(new Set(visibleIds));
  };

  const clearSelection = () => setSelectedIds(new Set());

  const isSelected = (id: string) => selectedIds.has(id);

  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id));

  return {
    selectMode,
    toggleSelectMode,
    selectedIds,
    selectedCount: selectedIds.size,
    toggleOne,
    selectAllVisible,
    clearSelection,
    isSelected,
    allVisibleSelected
  };
}

interface AppointmentHistoryToolbarProps {
  appointments: Appointment[];
  selection: ReturnType<typeof useAppointmentSelection>;
  onDeleteIds: (ids: string[]) => Promise<void>;
  emptyMessage?: string;
}

export function AppointmentHistoryToolbar({
  appointments,
  selection,
  onDeleteIds,
  emptyMessage = 'No appointments to manage.'
}: AppointmentHistoryToolbarProps) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  const cancelledIds = useMemo(
    () => appointments.filter((a) => a.status === 'cancelled').map((a) => a.id),
    [appointments]
  );

  const runDelete = async (ids: string[], label: string) => {
    if (ids.length === 0) return;
    const ok = window.confirm(
      `Permanently delete ${ids.length} appointment${ids.length === 1 ? '' : 's'} (${label})? This cannot be undone.`
    );
    if (!ok) return;
    setDeleting(true);
    setError('');
    try {
      await onDeleteIds(ids);
      selection.clearSelection();
      if (!selection.selectMode) setSelectModeOff(selection);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete appointments.');
    } finally {
      setDeleting(false);
    }
  };

  const setSelectModeOff = (sel: typeof selection) => {
    if (sel.selectMode) sel.toggleSelectMode();
  };

  const deleteSelected = () =>
    runDelete(Array.from(selection.selectedIds), 'selected');

  const deleteAllCancelled = () => runDelete(cancelledIds, 'cancelled');

  const deleteAllVisible = () =>
    runDelete(
      appointments.map((a) => a.id),
      'all shown'
    );

  if (appointments.length === 0) {
    return (
      <p className="text-sm text-gray-500 py-2">{emptyMessage}</p>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2">
        <button
          type="button"
          disabled={deleting}
          onClick={selection.toggleSelectMode}
          className={`inline-flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-lg border transition ${
            selection.selectMode
              ? 'border-amber-500 bg-amber-50 text-amber-900'
              : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
          } disabled:opacity-50`}>
          {selection.selectMode ? (
            <CheckSquareIcon className="h-4 w-4" />
          ) : (
            <SquareIcon className="h-4 w-4" />
          )}
          {selection.selectMode ? 'Done selecting' : 'Select'}
        </button>

        {selection.selectMode && (
          <>
            <button
              type="button"
              disabled={deleting}
              onClick={selection.selectAllVisible}
              className="px-3 py-2 text-sm font-medium rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-50">
              Select all ({appointments.length})
            </button>
            <button
              type="button"
              disabled={deleting || selection.selectedCount === 0}
              onClick={selection.clearSelection}
              className="px-3 py-2 text-sm font-medium rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-50">
              Clear selection
            </button>
            <button
              type="button"
              disabled={deleting || selection.selectedCount === 0}
              onClick={() => void deleteSelected()}
              className="inline-flex items-center gap-1 px-3 py-2 text-sm font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:opacity-50">
              {deleting ? (
                <Loader2Icon className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2Icon className="h-4 w-4" />
              )}
              Delete selected ({selection.selectedCount})
            </button>
          </>
        )}

        {!selection.selectMode && (
          <>
            <button
              type="button"
              disabled={deleting || cancelledIds.length === 0}
              onClick={() => void deleteAllCancelled()}
              className="inline-flex items-center gap-1 px-3 py-2 text-sm font-medium rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 disabled:opacity-50">
              <Trash2Icon className="h-4 w-4" />
              Delete all cancelled ({cancelledIds.length})
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => void deleteAllVisible()}
              className="inline-flex items-center gap-1 px-3 py-2 text-sm font-medium rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-50">
              <Trash2Icon className="h-4 w-4" />
              Delete all shown ({appointments.length})
            </button>
          </>
        )}

        {deleting && (
          <span className="inline-flex items-center gap-1 text-xs text-gray-500">
            <Loader2Icon className="h-3.5 w-3.5 animate-spin" />
            Deleting…
          </span>
        )}
      </div>

      {selection.selectMode && (
        <p className="text-xs text-gray-500">
          Tap each appointment to select it, then delete selected — or use quick actions when not in select mode.
        </p>
      )}

      {error && (
        <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {error}
        </p>
      )}
    </div>
  );
}

interface AppointmentSelectCheckboxProps {
  appointmentId: string;
  selection: ReturnType<typeof useAppointmentSelection>;
  onToggle: () => void;
}

export function AppointmentSelectCheckbox({
  appointmentId,
  selection,
  onToggle
}: AppointmentSelectCheckboxProps) {
  if (!selection.selectMode) return null;
  const checked = selection.isSelected(appointmentId);
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      className="shrink-0 p-1 rounded-md hover:bg-gray-100"
      aria-label={checked ? 'Deselect appointment' : 'Select appointment'}
      aria-pressed={checked}>
      {checked ? (
        <CheckSquareIcon className="h-5 w-5 text-amber-600" />
      ) : (
        <SquareIcon className="h-5 w-5 text-gray-400" />
      )}
    </button>
  );
}
