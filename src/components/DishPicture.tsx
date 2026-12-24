import type { Dish } from '../data/db';
import { useOnline } from '../lib/navigation';
import { Photo, Waiting } from './Photo';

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
