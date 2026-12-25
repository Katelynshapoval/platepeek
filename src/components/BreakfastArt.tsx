import type { ReactNode } from 'react';
import { t } from '../lib/i18n';

// The drawing on the first screen: soft colour shapes with thin lines that sit a little beside them.
export function BreakfastArt({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 390 300"
      role="img"
      aria-label={t('Drawing of pancakes with a strawberry, orange juice and a cup of coffee')}
      className={className}
    >
      <circle cx="195" cy="158" r="124" className="fill-leaf" />

      {/* Orange juice with a straw and a slice of orange */}
      <Shapes>
        <path d="M43 201h54l-5 61H48z" className="fill-honey" />
        <circle cx="94" cy="176" r="17" className="fill-coral" />
      </Shapes>
      <Lines>
        <path d="M40 178l7 84h46l7-84z" />
        <path d="M43 203c9-6 17 5 27 0s18 4 28-1" />
        <path d="M66 236l-11-88-15-7" />
        <circle cx="96" cy="174" r="17" className="fill-leaf" />
        <path d="M96 163v22M86.5 168.5l19 11M105.5 168.5l-19 11" />
      </Lines>

      {/* Pancakes with syrup and fruit */}
      <Shapes>
        <ellipse cx="195" cy="264" rx="106" ry="12" className="fill-milk" />
        <rect x="117" y="226" width="160" height="30" rx="15" className="fill-honey" />
        <rect x="124" y="196" width="150" height="30" rx="15" className="fill-peach" />
        <rect x="117" y="166" width="156" height="30" rx="15" className="fill-honey" />
        <path d={SYRUP} className="fill-coral" />
        <path d={STRAWBERRY} className="fill-tomato" />
        <circle cx="228" cy="142" r="12" className="fill-green" />
      </Shapes>
      <Lines>
        <path d="M89 262h212c-8 9-24 13-44 13H133c-20 0-36-4-44-13z" />
        <path d="M250 232h12a15 15 0 0 1 0 30H132a15 15 0 0 1 0-30h84" />
        <path d="M146 202h112a15 15 0 0 1 0 30H136a15 15 0 0 1-8-27" />
        <path d="M262 174a15 15 0 0 1-4 28H132a15 15 0 0 1-4-28" />
        <path d={SYRUP} />
        <path d={STRAWBERRY} />
        <path d="M172 113c7 5 12 4 17-1 5 5 11 6 18 1M189 112c0-6 2-10 7-13" />
        <path d="M180 128v3M190 135v3M199 126v3" />
        <circle cx="228" cy="142" r="12" />
        <path d="M225 138l6 6M231 138l-6 6" />
      </Lines>

      {/* A cup of coffee */}
      <Shapes>
        <path d={CUP} className="fill-coral" />
      </Shapes>
      <Lines>
        <path d={CUP} />
        <path d="M356 214h6a12 12 0 0 1 0 24h-9M292 268h70" />
        <path className="steam" d="M318 188c-7-8 7-14 0-24" />
        <path className="steam steam-late" d="M335 188c-7-8 7-14 0-24" />
      </Lines>
    </svg>
  );
}

// These shapes are used twice: once as a colour and once as a line.
const SYRUP =
  'M126 180c0-16 20-24 69-24s69 8 69 24v8a8 8 0 0 1-16 0v-3a7 7 0 0 0-14 0v24a8 8 0 0 1-16 0v-20a7 7 0 0 0-14 0v4a8 8 0 0 1-16 0v-2a7 7 0 0 0-14 0v20a8 8 0 0 1-16 0v-24a7 7 0 0 0-14 0v2a9 9 0 0 1-18-1z';
const STRAWBERRY = 'M189 158c-16-7-27-24-24-37 3-11 16-11 24-5 8-6 21-6 24 5 3 13-8 30-24 37z';
const CUP = 'M298 204h58v26a32 32 0 0 1-32 32h-2a24 24 0 0 1-24-24z';

// The colours are moved a little, so they never fit the lines exactly.
function Shapes({ children }: { children: ReactNode }) {
  return <g transform="translate(-6 5)">{children}</g>;
}

function Lines({ children }: { children: ReactNode }) {
  return (
    <g className="fill-none stroke-ink stroke-2" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </g>
  );
}
