import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import type { Appointment } from '../../data/types';
import { AppointmentDetailsCard } from './AppointmentDetail';

export function AppointmentDetailsDialog({ appointment, close }: { appointment: Appointment; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    return () => element.close();
  }, []);

  function dismiss() {
    dialog.current?.close();
    close();
  }

  return (
    <dialog ref={dialog} aria-labelledby="appointment-dialog-title"
      className="admin-panel fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-4xl overflow-auto p-0 text-slate-900 backdrop:bg-slate-950/50 lg:left-[var(--sidebar-width)] lg:w-[calc(100%-var(--sidebar-width)-3rem)]"
      onCancel={event => { event.preventDefault(); dismiss(); }}
      onClick={event => { if (event.target === event.currentTarget) dismiss(); }}>
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-2 sm:px-5">
        <h2 id="appointment-dialog-title">Appointment Details</h2>
        <button type="button" aria-label="Close appointment details" onClick={dismiss}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-lg text-slate-600 hover:bg-slate-100">
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      <AppointmentDetailsCard appointment={appointment} onAction={dismiss} />
    </dialog>
  );
}
