import { useEffect, useRef, type ReactNode } from 'react';
import type { Dish } from '../data/db';
import { saveDish } from '../data/menus';
import { priceLabel } from '../lib/text';
import { go, useOnline } from '../lib/navigation';
import { wantPhotos } from '../lib/photos';
import { Icon } from './Icon';
import { Photo, Waiting } from './Photo';

// Asks for photos once the dish is on the screen, or about to be.
export function usePhotosInView(dish: Dish) {
  const ref = useRef<HTMLDivElement>(null);
  const online = useOnline();
  const waiting = dish.photoState === 'waiting' && online;
  useEffect(() => {
    if (!waiting || !ref.current) return;
    const watcher = new IntersectionObserver(
      ([entry]) => entry?.isIntersecting && wantPhotos(dish.id),
      { rootMargin: '300px' },
    );
    watcher.observe(ref.current);
    return () => watcher.disconnect();
  }, [waiting, dish.id]);
  return ref;
}

// The photo of a dish in a list, or what to show while there is none.
export function DishPicture({ dish, className }: { dish: Dish; className: string }) {
  const online = useOnline();
  if (dish.photoIds[0]) return <Photo id={dish.photoIds[0]} alt="" className={className} />;
  if (dish.photoState === 'waiting' && online) return <Waiting className={className} />;
  return (
    <span className={`flex items-center justify-center bg-leaf text-center text-sm ${className}`}>
      No photo yet
    </span>
  );
}

export function HeartButton({ dish }: { dish: Dish }) {
  return (
    <button
      type="button"
      aria-label={`Save ${dish.name}`}
      aria-pressed={dish.saved === 1}
      onClick={() => void saveDish(dish.id, !dish.saved)}
      className={`flex size-11.5 shrink-0 press items-center justify-center ${dish.saved ? 'text-tomato' : ''}`}
    >
      <Icon name="heart" filled={dish.saved === 1} />
    </button>
  );
}

type Props = { dish: Dish; detail?: ReactNode };

export function DishRow({ dish, detail }: Props) {
  const ref = usePhotosInView(dish);
  const online = useOnline();
  const searching = dish.photoState === 'waiting' && online;
  const hasPhoto = dish.photoIds.length > 0;
  const missing = !hasPhoto && !searching;
  return (
    <div ref={ref} className="flex items-center gap-3.5 rounded-card bg-milk py-2 pr-1.5 pl-2">
      <button
        type="button"
        onClick={() => go(missing ? `/dish/${dish.id}/photos` : `/dish/${dish.id}`)}
        className="flex min-w-0 flex-1 press items-center gap-3.5 text-left"
      >
        <DishPicture dish={dish} className="h-[96px] w-[116px] shrink-0 rounded-button" />
        <span className="min-w-0 flex-1">
          <span className="block font-extrabold wrap-break-word">{dish.name}</span>
          {detail && <span className="block">{detail}</span>}
          <span className="block tabular-nums">{priceLabel(dish)}</span>
          {!hasPhoto && searching && <span className="block">Finding a photo</span>}
          {missing && (
            <span className="mt-1 block font-extrabold underline underline-offset-3">
              Find a photo
            </span>
          )}
        </span>
      </button>
      <HeartButton dish={dish} />
    </div>
  );
}
