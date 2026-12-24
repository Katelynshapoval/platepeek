import { useEffect, useRef } from 'react';
import type { Dish } from '../data/db';
import { useOnline } from './navigation';
import { wantPhotos } from './photos';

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
