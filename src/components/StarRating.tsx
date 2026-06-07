import { StarIcon } from 'lucide-react';

interface StarRatingProps {
  value: number;
  max?: number;
  size?: 'sm' | 'md' | 'lg';
  interactive?: boolean;
  onChange?: (rating: number) => void;
}

const sizeClass = {
  sm: 'h-4 w-4',
  md: 'h-5 w-5',
  lg: 'h-7 w-7'
};

export function StarRating({
  value,
  max = 5,
  size = 'md',
  interactive = false,
  onChange
}: StarRatingProps) {
  const stars = Array.from({ length: max }, (_, i) => i + 1);
  const icon = sizeClass[size];

  return (
    <div className="inline-flex items-center gap-0.5" role={interactive ? 'group' : undefined}>
      {stars.map((star) => {
        const filled = star <= Math.round(value);
        const partial = !filled && star - value < 1 && star - value > 0;
        const active = star <= value;

        if (interactive) {
          return (
            <button
              key={star}
              type="button"
              onClick={() => onChange?.(star)}
              className="p-0.5 rounded focus:outline-none focus:ring-2 focus:ring-amber-400"
              aria-label={`${star} star${star === 1 ? '' : 's'}`}>
              <StarIcon
                className={`${icon} transition ${
                  active ? 'text-amber-400 fill-amber-400' : 'text-stone-500 hover:text-amber-300'
                }`}
              />
            </button>
          );
        }

        return (
          <StarIcon
            key={star}
            className={`${icon} ${
              filled || partial
                ? 'text-amber-400 fill-amber-400'
                : 'text-stone-600'
            }`}
          />
        );
      })}
    </div>
  );
}
