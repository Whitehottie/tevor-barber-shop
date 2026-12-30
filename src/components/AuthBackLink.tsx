import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

export function AuthBackLink({ to, children }: { to: string; children: string }) {
  return (
    <Link to={to}
      className="mb-2 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-slate-700 transition-colors hover:text-[#925200] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500 sm:min-h-10">
      <ArrowLeft size={17} aria-hidden="true" />
      {children}
    </Link>
  );
}
