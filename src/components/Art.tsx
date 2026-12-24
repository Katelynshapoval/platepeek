import type { ReactNode } from 'react';

export type ArtName = 'empty' | 'done' | 'crumbs' | 'cover' | 'cup' | 'bowl' | 'stack' | 'phone';

// The two ways of drawing: only a line, or a filled shape with a line around it.
const LINE = 'fill-none stroke-green stroke-7';
const SHAPE = 'fill-milk stroke-green stroke-7';

const plate = (
  <>
    <circle cx="125" cy="125" r="92" className="fill-milk" />
    <circle cx="125" cy="125" r="62" className="fill-none stroke-leaf stroke-5" />
  </>
);

const fork = (transform: string) => (
  <path transform={transform} className={LINE} d="M0 0v28a14 14 0 0 0 28 0V0M14 0v130" />
);

const knife = (transform: string) => (
  <path transform={transform} className={SHAPE} d="M0 130V0c16 10 20 40 16 72H0" />
);

// Each crumb as left, top and size.
const CRUMBS = [
  [104, 118, 7],
  [122, 136, 5],
  [140, 112, 6],
  [150, 138, 4],
  [116, 98, 4],
  [132, 152, 6],
] as const;

// How far each plate in the wobbly stack is moved to the side.
const PLATES = [4, 0, 8, 3, 10, 2, 7];

// One drawing for each empty or problem screen.
const DRAWINGS: Record<ArtName, ReactNode> = {
  empty: (
    <>
      {plate}
      {fork('translate(-6 60)')}
      {knife('translate(232 60)')}
    </>
  ),
  done: (
    <>
      {plate}
      {fork('translate(142 62) rotate(24) scale(.86)')}
      {knife('translate(172 74) rotate(24) scale(.86)')}
    </>
  ),
  crumbs: (
    <>
      {plate}
      {CRUMBS.map(([x, y, r]) => (
        <circle key={x} cx={x} cy={y} r={r} className="fill-coral" />
      ))}
      {fork('translate(-6 60)')}
      {knife('translate(232 60)')}
    </>
  ),
  cover: (
    <>
      <ellipse cx="125" cy="188" rx="118" ry="16" className="fill-milk" />
      <path className={SHAPE} d="M32 178a93 93 0 0 1 186 0Z" />
      <circle cx="125" cy="74" r="11" className="fill-coral stroke-green stroke-7" />
      <path className="fill-none stroke-leaf stroke-8" d="M62 156a66 66 0 0 1 34-44" />
      <path className={LINE} d="M10 192h230" />
    </>
  ),
  cup: (
    <>
      <path className={SHAPE} d="M62 176 76 82h98l14 94Z" />
      <path className={LINE} d="M182 142c34 8 38-44-7-42M76 82h98M28 192h194" />
      <path className="stroke-coral stroke-10" d="M98 140h52" />
    </>
  ),
  bowl: (
    <>
      <path className={SHAPE} d="M30 112h190c0 52-36 84-70 84h-50c-34 0-70-32-70-84Z" />
      <path className="stroke-coral stroke-9" d="M46 140h158" />
      <path className={LINE} d="m124 108 76-70M142 108l84-56" />
    </>
  ),
  stack: PLATES.map((offset, index) => (
    <path
      key={offset}
      className={`stroke-green stroke-6 ${index % 2 ? 'fill-cream' : 'fill-milk'}`}
      d={`M${34 + offset} ${196 - index * 22}h170c-4 14-20 18-34 18h-102c-14 0-30-4-34-18Z`}
    />
  )),
  phone: (
    <>
      <rect x="72" y="22" width="106" height="192" rx="22" className={SHAPE} />
      <path
        className="fill-coral"
        d="M79 92c14-12 26-12 36 0s24 10 32 0 16-10 24-4v101a18 18 0 0 1-18 18H97a18 18 0 0 1-18-18Z"
      />
      <circle cx="125" cy="148" r="22" className="fill-milk" />
      <circle cx="125" cy="148" r="12" className="fill-none stroke-leaf stroke-4" />
    </>
  ),
};

// Only decoration, so screen readers skip it. The text below says the same.
export function Art({ name }: { name: ArtName }) {
  return (
    <svg
      viewBox="0 0 250 250"
      className="mx-auto block size-[250px] overflow-visible"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {DRAWINGS[name]}
    </svg>
  );
}
