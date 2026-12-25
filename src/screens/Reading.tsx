import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { Button, FileButton, CoverBackButton } from '../components/Button';
import { CafeField } from '../components/CafeField';
import { Flower, PeekingPlate } from '../components/Decoration';
import { Field, Form, Switch, TextArea } from '../components/Form';
import { Gone } from '../components/Gone';
import { Icon } from '../components/Icon';
import { Actions, Band, Page, SideBySide } from '../components/Page';
import { PriceField } from '../components/PriceField';
import { SwipeToDelete } from '../components/SwipeToDelete';
import { db, type Dish } from '../data/db';
import { useMenu } from '../data/hooks';
import {
  deleteDish,
  editDish,
  menuDishes,
  menuPages,
  renameMenu,
  setFood,
  setPhotos,
} from '../data/menus';
import { linkIn } from '../lib/cafe-photos';
import { goBack, replaceWith } from '../lib/navigation';
import {
  addToMenu,
  discardMenu,
  MAX_PAGES,
  readWaitingPages,
  stopReading,
  tryAgain,
} from '../lib/scan';
import { count } from '../lib/text';
import { fileProblem, type AnyProblem } from '../lib/problems';
import { deleteWithToast, failToast } from '../lib/toast';
import { Problem } from './Problem';
import { Unreadable } from './Unreadable';
import { t } from '../lib/i18n';

// Shows the dishes while a menu is being read.
export function Reading({ id }: { id: string }) {
  const menu = useMenu(id);
  const pages = useLiveQuery(() => menuPages(id), [id]);
  const saved = useLiveQuery(() => menuDishes(id), [id]);
  // Null means that the field was not touched yet.
  const [food, setFoodName] = useState<string | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [link, setLink] = useState('');
  const [linkError, setLinkError] = useState('');
  const [choosing, setChoosing] = useState(false);
  const linkField = useRef<HTMLInputElement>(null);
  const [adding, setAdding] = useState(false);
  const [problem, setProblem] = useState<AnyProblem | null>(null);

  // Starts reading, or carries on if the app was closed halfway.
  useEffect(() => void readWaitingPages(id), [id]);

  if (menu === null) return <Gone to="/" />;
  if (!menu || !pages || !saved) return null;
  // While a menu is read again, only the dishes found this time are listed.
  const dishes = saved.filter((dish) => !dish.old);

  // The first page that went wrong, if there is one.
  const failed = pages.find(({ status }) => status === 'failed');
  const busy = pages.some(({ status }) => status === 'waiting' || status === 'reading');

  // Adds more pages, or replaces the ones that could not be read.
  const addFiles = async (files: File[], replace = false) => {
    setAdding(true);
    try {
      await addToMenu(id, files);
      // The unreadable pictures only go once the new ones are safely stored.
      if (replace) await db.pages.bulkDelete(pages.map((page) => page.id));
      void readWaitingPages(id);
    } catch (error) {
      setProblem(fileProblem(error));
    } finally {
      setAdding(false);
    }
  };

  if (problem) return <Problem problem={problem} back="/" onRetry={() => setProblem(null)} />;

  // Throws the menu away, with a few seconds to change one's mind.
  const discard = async () => {
    await replaceWith('/');
    await deleteWithToast(() => discardMenu(id), t('Menu not kept'));
  };

  // Without any dish, the reason why reading failed gets the whole screen.
  if (failed && !busy && !dishes.length) {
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
      setChoosing(true);
      setLinkError(t('That isn’t a web address. It looks like restaurant.com/menu'));
      // The field may be far above the button.
      setTimeout(() => linkField.current?.focus());
      return;
    }
    if (busy) await stopReading(id);
    if (food !== null) await setFood(id, food);
    if (photoLink) await db.menus.update(id, { photoLink });
    if (saved.length) void replaceWith(`/menu/${id}`);
    else {
      // First deleted, so closing the app right now leaves no empty menu.
      await discardMenu(id);
      void replaceWith('/');
    }
  };

  return (
    <Page title={t('Reading the menu')} tone="cream" top="sage">
      <Band tone="sage" next="cream" shape={1} className="h-62 overflow-hidden">
        <CoverBackButton onClick={() => goBack('/')} />
        <div className="absolute top-20 left-1/2 -translate-x-1/2">
          <PeekingPlate busy={busy} />
        </div>
        <Flower color="cream" className="absolute top-27 left-11" />
        <Flower color="peach" className="absolute top-17 right-10 size-9" />
      </Band>
      <div className="px-5 pt-2.5 pb-3">
        <h1 className="script text-[2.25rem] leading-[1.08] text-green">
          {busy ? t('Reading the menu') : t('Your menu is ready')}
        </h1>
        <p className="mt-1 mb-3" role="status">
          {dishes.length
            ? t(busy ? '{dishes} found so far' : '{dishes} found', {
                dishes: count(dishes.length, 'dish'),
              })
            : t('The first dishes appear in a few seconds')}
        </p>
        <CafeField
          label={t('Name this café')}
          menuId={id}
          value={name ?? menu.cafe}
          onValue={(value) => {
            setName(value);
            void renameMenu(id, value.trim());
          }}
        />
        {/* Folded away, so the dishes are on the screen as soon as they are found */}
        <button
          type="button"
          aria-expanded={choosing}
          onClick={() => setChoosing(!choosing)}
          className="mt-3.5 flex min-h-14 w-full press items-center gap-3 rounded-card bg-leaf px-3.5 py-2.5 text-left"
        >
          <span className="min-w-0 flex-1">
            <span className="block font-extrabold">{t('Where photos come from')}</span>
            <span className="block truncate text-sm">
              {menu.noPhotos
                ? t('No photos for this menu')
                : link.trim() || t('Add their website or Google Maps link')}
            </span>
          </span>
          <Icon name="plus" className={`size-5 fold-icon ${choosing ? 'rotate-45' : ''}`} />
        </button>
        {choosing && (
          <div className="pop-in pt-3.5">
            {/* Photos of this very café are better than any search */}
            {!menu.noPhotos && (
              <Field
                ref={linkField}
                label={t('Their website or Google Maps link')}
                placeholder={t('restaurant.com or maps.app.goo.gl/…')}
                hint={t('I look there first, and search online for the rest.')}
                inputMode="url"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="done"
                maxLength={4000}
                value={link}
                onValue={(value) => {
                  setLink(value);
                  setLinkError('');
                }}
                onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
                error={linkError}
                className="mb-3.5"
              />
            )}
            {/* The AI works this out by itself. Correcting it finds better photos. */}
            <Field
              label={t('What kind of food is it?')}
              placeholder={t('Crêpes, pizza…')}
              hint={t('It helps to find the right photos.')}
              value={food ?? menu.food}
              maxLength={80}
              enterKeyHint="done"
              onValue={setFoodName}
              onBlur={() => {
                if (food !== null) void setFood(id, food);
              }}
              onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
            />
            {/* This only counts for this menu. New ones follow the choice in Settings. */}
            <div className="mt-3.5">
              <Switch
                label={t('Suggest photos of dishes')}
                hint={t('You can also add them later.')}
                on={!menu.noPhotos}
                onChange={(on) => void setPhotos(id, on)}
              />
            </div>
          </div>
        )}
        {/* With some dishes found, a problem is only a note above them */}
        {failed && !busy && (
          <div className="mt-3.5 flex items-center gap-3 rounded-card bg-peach p-3.5" role="alert">
            <p className="flex-1">
              {failed.problem === 'unreadable'
                ? t('Page {n} couldn’t be read.', { n: pages.indexOf(failed) + 1 })
                : t('Reading stopped before the end.')}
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
            disabled={adding || pages.length >= MAX_PAGES}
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
          {t('Don’t keep this menu')}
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
