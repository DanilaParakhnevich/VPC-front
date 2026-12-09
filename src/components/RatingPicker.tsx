import { useState } from 'react';

interface RatingPickerProps {
  average: number | null;
  count: number;
  mine: number | null;
  onRate: (score: number) => void;
  busy?: boolean;
}

export function RatingPicker({ average, count, mine, onRate, busy = false }: RatingPickerProps) {
  const [hover, setHover] = useState<number | null>(null);
  const active = hover ?? mine ?? 0;

  return (
    <div className="rating">
      <div className="rating-summary">
        <span className="rating-average">{average !== null ? average.toFixed(1) : '—'}</span>
        <span className="rating-count">
          {count === 0 ? 'No ratings yet' : `${count} ${count === 1 ? 'rating' : 'ratings'}`}
        </span>
      </div>
      <div
        className="rating-scale"
        role="radiogroup"
        aria-label="Your rating"
        onMouseLeave={() => setHover(null)}
      >
        {Array.from({ length: 10 }, (_, index) => index + 1).map((score) => (
          <button
            key={score}
            type="button"
            role="radio"
            aria-checked={mine === score}
            aria-label={`Rate ${score} out of 10`}
            className={`rating-step${score <= active ? ' is-lit' : ''}${mine === score ? ' is-mine' : ''}`}
            disabled={busy}
            onMouseEnter={() => setHover(score)}
            onFocus={() => setHover(score)}
            onBlur={() => setHover(null)}
            onClick={() => onRate(score)}
          >
            {score}
          </button>
        ))}
      </div>
      <p className="rating-hint">
        {mine !== null ? `You rated this ${mine}/10. Click another score to change it.` : 'Click a score to rate.'}
      </p>
    </div>
  );
}
