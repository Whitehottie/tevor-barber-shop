import { useFeedback } from './ActionFeedback';
import { useState } from 'react';
import type { Appointment } from '../data/types';
import { CheckSquareIcon, SquareIcon, Trash2Icon } from 'lucide-react';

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
  onRemoveIds: (ids: string[]) => Promise<void>;
}

export function AppointmentHistoryToolbar({ appointments, selection, onRemoveIds }: AppointmentHistoryToolbarProps) {
  const { confirmAction } = useFeedback();
  const selectedIds = appointments.filter(appointment => selection.isSelected(appointment.id)).map(appointment => appointment.id);
  const cancelledIds = appointments.filter(appointment => appointment.status === 'cancelled').map(appointment => appointment.id);
  const buttonClass = 'inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50';
  const removeClass = 'inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50';

  function confirmRemoval(ids: string[]) {
    if (!ids.length) return;
    const count = `${ids.length} appointment${ids.length === 1 ? '' : 's'}`;
    confirmAction({
      title: 'Remove from your appointment history?',
      message: `Remove ${count} from your history. The barber and shop owner can still view the records.`,
      label: 'Remove from history',
      success: `Removed ${count} from your history.`,
      action: async () => {
        await onRemoveIds(ids);
        selection.clearSelection();
      }
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <button type="button" aria-pressed={selection.selectMode} onClick={selection.toggleSelectMode} className={buttonClass}>
          {selection.selectMode ? <CheckSquareIcon className="h-4 w-4" aria-hidden="true" /> : <SquareIcon className="h-4 w-4" aria-hidden="true" />}
          {selection.selectMode ? 'Done selecting' : 'Select history'}
        </button>
        {selection.selectMode ? (
          <>
            <button type="button" onClick={selection.selectAllVisible} className={buttonClass}>
              Select all ({appointments.length})
            </button>
            <button type="button" disabled={!selectedIds.length} onClick={selection.clearSelection} className={buttonClass}>
              Clear selection
            </button>
            <button type="button" disabled={!selectedIds.length} onClick={() => confirmRemoval(selectedIds)} className={removeClass}>
              <Trash2Icon className="h-4 w-4" aria-hidden="true" />
              Remove selected ({selectedIds.length})
            </button>
          </>
        ) : (
          <>
            <button type="button" disabled={!cancelledIds.length} onClick={() => confirmRemoval(cancelledIds)} className={buttonClass}>
              Remove cancelled ({cancelledIds.length})
            </button>
            <button type="button" onClick={() => confirmRemoval(appointments.map(appointment => appointment.id))} className={removeClass}>
              <Trash2Icon className="h-4 w-4" aria-hidden="true" />
              Remove all history ({appointments.length})
            </button>
          </>
        )}
      </div>
      {selection.selectMode && (
        <p className="text-xs text-gray-500">Select completed or cancelled appointments to remove from your history.</p>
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
