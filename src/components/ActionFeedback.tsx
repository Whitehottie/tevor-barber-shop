import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { CircleAlert, CircleCheck, LoaderCircle, TriangleAlert, X } from 'lucide-react';

type Action = () => Promise<unknown>;
type Confirmation = {
  title: string;
  message: string;
  label: string;
  cancelLabel?: string;
  action: Action;
  success: string;
};
type Notice = { kind: 'success' | 'error'; message: string };
type Feedback = {
  success: (message: string) => void;
  error: (message: string) => void;
  run: (action: Action, message: string) => Promise<boolean>;
  confirmAction: (request: Confirmation) => void;
};

const FeedbackContext = createContext<Feedback | null>(null);

export function useFeedback() {
  const feedback = useContext(FeedbackContext);
  if (!feedback) throw new Error('ActionFeedback is missing.');
  return feedback;
}

export function ActionFeedback({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [request, setRequest] = useState<Confirmation | null>(null);
  const [busy, setBusy] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const { key } = useLocation();

  const feedback = useMemo<Feedback>(() => {
    const success = (message: string) => setNotice({ kind: 'success', message });
    const error = (message: string) => setNotice({ kind: 'error', message });
    return {
      success, error,
      confirmAction(request) {
        setNotice(null);
        setRequest(request);
      },
      async run(action, message) {
        try {
          await action();
          success(message);
          return true;
        } catch (err) {
          error(err instanceof Error && err.message ? err.message : 'Could not complete this action. Please try again.');
          return false;
        }
      }
    };
  }, []);

  useEffect(() => { setRequest(null); }, [key]);
  useEffect(() => {
    const element = dialog.current;
    if (!element || !request) return;
    element.showModal();
    return () => element.close();
  }, [request]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), notice.kind === 'error' ? 8000 : 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  async function accept() {
    if (!request || busy) return;
    setBusy(true);
    await feedback.run(request.action, request.success);
    setBusy(false);
    setRequest(null);
  }

  return (
    <FeedbackContext.Provider value={feedback}>
      {children}
      <dialog ref={dialog} aria-labelledby="action-title" aria-describedby="action-message"
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl bg-white p-0 text-slate-950 shadow-2xl backdrop:bg-slate-950/50 backdrop:backdrop-blur-sm"
        onCancel={event => { event.preventDefault(); if (!busy) setRequest(null); }}
        onClick={event => { if (!busy && event.target === event.currentTarget) setRequest(null); }}>
        {request && (
          <div className="p-6">
            <div className="mb-4 grid h-12 w-12 place-items-center rounded-full bg-red-50 text-red-600">
              <TriangleAlert aria-hidden="true" />
            </div>
            <h2 id="action-title" className="text-xl font-bold tracking-tight">{request.title}</h2>
            <p id="action-message" className="mt-2 break-words text-sm leading-6 text-slate-600">{request.message}</p>
            <div className="mt-6 flex flex-wrap justify-end gap-3 text-sm font-semibold">
              <button type="button" disabled={busy} onClick={() => setRequest(null)}
                className="min-h-11 rounded-lg border border-slate-300 px-4 hover:bg-slate-50 focus-visible:outline-amber-500 disabled:opacity-60">
                {request.cancelLabel ?? 'Cancel'}
              </button>
              <button type="button" disabled={busy} onClick={accept}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-red-600 px-4 text-white hover:bg-red-700 focus-visible:outline-red-600 disabled:opacity-70">
                {busy && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}
                {busy ? 'Working…' : request.label}
              </button>
            </div>
          </div>
        )}
      </dialog>
      {notice && (
        <div className="fixed inset-x-4 top-4 z-[100] mx-auto flex max-w-md items-center gap-3 rounded-xl border border-slate-200 bg-white py-3 pl-4 pr-2 text-sm font-medium text-slate-900 shadow-xl">
          {notice.kind === 'error'
            ? <CircleAlert className="shrink-0 text-red-600" aria-hidden="true" />
            : <CircleCheck className="shrink-0 text-emerald-600" aria-hidden="true" />}
          <p role={notice.kind === 'error' ? 'alert' : 'status'} className="min-w-0 flex-1 break-words">{notice.message}</p>
          <button type="button" aria-label="Dismiss notification" onClick={() => setNotice(null)}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
      )}
    </FeedbackContext.Provider>
  );
}
