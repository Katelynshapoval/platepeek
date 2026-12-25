import { useRef } from 'react';
import type { Dish } from '../data/db';
import { go } from '../lib/navigation';
import { openDishPhotos } from '../lib/dish-photos';
import { showNext } from '../lib/show-next';
import { PILL, RoundButton } from './Button';
import { Photo, PhotoLabel, Waiting } from './Photo';
import { t } from '../lib/i18n';

// Never higher than about half the screen, so the name stays visible.
const HEIGHT = 'h-92 max-h-[55dvh] w-full';

type Props = {
  dish: Dish;
  waiting: boolean;
  // Which photo is on the screen.
  at: number;
  onAt: (index: number) => void;
  // Where the photo on the screen came from, in one or two words.
  source?: string;
};

// The photos, to swipe through or to step through with a button.
export function PhotoStrip({ dish, waiting, at, onAt, source }: Props) {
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

  const next = () => strip.current && showNext(strip.current, strip.current.clientWidth, total);

  return (
    <>
      <div
        ref={strip}
        tabIndex={0}
        role="group"
        aria-label={t('Photos of this dish')}
        data-photo={dish.id}
        onScroll={({ currentTarget }) =>
          onAt(Math.round(currentTarget.scrollLeft / currentTarget.clientWidth))
        }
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
          </div>
        ))}
      </div>
      {(source || total > 1) && (
        <PhotoLabel className="absolute bottom-15 left-5 flex gap-2 tabular-nums">
          {source && <span>{source}</span>}
          {total > 1 && (
            <span className="font-normal">
              {t('{n} of {total}', { n: Math.min(at, total - 1) + 1, total })}
            </span>
          )}
        </PhotoLabel>
      )}
      {total > 1 && (
        <RoundButton
          icon="next"
          label={t('Next photo')}
          className="absolute right-3.5 bottom-15 z-1"
          onClick={next}
        />
      )}
    </>
  );
}
