import type { Dish } from '../data/db';
import { saveDish } from '../data/menus';
import { failToast, toast } from './toast';
import { t } from './i18n';

// Gives a dish a heart or takes it away, with a way to undo taking it away.
export async function toggleFavourite(dish: Dish) {
  const { id, saved, savedAt } = dish;
  try {
    await saveDish(id, !saved);
    if (saved) toast(t('Removed from Favourites'), () => saveDish(id, true, savedAt));
    else toast(t('Saved to Favourites'));
  } catch (error) {
    console.error(error);
    failToast(t('That couldn’t be saved. Your phone may be full.'));
  }
}
