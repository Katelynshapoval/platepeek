import { isCalm } from './motion';

// How long a slide takes at most. Until then, the position on the screen is not the final one.
const SLIDE = 600;
const aims = new WeakMap<Element, { index: number; at: number }>();

// Slides a strip one step on, and from the last one back to the first. A second tap during a slide
// counts from where that slide will end, so no tap gets lost.
export function showNext(strip: HTMLElement, step: number, total: number) {
  const aim = aims.get(strip);
  const now = performance.now();
  const index = aim && now - aim.at < SLIDE ? aim.index : Math.round(strip.scrollLeft / step);
  const next = index + 1 >= total ? 0 : index + 1;
  aims.set(strip, { index: next, at: now });
  strip.scrollTo({ left: next * step, behavior: isCalm() ? 'auto' : 'smooth' });
}
