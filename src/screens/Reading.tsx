import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { Button, FileButton, CoverBackButton } from '../components/Button';
import { CafeField } from '../components/CafeField';
import { Flower, PeekingPlate } from '../components/Decoration';
import { Field, Form, Switch, TextArea } from '../components/Form';
import { Gone } from '../components/Gone';
import { Icon } from '../components/Icon';
import { Actions, Band, Page, SideBySide } from '../components/Page';
import { PhotoLink } from '../components/PhotoLink';
import { PriceField } from '../components/PriceField';
import { SwipeToDelete } from '../components/SwipeToDelete';
import { db, type Dish } from '../data/db';
import { useMenu } from '../data/hooks';
import {
  cafeLinkOf,
  deleteDish,
  editDish,
  knownCafeLink,
  menuDishes,
  menuPages,
  renameMenu,
  setFood,
  setPhotos,
} from '../data/menus';
import { linkIn } from '../lib/cafe-photos';
import { burst } from '../lib/motion';
import { goBack, replaceWith } from '../lib/navigation';
import {
  addToMenu,
  discardMenu,
  discardPages,
  MAX_PAGES,
  readWaitingPages,
  stopReading,
  tryAgain,
} from '../lib/scan';
import { count } from '../lib/text';
import type { MenuPage } from '../data/db';
import { fileProblem, type AnyProblem } from '../lib/problems';
import { deleteWithToast, failToast } from '../lib/toast';
import { Problem } from './Problem';
import { Unreadable } from './Unreadable';
import { t, type Text } from '../lib/i18n';

// Why reading stopped, in one line above the dishes that were found.
const REASONS: Partial<Record<NonNullable<MenuPage['problem']>, Text>> = {
  limit: 'Today’s AI limit is used up, so the rest has to wait until tomorrow.',
  credit: 'The AI credit is used up, so the rest can’t be read.',
  offline: 'There is no internet, so the rest is not read yet.',
};

// Pages added to a saved menu come with "?new=3", the place of the first new one.
function readAddress() {
  const search = new URLSearchParams(location.search);
  const first = search.get('new');
  return { firstNew: first === null ? null : Number(first), again: search.has('again') };
}

// Shows the dishes while a menu is being read.
export function Reading({ id }: { id: string }) {
  const menu = useMenu(id);
  const pages = useLiveQuery(() => menuPages(id), [id]);
  const saved = useLiveQuery(() => menuDishes(id), [id]);
  // Null means that the field was not touched yet.
  const [food, setFoodName] = useState<string | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [typedLink, setLink] = useState<string | null>(null);
  const [linkError, setLinkError] = useState('');
  const [{ firstNew, again }] = useState(readAddress);
  const [opening, setOpening] = useState(false);
  const [problem, setProblem] = useState<AnyProblem | null>(null);

  // A second menu of the same café already knows where its photos are.
  const known = useLiveQuery(
    async () => (menu ? cafeLinkOf(menu) || (await knownCafeLink(menu.cafe, id)) : ''),
    [menu, id],
  );

  // Starts reading, or carries on if the app was closed halfway.
  useEffect(() => void readWaitingPages(id), [id]);

  // A few flowers when the last page is done, but only for someone who was watching.
  const plate = useRef<HTMLDivElement>(null);
  const isBusy = !!pages?.some(({ status }) => status === 'waiting' || status === 'reading');
  const wasBusy = useRef(false);
  useEffect(() => {
    if (wasBusy.current && !isBusy && pages?.every(({ status }) => status === 'done'))
      if (plate.current) burst(plate.current, { amount: 12, distance: 150, size: 26 });
    wasBusy.current = isBusy;
  }, [isBusy, pages]);

  if (menu === null) return <Gone to="/" />;
  if (!menu || !pages || !saved) return null;
  // While a menu is read again, only the dishes found this time are listed.
  const current = saved.filter((dish) => !dish.old);
  // With new pages for a saved menu, only what they bring is listed.
  const newPages =
    firstNew === null ? [] : pages.filter(({ order }) => order >= firstNew).map((page) => page.id);
  const adding = newPages.length > 0;
  const dishes = adding ? current.filter(({ pageId }) => newPages.includes(pageId)) : current;
  // A menu that was read from a website already took the photos from there.
  const isRead = (address: string) => pages.some((page) => page.link === address);
  const link = typedLink ?? (known && !isRead(known) ? known : '');

  // The first page that went wrong, if there is one.
  const failed = pages.find(({ status }) => status === 'failed');
  const busy = isBusy;

  // Adds more pages, or replaces the ones that could not be read.
  const addFiles = async (files: File[], replace = false) => {
    setOpening(true);
    try {
      await addToMenu(id, files);
      // The unreadable pictures only go once the new ones are safely stored.
      if (replace) await db.pages.bulkDelete(pages.map((page) => page.id));
      void readWaitingPages(id);
    } catch (error) {
      setProblem(fileProblem(error));
    } finally {
      setOpening(false);
    }
  };

  if (problem) return <Problem problem={problem} back="/" onRetry={() => setProblem(null)} />;

  // Throws the menu away, with a few seconds to change one's mind. New pages go alone.
  const discard = async () => {
    if (adding) {
      goBack(`/menu/${id}`);
      return void deleteWithToast(() => discardPages(id, newPages), t('New pages not kept'));
    }
    await replaceWith('/');
    await deleteWithToast(() => discardMenu(id), t('Menu not kept'));
  };

  // Without any dish, the reason why reading failed gets the whole screen.
  if (failed && !busy && !current.length) {
    if (failed.problem === 'unreadable')
      return (
        <Unreadable
          onFiles={(files) => void addFiles(files, true)}
          onLeave={async (path) => {
            await replaceWith(path);
            await discardMenu(id);
          }}
        />
      );
    return (
      <Problem
        problem={failed.problem ?? 'busy'}
        back="/"
        onRetry={() => void tryAgain(id)}
        onDiscard={() => void discard()}
      />
    );
  }

  // Leaves the screen. Reading stops, and an empty menu is not kept.
  const open = async () => {
    const photoLink = menu.noPhotos ? '' : linkIn(link);
    if (photoLink === null) {
      setLinkError('');
      // Set a moment later, so the field gets the focus again after a second try.
      setTimeout(() =>
        setLinkError(t('That isn’t a web address. It looks like restaurant.com/menu')),
      );
      return;
    }
    if (busy) await stopReading(id);
    if (food !== null) await setFood(id, food);
    if (photoLink) await db.menus.update(id, { photoLink });
    // The menu is already the page before this one if it was saved earlier.
    if (saved.length) void (adding || again ? goBack : replaceWith)(`/menu/${id}`);
    else {
      // First deleted, so closing the app right now leaves no empty menu.
      await discardMenu(id);
      void replaceWith('/');
    }
  };

  const title = adding
    ? t(busy ? 'Reading the new page' : dishes.length ? 'New dishes are in' : 'Nothing new here')
    : t(busy ? 'Reading the menu' : 'Your menu is ready');
  // With new pages, dishes that were on the menu before are not counted.
  const found = () => {
    const amount = { dishes: count(dishes.length, 'dish') };
    if (dishes.length && adding)
      return t(busy ? '{dishes} added so far' : '{dishes} added', amount);
    if (dishes.length) return t(busy ? '{dishes} found so far' : '{dishes} found', amount);
    if (busy) return t('The first dishes appear in a few seconds');
    return adding && !failed ? t('Every dish on this page was already on your menu.') : '';
  };

  return (
    <Page title={title} tone="cream" top="sage">
      <Band tone="sage" next="cream" shape={1} className="h-62 overflow-hidden">
        <CoverBackButton onClick={() => goBack('/')} />
        <div ref={plate} className="absolute top-20 left-1/2 -translate-x-1/2">
          <PeekingPlate busy={busy} />
        </div>
        <Flower color="cream" className="absolute top-27 left-11" />
        <Flower color="peach" className="absolute top-17 right-10 size-9" />
      </Band>
      <div className="px-5 pt-2.5 pb-3">
        <h1 className="script text-[2.25rem] leading-[1.08] text-green">{title}</h1>
        <p className="mt-1 mb-3" role="status">
          {found()}
        </p>
        {/* The café of a saved menu has its name already */}
        {!adding && (
          <>
            <CafeField
              label={t('Name this café')}
              menuId={id}
              value={name ?? menu.cafe}
              onValue={(value) => {
                setName(value);
                void renameMenu(id, value.trim());
              }}
            />
            <FoodKind
              food={food ?? menu.food}
              onFood={setFoodName}
              onDone={() => {
                if (food !== null) void setFood(id, food);
              }}
            />
          </>
        )}
        {/* Photos of this very café are better than any search */}
        <section className="mt-3.5 rounded-card bg-leaf p-3.5">
          <Switch
            label={t('Photos of the dishes')}
            hint={menu.noPhotos ? t('You can also add them later.') : undefined}
            on={!menu.noPhotos}
            onChange={(on) => void setPhotos(id, on)}
          />
          {!menu.noPhotos && (
            <div className="mt-2.5">
              <PhotoLink
                link={link}
                cafe={menu.place?.name ?? menu.cafe}
                error={linkError}
                onLink={(value) => {
                  setLink(value);
                  setLinkError('');
                }}
              />
              <p className="mt-2 text-sm">
                {linkIn(link)
                  ? t('I look there first, and search online for the rest.')
                  : t('With their link you see their own photos. Without it, I search online.')}
              </p>
            </div>
          )}
        </section>
        {/* With some dishes found, a problem is only a note above them */}
        {failed && !busy && (
          <div className="mt-3.5 flex items-center gap-3 rounded-card bg-peach p-3.5" role="alert">
            <p className="flex-1">
              {failed.problem === 'unreadable'
                ? t('Page {n} couldn’t be read.', { n: pages.indexOf(failed) + 1 })
                : t(REASONS[failed.problem ?? 'busy'] ?? 'Reading stopped before the end.')}
            </p>
            <button
              type="button"
              className="min-h-11 press px-2 font-extrabold underline underline-offset-3"
              onClick={() => void tryAgain(id)}
            >
              {t('Try again')}
            </button>
          </div>
        )}
        {/* Photos are only searched once the menu is open, so mistakes cost no searches */}
        {dishes.length > 0 && (
          <p className="mt-5">
            {menu.noPhotos
              ? t('Tap a dish to correct it.')
              : t('Tap a dish to correct it. Photos are searched when you open the menu.')}
          </p>
        )}
        <div className="mt-2.5 flex flex-col gap-2">
          {dishes.map((dish) => (
            <FoundDish key={dish.id} dish={dish} />
          ))}
        </div>
      </div>
      <Actions tone="cream">
        <SideBySide>
          <Button look={busy ? 'soft' : 'main'} onClick={() => void open()}>
            {busy ? t('Stop here') : t('Open the menu')}
          </Button>
          <FileButton
            icon="plus"
            several
            disabled={opening || pages.length >= MAX_PAGES}
            onFiles={(files) => void addFiles(files)}
          >
            {t('Add a page')}
          </FileButton>
        </SideBySide>
        <button
          type="button"
          className="min-h-11 press font-extrabold underline underline-offset-3"
          onClick={() => void discard()}
        >
          {adding ? t('Don’t keep the new pages') : t('Don’t keep this menu')}
        </button>
      </Actions>
    </Page>
  );
}

// One dish in the growing list. A tap opens it to correct what was read.
function FoundDish({ dish }: { dish: Dish }) {
  const [editing, setEditing] = useState(false);
  // No swiping meanwhile, because fingers also move around in the text.
  if (editing) return <DishFields dish={dish} onDone={() => setEditing(false)} />;
  const about = [dish.price, dish.description].filter(Boolean).join(' · ');
  return (
    <SwipeToDelete
      name={dish.name}
      className="pop-in rounded-card"
      onDelete={() => void deleteWithToast(() => deleteDish(dish.id), t('Dish deleted'))}
    >
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="flex min-h-14 w-full press items-center gap-3.5 rounded-card bg-milk px-3.5 py-2.5 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="block font-extrabold wrap-break-word">{dish.name}</span>
          {about && <span className="line-clamp-2 text-sm">{about}</span>}
        </span>
        <Icon name="edit" className="size-5 shrink-0" />
      </button>
    </SwipeToDelete>
  );
}

// The name, price and description of a dish, saved as soon as a field is left.
function DishFields({ dish, onDone }: { dish: Dish; onDone: () => void }) {
  const [name, setName] = useState(dish.name);
  const [price, setPrice] = useState(dish.price);
  const [description, setDescription] = useState(dish.description);
  const save = () =>
    void editDish(dish.id, {
      name: name.trim() || dish.name,
      price: price.trim(),
      description: description.trim(),
    }).catch(() => failToast(t('That couldn’t be saved. Your phone may be full.')));
  return (
    <Form
      className="pop-in rounded-card bg-milk p-3.5"
      onSubmit={() => {
        save();
        onDone();
      }}
    >
      <div className="flex flex-col gap-3" onBlur={save}>
        <div className="flex flex-wrap gap-2.5">
          <Field label={t('Name')} value={name} onValue={setName} className="flex-1" />
          <PriceField label={t('Price')} value={price} onValue={setPrice} className="w-3/10" />
        </div>
        <TextArea
          label={t('Description')}
          placeholder={t('Ham and cheese crêpe')}
          small
          value={description}
          onValue={setDescription}
        />
        <Button type="submit">{t('Done')}</Button>
      </div>
    </Form>
  );
}

type FoodProps = { food: string; onFood: (food: string) => void; onDone: () => void };

// The AI works out the kind of food by itself. Correcting it finds better photos.
function FoodKind({ food, onFood, onDone }: FoodProps) {
  const [open, setOpen] = useState(false);
  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-1 flex min-h-11 max-w-full press items-center gap-2 text-left"
      >
        <span className="min-w-0 wrap-break-word">
          {t('Kind of food:')} <strong>{food || t('not known yet')}</strong>
        </span>
        <Icon name="edit" className="size-4.5" />
        <span className="sr-only">{t('Change')}</span>
      </button>
    );
  return (
    <div className="mt-3 pop-in">
      <Field
        autoFocus
        label={t('What kind of food is it?')}
        placeholder={t('Crêpes, pizza…')}
        hint={t('It helps to find the right photos.')}
        value={food}
        maxLength={80}
        enterKeyHint="done"
        onValue={onFood}
        onBlur={() => {
          onDone();
          setOpen(false);
        }}
        onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
      />
    </div>
  );
}
