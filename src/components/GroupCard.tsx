import { useLiveQuery } from 'dexie-react-hooks';
import type { Dish } from '../data/db';
import { allGroups } from '../data/groups';
import { go } from '../lib/navigation';
import { Icon } from './Icon';
import { t } from '../lib/i18n';

// Shows in which own sections of Favourites a dish is, and opens the choice.
export function GroupCard({ dish }: { dish: Dish }) {
  const groups = useLiveQuery(allGroups);
  const names = groups?.filter(({ id }) => dish.groupIds.includes(id)).map(({ name }) => name);
  return (
    <button
      type="button"
      onClick={() => go(`/dish/${dish.id}/sections`)}
      className="mt-2.5 flex min-h-14 w-full press items-center gap-3 rounded-2xl bg-milk px-3.5 py-2.5 text-left"
    >
      <span className="min-w-0 flex-1">
        <span className="block font-extrabold">
          {names?.length ? t('My sections') : t('Add to a section')}
        </span>
        {!!names?.length && <span className="block wrap-break-word">{names.join(', ')}</span>}
      </span>
      <Icon name="plus" />
    </button>
  );
}
