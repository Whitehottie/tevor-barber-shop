import { useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

interface DashboardSectionProps {
  id: string;
  title: string;
  action: ReactNode;
  className?: string;
  children: ReactNode;
}

export function DashboardSection({ id, title, action, className, children }: DashboardSectionProps) {
  const [expanded, setExpanded] = useState(true);
  const headingId = `${id}-heading`;
  const contentId = `${id}-content`;

  return (
    <section className={`admin-panel admin-dashboard-section ${className ?? ''}`}
      aria-labelledby={headingId} data-expanded={expanded}>
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h2 id={headingId}>
          <button type="button" className="admin-section-toggle" aria-expanded={expanded}
            aria-controls={contentId} onClick={() => setExpanded(value => !value)}>
            <ChevronDown aria-hidden="true" size={18} />
            {title}
          </button>
        </h2>
        {action}
      </header>
      <div id={contentId} hidden={!expanded}>{children}</div>
    </section>
  );
}
