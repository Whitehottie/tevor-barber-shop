import { useState, type ComponentPropsWithoutRef } from 'react';
import { Eye, EyeOff } from 'lucide-react';

type PasswordInputProps = Omit<ComponentPropsWithoutRef<'input'>, 'type'> & {
  id: string;
  visibilityLabel?: string;
};

export function PasswordInput({ id, visibilityLabel = 'password', className = 'py-3', ...props }: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;

  return (
    <div className="relative">
      <input
        {...props}
        id={id}
        type={visible ? 'text' : 'password'}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        className={`password-input w-full rounded-lg border border-gray-300 pl-4 pr-12 ${className}`}
      />
      <button
        type="button"
        aria-label={`${visible ? 'Hide' : 'Show'} ${visibilityLabel}`}
        aria-controls={id}
        disabled={props.disabled}
        onClick={() => setVisible(value => !value)}
        className="absolute inset-y-0 right-0.5 flex w-10 items-center justify-center rounded-md text-slate-500 hover:text-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-500"
      >
        <Icon size={18} aria-hidden="true" />
      </button>
    </div>
  );
}
