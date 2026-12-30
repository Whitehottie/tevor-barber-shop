import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarDays, Clock, Download, Ticket, X } from 'lucide-react';
import { useApp } from '../../data/store';
import { formatQueueNumber, needsBarberConfirmation } from '../../lib/appointmentStatus';
import { formatDisplayDate } from '../../lib/bookingConstants';
import { bookingTime } from '../admin/dashboardUtils';
import { AppointmentDialog, BookingStatus } from './AppointmentDialogs';
import './myAppointments.css';

export function ReceiptButton({ id, label = 'View receipt', className }: {
  id: string;
  label?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}
        className={className ?? 'inline-flex min-h-8 items-center gap-1.5 text-sm font-semibold text-amber-800 hover:underline'}>
        <Ticket size={15} aria-hidden="true" /> {label}
      </button>
      {open && <BookingReceipt id={id} close={() => setOpen(false)} />}
    </>
  );
}

export function BookingReceipt({ id, close }: { id: string; close: () => void }) {
  const { currentUser, appointments, barbers, services } = useApp();
  const contentRef = useRef<HTMLDivElement>(null);
  const [savingImage, setSavingImage] = useState(false);
  const [saveError, setSaveError] = useState('');
  const appointment = appointments.find(item =>
    item.id === id && item.ownerId === currentUser?.id && !item.hiddenFromClient
  );
  if (!appointment || !currentUser) return null;

  const { status, date, time, serviceId, barberId, queueNumber } = appointment;
  const service = services.find(item => item.id === serviceId);
  const barber = barbers.find(item => item.id === barberId);
  const message = needsBarberConfirmation(status)
    ? 'Request received. Wait for your barber to confirm before visiting.'
    : status === 'confirmed' ? 'Show this receipt to your barber when you arrive.'
    : status === 'checked-in' ? 'You’re checked in for this appointment.'
    : status === 'completed' ? 'This appointment has been completed.'
    : 'This appointment was cancelled. This receipt is no longer valid for check-in.';

  async function saveAsPng() {
    const content = contentRef.current;
    if (!content || savingImage) return;

    setSavingImage(true);
    setSaveError('');
    try {
      const { default: html2canvas } = await import('html2canvas');
      const canvas = await html2canvas(content, {
        backgroundColor: '#ffffff',
        scale: Math.max(window.devicePixelRatio, 2),
        useCORS: true,
        onclone: clonedDocument => {
          clonedDocument.querySelectorAll('[data-receipt-export-control]').forEach(element => element.remove());
        }
      });
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(image => {
          if (image) resolve(image);
          else reject(new Error('The browser could not encode the receipt as PNG.'));
        }, 'image/png');
      });
      const link = document.createElement('a');
      const queue = formatQueueNumber(queueNumber);
      const filename = queue === '—' ? id : queue.toLowerCase();
      const imageUrl = URL.createObjectURL(blob);
      link.download = `tevor-booking-receipt-${filename}.png`;
      link.href = imageUrl;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(imageUrl), 1000);
    } catch (error) {
      console.error('Failed to save booking receipt as PNG:', error);
      setSaveError('Could not save the receipt as PNG. Please try again.');
    } finally {
      setSavingImage(false);
    }
  }

  return createPortal(
    <AppointmentDialog title="Booking receipt" close={close} contentRef={contentRef} header={
      <header className="sticky top-0 z-10 flex items-center gap-3 bg-[#191718] py-4 pl-4 pr-2 text-white sm:pl-6 sm:pr-4">
        <img src="/tevor-logo.png" alt="" className="h-11 w-11 shrink-0 rounded-full" />
        <div>
          <h2 className="text-[1.0625rem] font-bold leading-[1.35] tracking-[-0.02em] min-[761px]:text-lg">Tevor’s BarberShop</h2>
          <p className="mt-0.5 text-xs font-semibold uppercase tracking-[0.14em] text-amber-400">Booking receipt</p>
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <Ticket className="hidden text-amber-400 min-[400px]:block print:block" size={24} aria-hidden="true" />
          <button type="button" onClick={close} aria-label="Close" data-receipt-export-control
            className="grid h-10 w-10 place-items-center rounded-lg text-white hover:bg-white/10">
            <X size={20} aria-hidden="true" />
          </button>
        </div>
      </header>
    }>
      <article className="booking-receipt">
        <div className="space-y-4 p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-slate-600">Queue number</p>
              <p
                className="mt-0.5 select-all font-mono text-2xl font-bold tracking-wider text-slate-950 tabular-nums"
                title={queueNumber ? undefined : 'Queue number not assigned yet'}
              >
                {formatQueueNumber(queueNumber)}
              </p>
            </div>
            <BookingStatus status={status} />
          </div>
          <dl className="flex flex-wrap gap-x-6 gap-y-3 rounded-lg bg-amber-50 px-4 py-3 text-amber-950">
            <div className="grow">
              <dt className="flex items-center gap-1.5 text-xs"><CalendarDays size={15} aria-hidden="true" />Date</dt>
              <dd className="mt-1 font-bold"><time dateTime={date}>{formatDisplayDate(date)}</time></dd>
            </div>
            <div className="grow">
              <dt className="flex items-center gap-1.5 text-xs"><Clock size={15} aria-hidden="true" />Time</dt>
              <dd className="mt-1 font-bold">{bookingTime(time)}</dd>
            </div>
          </dl>
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2.5 [&>dd]:text-right [&>dd]:font-semibold [&>dt]:text-slate-600">
            <dt>Client</dt><dd>{currentUser.name}</dd>
            <dt>Barber</dt><dd>{barber?.name || 'Barber unavailable'}</dd>
            <dt>Service</dt><dd>{service?.name || 'Service unavailable'}</dd>
            {service && <>
              <dt>Duration</dt><dd>{service.duration} min</dd>
              <dt>Service price</dt><dd>₱{service.price.toLocaleString('en-PH')}</dd>
            </>}
          </dl>
        </div>
        <footer className="border-t border-dashed border-slate-300 px-4 py-4 text-center sm:px-6">
          <p className="font-medium" role="status">{message}</p>
          <p className="mt-1 text-xs text-slate-500">This receipt does not confirm payment.</p>
          {saveError && <p className="mt-3 text-sm text-red-700" role="alert">{saveError}</p>}
          <button type="button" onClick={() => void saveAsPng()} disabled={savingImage}
            data-receipt-export-control
            className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-amber-400 px-4 font-semibold hover:bg-amber-500 disabled:cursor-wait disabled:opacity-70">
            <Download size={17} aria-hidden="true" /> {savingImage ? 'Saving PNG…' : 'Save as PNG'}
          </button>
        </footer>
      </article>
    </AppointmentDialog>,
    document.body
  );
}
