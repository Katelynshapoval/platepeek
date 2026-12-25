import { FILL, type Tone } from './tones';
import { t } from '../lib/i18n';

const WAVES = [
  'M0 44V22C14 8 34 6 48 18s28 16 44 4 40-18 62 0 30 18 48 6 26-14 44-4 34 20 56 4 42-16 56-2 22 6 32-4V44Z',
  'M0 44V28C10 12 30 8 46 16s22 18 42 12 28-22 52-14 28 20 46 14 36-18 58-6 24 14 44 4 30-16 50-6 30 14 52 2V44Z',
] as const;

// The icing edge. It sits at the bottom of a coloured part, in the colour of the next one.
export function Wave({ tone, shape = 0 }: { tone: Tone; shape?: 0 | 1 }) {
  return (
    <svg
      viewBox="0 0 390 44"
      preserveAspectRatio="none"
      className={`pointer-events-none absolute inset-x-0 -bottom-px block h-11 w-full ${FILL[tone]}`}
      aria-hidden="true"
    >
      <path d={WAVES[shape]} />
    </svg>
  );
}

const PETALS = [
  [12, 6],
  [17.71, 10.15],
  [15.53, 16.85],
  [8.47, 16.85],
  [6.29, 10.15],
] as const;

type FlowerColor = 'cream' | 'peach' | 'sage' | 'milk';

const PETAL_COLORS: Record<FlowerColor, string> = {
  cream: 'fill-cream',
  peach: 'fill-peach',
  sage: 'fill-sage',
  milk: 'fill-milk',
};

export function Flower({ color, className = '' }: { color: FlowerColor; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`pointer-events-none size-8 ${PETAL_COLORS[color]} ${className}`}
      aria-hidden="true"
    >
      {PETALS.map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r="4.6" />
      ))}
      <circle cx="12" cy="12" r="3" className="fill-honey" />
    </svg>
  );
}

const LINES = ['w-23', 'w-18', 'w-26', 'w-16', 'w-22', 'w-24'] as const;

// The drawn paper menu. It is a picture, so its size does not follow the text size.
export function PaperMenu({ small = false }: { small?: boolean }) {
  return (
    <div
      className={`flex flex-col rounded-md bg-milk ${small ? 'h-[116px] w-[96px] gap-[7px] px-2.5 py-3' : 'h-[230px] w-[190px] gap-3.5 px-5 py-5.5'}`}
      aria-hidden="true"
    >
      <span className={`text-center script ${small ? 'text-[11px]' : 'text-[22px]'}`}>
        {t('Menu')}
      </span>
      {LINES.map((width) => (
        <span key={width} className="flex justify-between gap-2">
          <span className={`rounded-full bg-crease ${small ? 'h-1 w-3/5' : `h-[7px] ${width}`}`} />
          <span className={`rounded-full bg-crease ${small ? 'h-1 w-3' : 'h-[7px] w-[22px]'}`} />
        </span>
      ))}
    </div>
  );
}

// The menu while it is being read: a plate peeks over it and looks along the lines.
export function PeekingPlate({ busy }: { busy: boolean }) {
  return (
    <div className="relative" aria-hidden="true">
      <svg
        viewBox="0 0 120 120"
        className={`absolute -top-14 left-1/2 size-30 -translate-x-1/2 ${busy ? 'plate-peek' : 'plate-happy'}`}
      >
        <circle cx="60" cy="60" r="54" className="fill-peach stroke-green stroke-3" />
        <circle cx="60" cy="60" r="40" className="fill-none stroke-coral stroke-3" />
        {busy ? (
          <g className="plate-blink">
            <circle cx="46" cy="36" r="8" className="fill-milk" />
            <circle cx="74" cy="36" r="8" className="fill-milk" />
            <g className="plate-look fill-ink">
              <circle cx="46" cy="38" r="4" />
              <circle cx="74" cy="38" r="4" />
            </g>
          </g>
        ) : (
          <path
            d="M38 39q8-10 16 0M66 39q8-10 16 0"
            className="fill-none stroke-ink stroke-4"
            strokeLinecap="round"
          />
        )}
      </svg>
      <div className="relative">
        <PaperMenu />
        {busy && (
          <span className="absolute inset-x-3 top-14 h-7 paper-shine rounded-full bg-honey/40" />
        )}
      </div>
    </div>
  );
}
