import { useRef } from 'react';
import type { Dish } from '../data/db';
import { go } from '../lib/navigation';
import { usePhotoSource } from '../lib/photo-source';
import { openDishPhotos } from '../lib/dish-photos';
import { isCalm } from '../lib/motion';
import { PILL, RoundButton } from './Button';
import { Photo, PhotoLabel, Waiting } from './Photo';
import { t } from '../lib/i18n';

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
        {t('No photo yet')}
        <button type="button" className={PILL} onClick={() => go(`/dish/${dish.id}/photos`)}>
          {t('Find a photo')}
        </button>
      </div>
    );

  // Moves one photo on, and from the last one back to the first.
  const showNext = () => {
    const element = strip.current;
    if (!element) return;
    const next = Math.round(element.scrollLeft / element.clientWidth) + 1;
    element.scrollTo({
      left: next >= total ? 0 : next * element.clientWidth,
      behavior: isCalm() ? 'auto' : 'smooth',
    });
  };

  return (
    <>
      <div
        ref={strip}
        tabIndex={0}
        role="group"
        aria-label={t('Photos of this dish')}
        data-photo={dish.id}
        className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto"
      >
        {dish.photoIds.map((id, index) => (
          <div key={id} className="relative w-full shrink-0 snap-start">
            <button
              type="button"
              aria-label={t('Open photo {n}', { n: index + 1 })}
              className="block w-full"
              onClick={() => openDishPhotos(dish, index)}
            >
              <Photo
                id={id}
                alt={t('{name}, photo {n}', { name: dish.name, n: index + 1 })}
                className={HEIGHT}
              />
            </button>
            <PhotoInfo
              id={id}
              place={total > 1 ? t('Photo {n} of {total}', { n: index + 1, total }) : ''}
            />
          </div>
        ))}
      </div>
      {total > 1 && (
        <RoundButton
          icon="next"
          label={t('Next photo')}
          className="absolute right-3.5 bottom-15 z-1"
          onClick={showNext}
        />
      )}
    </>
  );
}

// One small label with the number of the photo, where it came from, and a warning if it is not sure.
function PhotoInfo({ id, place }: { id: string; place: string }) {
  const source = usePhotoSource(id);
  if (!place && !source) return null;
  return (
    <PhotoLabel className="absolute bottom-14 left-5 flex max-w-[calc(100%-6.5rem)] flex-wrap gap-x-2 rounded-2xl!">
      {place && <span>{place}</span>}
      {source && <span className="font-normal">{source.name}</span>}
      {source?.doubt && <span className="w-full font-normal">{source.doubt}</span>}
    </PhotoLabel>
  );
}
