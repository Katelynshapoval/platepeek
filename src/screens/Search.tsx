import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { Art } from '../components/Art';
import { Button } from '../components/Button';
import { DishRow } from '../components/DishRow';
import { Field } from '../components/Form';
import { Actions, Band, Page, PageTitle } from '../components/Page';
import { db } from '../data/db';
import { count, toKey } from '../lib/text';
import { t } from '../lib/i18n';

// Remembers the words, so they are still there after looking at a dish.
let lastWords = '';

// Looks through the dishes of all saved menus.
export function Search() {
  const [words, setWords] = useState(lastWords);
  const field = useRef<HTMLInputElement>(null);
  // Ready to type, unless one comes back to earlier results.
  useEffect(() => {
    if (!lastWords) field.current?.focus({ preventScroll: true });
  }, []);
  // Accents and capitals do not matter.
  const key = toKey(words);
  const found = useLiveQuery(
    () =>
      key ? db.dishes.filter((dish) => dish.menuId !== '' && dish.key.includes(key)).toArray() : [],
    [key],
  );
  // The page changes colour when nothing was found.
  const nothing = found?.length === 0 && key !== '';
  const menus = new Set(found?.map(({ menuId }) => menuId)).size;
  const tone = nothing ? 'sage' : 'peach';

  return (
    <Page title={t('Search my menus')} tone={tone} top="cream">
      <Band tone="cream" next={tone}>
        <PageTitle title={t('Search my menus')} tone="cream" back="/menus" />
        <div className="px-5">
          <Field
            ref={field}
            label={t('Dish')}
            placeholder={t('Spanish omelette')}
            enterKeyHint="search"
            value={words}
            onValue={(value) => {
              lastWords = value;
              setWords(value);
            }}
          />
        </div>
      </Band>
      {/* Without a result, photos of the dish are one tap away */}
      {nothing ? (
        <>
          <Art name="bowl" />
          <div className="px-5 pb-4">
            <h2 className="mb-2 script text-[2rem] leading-[1.08] wrap-break-word">
              {t('No {words} in your menus', { words: words.trim() })}
            </h2>
            <p>{t('Use the words printed on the menu, or see what the dish looks like.')}</p>
          </div>
          <Actions tone="sage">
            <Button look="main" to={`/type?dish=${encodeURIComponent(words.trim())}`}>
              {t('Show me photos of {words}', { words: words.trim() })}
            </Button>
          </Actions>
        </>
      ) : (
        <div className="px-4 pt-3 pb-7">
          <p role="status" className="mx-1 mb-3 font-extrabold">
            {found?.length
              ? t('{dishes} in {menus}', {
                  dishes: count(found.length, 'dish'),
                  menus: count(menus, 'menu'),
                })
              : t('Type a word from a menu')}
          </p>
          <div className="flex flex-col gap-2.5">
            {found?.map((dish) => (
              <DishRow key={dish.id} dish={dish} detail={dish.cafe} />
            ))}
          </div>
        </div>
      )}
    </Page>
  );
}
