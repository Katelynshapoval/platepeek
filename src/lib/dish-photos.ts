import type { Dish } from '../data/db';
import { removePhoto, setMainPhoto } from '../data/menus';
import { deleteWithToast, saveWithToast } from './toast';
import { openViewer } from './viewer';
import { t } from './i18n';

// Opens the photos of a dish on the full screen, where they can also be sorted and deleted.
export function openDishPhotos(dish: Dish, start = 0) {
  const { photoIds } = dish;
  openViewer(
    photoIds.map((id, index) => ({
      id,
      alt: t('{name}, photo {n}', { name: dish.name, n: index + 1 }),
    })),
    start,
    [
      {
        name: t('Delete photo'),
        danger: true,
        run: (index) =>
          deleteWithToast(() => removePhoto(dish.id, photoIds[index]!), t('Photo deleted')),
      },
      ...(photoIds.length > 1
        ? [
            {
              name: t('Show first'),
              run: (index: number) =>
                saveWithToast(() => setMainPhoto(dish.id, photoIds[index]!), t('Photo changed')),
            },
          ]
        : []),
    ],
  );
}
