import { useLiveQuery } from 'dexie-react-hooks';
import { EditPill, RoundButton } from '../components/Button';
import { DishesHead } from '../components/DishList';
import { Gone } from '../components/Gone';
import { Page } from '../components/Page';
import { AddToSet, SetCourses, SetFacts } from '../components/SetCourses';
import { useSet } from '../data/hooks';
import { menuDishes } from '../data/menus';
import { go, goBack } from '../lib/navigation';
import { t } from '../lib/i18n';

// One set menu: a fixed price, and the dishes that belong to it.
export function SetView({ id }: { id: string }) {
  const set = useSet(id);
  const all = useLiveQuery(async () => (set ? menuDishes(set.menuId) : undefined), [set?.menuId]);
  if (set === null) return <Gone to="/menus" />;
  if (!set || !all) return null;
  const dishes = all.filter((dish) => dish.setId === id);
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
          <EditPill label={t('Edit set menu')} onClick={() => go(`/set/${id}/edit`)} />
        </header>
        <SetFacts set={set} />
        {dishes.length > 0 && <DishesHead amount={dishes.length} />}
        {dishes.length ? (
          <SetCourses dishes={dishes} />
        ) : (
          <p>{t('There are no dishes in this set menu yet.')}</p>
        )}
        <AddToSet set={set} />
      </div>
    </Page>
  );
}
