import { useLiveQuery } from 'dexie-react-hooks';
import { RoundButton } from '../components/Button';
import { Gone } from '../components/Gone';
import { Page } from '../components/Page';
import { coursesOf, SetCourses, SetFacts } from '../components/SetCourses';
import { useSet } from '../data/hooks';
import { menuDishes } from '../data/menus';
import { go, goBack } from '../lib/navigation';
import { t } from '../lib/i18n';

// One set menu: a fixed price, and what to choose for it.
export function SetView({ id }: { id: string }) {
  const set = useSet(id);
  const all = useLiveQuery(async () => (set ? menuDishes(set.menuId) : undefined), [set?.menuId]);
  if (set === null) return <Gone to="/menus" />;
  if (!set || !all) return null;
  const dishes = all.filter((dish) => dish.setId === id);
  // The picked dishes in the order they are served.
  const picked = coursesOf(dishes).flatMap(([course, list]) =>
    list.filter((dish) => dish.id === set.picks[course]),
  );
  return (
    <Page title={set.name} tone="sage">
      <div className="flex-1 px-4 pt-3.5 pb-7">
        <header className="mb-2.5 -ml-2.5 flex items-center">
          <RoundButton
            icon="back"
            label={t('Back')}
            plain
            onClick={() => goBack(`/menu/${set.menuId}`)}
          />
          <h1 className="min-w-0 flex-1 script text-[2.375rem] leading-[1.08] wrap-break-word">
            {set.name}
          </h1>
          <RoundButton
            icon="edit"
            label={t('Edit set menu')}
            onClick={() => go(`/set/${id}/edit`)}
          />
        </header>
        <SetFacts set={set} />
        {dishes.length ? (
          <SetCourses set={set} dishes={dishes} />
        ) : (
          <p>
            {t(
              'There are no dishes in this set menu yet. Open a dish and choose Edit to move it here.',
            )}
          </p>
        )}
      </div>
      {/* What was picked so far, always in sight */}
      {picked.length > 0 && (
        <div className="sticky bottom-0 z-10 bg-milk px-5 pt-3 pb-safe" role="status">
          <p className="font-extrabold">{t('My pick')}</p>
          <p className="wrap-break-word">
            {picked.map(({ name, price }) => (price ? `${name} (${price})` : name)).join(', ')}
          </p>
        </div>
      )}
    </Page>
  );
}
