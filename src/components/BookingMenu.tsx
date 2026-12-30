import { useRef, type ReactNode } from 'react';
import { Ellipsis } from 'lucide-react';

export function BookingMenu({ client, children }: {
  client: string;
  children: (close: () => void) => ReactNode;
}) {
  const menu = useRef<HTMLDetailsElement>(null);

  function close() {
    if (!menu.current) return;
    menu.current.open = false;
    menu.current.querySelector('summary')?.focus();
  }

  function positionMenu() {
    if (!menu.current?.open) return;
    const rect = menu.current.getBoundingClientRect();
    const height = (menu.current.querySelector('div')?.offsetHeight ?? 0) + 10;
    menu.current.classList.toggle('opens-up', rect.bottom + height > window.innerHeight && rect.top > height + 60);
  }

  return (
    <details className="booking-menu" ref={menu} onToggle={positionMenu} onKeyDown={event => {
      if (event.key === 'Escape' && menu.current?.open) {
        event.stopPropagation();
        close();
      }
    }}>
      <summary aria-label={`More actions for ${client}`}><Ellipsis aria-hidden="true" /></summary>
      <div>{children(close)}</div>
    </details>
  );
}
