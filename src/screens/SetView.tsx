import { useLiveQuery } from 'dexie-react-hooks';
import { Gone } from '../components/Gone';
import { MenuHeader } from '../components/MenuHeader';
import { Page } from '../components/Page';
import { AddToSet, SetCourses, SetFacts } from '../components/SetCourses';
import { useSet } from '../data/hooks';
import { menuDishes } from '../data/menus';
import { go } from '../lib/navigation';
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
        <MenuHeader
          title={set.name}
          back={`/menu/${set.menuId}`}
          edit={t('Edit set menu')}
          onEdit={() => go(`/set/${id}/edit`)}
          empty={!dishes.length}
        />
        <SetFacts set={set} />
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
