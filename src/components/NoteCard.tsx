import type { Dish } from '../data/db';
import { go } from '../lib/navigation';
import { Icon } from './Icon';
import { t } from '../lib/i18n';

// Shows the note about a dish and opens it for writing.
export function NoteCard({ dish }: { dish: Dish }) {
  return (
    <button
      type="button"
      onClick={() => go(`/dish/${dish.id}/note`)}
      className="mt-4 flex min-h-14 w-full press items-center gap-3 rounded-2xl bg-milk px-3.5 py-2.5 text-left"
    >
      <span className="min-w-0 flex-1">
        <span className="block font-extrabold">{dish.note ? t('My note') : t('Add a note')}</span>
        {dish.note && (
          <span className="block wrap-break-word whitespace-pre-line">{dish.note}</span>
        )}
      </span>
      <Icon name="edit" />
    </button>
  );
}
