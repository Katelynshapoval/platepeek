export type Tone = 'sage' | 'peach' | 'cream' | 'leaf';

// Complete class names, because Tailwind cannot find names that are put together from parts.
export const BACKGROUND: Record<Tone, string> = {
  sage: 'bg-sage',
  peach: 'bg-peach',
  cream: 'bg-cream',
  leaf: 'bg-leaf',
};

export const FILL: Record<Tone, string> = {
  sage: 'fill-sage',
  peach: 'fill-peach',
  cream: 'fill-cream',
  leaf: 'fill-leaf',
};

// Titles are green on cream and dark on the stronger colours.
export const titleColor = (tone: Tone) => (tone === 'cream' ? 'text-green' : 'text-ink');
