import { useLiveQuery } from 'dexie-react-hooks';
import type { Dish } from '../data/db';
import { allGroups } from '../data/groups';
import { go } from '../lib/navigation';
import { Icon, type IconName } from './Icon';
import { t } from '../lib/i18n';

const ROW = 'press flex min-h-14 w-full items-center gap-3 px-3.5 py-2.5 text-left';

// Everything on the page of a dish that is personal: the note and the own sections.
export function MyThings({ dish }: { dish: Dish }) {
  const groups = useLiveQuery(allGroups);
  const names = groups?.filter(({ id }) => dish.groupIds.includes(id)).map(({ name }) => name);
  return (
    <section className="px-5 pt-2 pb-6">
      <h2 className="mb-3 script text-section text-green">{t('Just for me')}</h2>
      <div className="divide-y-2 divide-cream rounded-2xl bg-milk">
        <Row
          icon="edit"
          title={dish.note ? t('My note') : t('Add a note')}
          text={dish.note}
          onClick={() => go(`/dish/${dish.id}/note`)}
        />
        <Row
          icon="list"
          title={names?.length ? t('My sections') : t('Add to a section')}
          text={names?.join(', ')}
          onClick={() => go(`/dish/${dish.id}/sections`)}
        />
      </div>
    </section>
  );
}

type RowProps = { icon: IconName; title: string; text?: string; onClick: () => void };

const Row = ({ icon, title, text, onClick }: RowProps) => (
  <button type="button" onClick={onClick} className={ROW}>
    <Icon name={icon} />
    <span className="min-w-0 flex-1">
      <span className="block font-extrabold">{title}</span>
      {text && <span className="block wrap-break-word whitespace-pre-line">{text}</span>}
    </span>
    <Icon name="next" className="size-5" />
  </button>
);
