import { useRef } from 'react';
import type { Dish } from '../data/db';
import { go } from '../lib/navigation';
import { PILL, RoundButton } from './Button';
import { Photo, PhotoLabel, Waiting } from './Photo';

// Never higher than about half the screen, so the name stays visible.
const HEIGHT = 'h-92 max-h-[55dvh] w-full';

// The photos, to swipe through or to step through with a button.
export function PhotoStrip({ dish, waiting }: { dish: Dish; waiting: boolean }) {
  const strip = useRef<HTMLDivElement>(null);
  const total = dish.photoIds.length;

  // Nothing yet, but the search is still running.
  if (!total && waiting) return <Waiting className={HEIGHT} />;
  if (!total)
    return (
      <div className={`flex flex-col items-center justify-center gap-3 bg-leaf ${HEIGHT}`}>
        No photo yet
        <button type="button" className={PILL} onClick={() => go(`/dish/${dish.id}/photos`)}>
          Find a photo
        </button>
      </div>
    );

  // Moves one photo on, and from the last one back to the first.
  const showNext = () => {
    const element = strip.current;
    if (!element) return;
    const next = Math.round(element.scrollLeft / element.clientWidth) + 1;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    element.scrollTo({
      left: next >= total ? 0 : next * element.clientWidth,
      behavior: calm ? 'auto' : 'smooth',
    });
  };

  return (
    <>
      <div
        ref={strip}
        tabIndex={0}
        role="group"
        aria-label="Photos of this dish"
        className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto"
      >
        {dish.photoIds.map((id, index) => (
          <div key={id} className="relative w-full shrink-0 snap-start">
            <Photo id={id} alt={`${dish.name}, photo ${index + 1}`} className={HEIGHT} />
            {total > 1 && (
              <PhotoLabel className="bottom-14 left-5">
                Photo {index + 1} of {total}
              </PhotoLabel>
            )}
          </div>
        ))}
      </div>
      {total > 1 && (
        <RoundButton
          icon="next"
          label="Next photo"
          className="absolute right-3.5 bottom-15 z-1"
          onClick={showNext}
        />
      )}
    </>
  );
}
