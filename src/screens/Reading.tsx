import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { Button, FileButton, CoverBackButton } from '../components/Button';
import { Flower, PeekingPlate } from '../components/Decoration';
import { DishPicture } from '../components/DishPicture';
import { Field, Switch } from '../components/Form';
import { Gone } from '../components/Gone';
import { Icon } from '../components/Icon';
import { Actions, Band, Page, SideBySide } from '../components/Page';
import { SwipeToDelete } from '../components/SwipeToDelete';
import { db, type Dish } from '../data/db';
import { useMenu } from '../data/hooks';
import { deleteDish, menuDishes, menuPages, renameMenu, setFood, setPhotos } from '../data/menus';
import { goBack, replaceWith } from '../lib/navigation';
import {
  addToMenu,
  discardMenu,
  MAX_PAGES,
  readWaitingPages,
  stopReading,
  tryAgain,
} from '../lib/scan';
import { usePhotosInView } from '../lib/use-photos-in-view';
import { chooseWantsPhotos } from '../lib/photo-choice';
import { count } from '../lib/text';
import { fileProblem, type AnyProblem } from '../lib/problems';
import { deleteWithToast } from '../lib/toast';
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
    if (busy) await stopReading(id);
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
        <Field
          label={t('Name this café')}
          value={name ?? menu.cafe}
          maxLength={80}
          onValue={(value) => {
            setName(value);
            void renameMenu(id, value.trim());
          }}
        />
        {/* The AI works this out by itself. Correcting it finds better photos. */}
        <Field
          label={t('What kind of food is it?')}
          hint={t('For example crêpes or pizza. It helps to find the right photos.')}
          value={food ?? menu.food}
          maxLength={80}
          enterKeyHint="done"
          onValue={setFoodName}
          onBlur={() => {
            if (food !== null) void setFood(id, food);
          }}
          onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
          className="mt-3.5"
        />
        {/* The choice counts for this menu and for the next ones */}
        <div className="mt-3.5">
          <Switch
            label={t('Suggest photos of dishes')}
            hint={t('You can also add them later.')}
            on={!menu.noPhotos}
            onChange={(on) => {
              chooseWantsPhotos(on);
              void setPhotos(id, on);
            }}
          />
        </div>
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
        <div className="mt-3.5 flex flex-col gap-2">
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

// One dish in the growing list, with a tick once its photo is there.
function FoundDish({ dish }: { dish: Dish }) {
  const ref = usePhotosInView(dish);
  const ready = dish.photoIds.length > 0;
  const plain = !ready && dish.photoState === 'off';
  return (
    <SwipeToDelete
      name={dish.name}
      className="pop-in rounded-card"
      onDelete={() => void deleteWithToast(() => deleteDish(dish.id), t('Dish deleted'))}
    >
      <div
        ref={ref}
        className="flex items-center gap-3.5 rounded-card bg-milk py-1.5 pr-3.5 pl-1.5"
      >
        {!plain && <DishPicture dish={dish} className="h-15 w-18 shrink-0 rounded-field text-xs" />}
        <div className={`min-w-0 flex-1 ${plain ? 'py-1.5 pl-2' : ''}`}>
          <div className="font-extrabold wrap-break-word">{dish.name}</div>
          {dish.photoState === 'waiting' && t('Finding a photo')}
        </div>
        {ready && <Icon name="check" className="size-6 text-green" />}
      </div>
    </SwipeToDelete>
  );
}
