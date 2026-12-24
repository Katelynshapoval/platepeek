import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { Button, FileButton, CoverBackButton } from '../components/Button';
import { Flower, PaperMenu } from '../components/Decoration';
import { DishPicture } from '../components/DishPicture';
import { Field } from '../components/Form';
import { Gone } from '../components/Gone';
import { Icon } from '../components/Icon';
import { Actions, Band, Page, SideBySide } from '../components/Page';
import { db, type Dish } from '../data/db';
import { useMenu } from '../data/hooks';
import { deleteMenu, menuDishes, menuPages, renameMenu } from '../data/menus';
import { goBack, replaceWith } from '../lib/navigation';
import { addToMenu, MAX_PAGES, readWaitingPages, stopReading, tryAgain } from '../lib/scan';
import { usePhotosInView } from '../lib/use-photos-in-view';
import { count } from '../lib/text';
import { fileProblem, type AnyProblem } from '../lib/problems';
import { Problem } from './Problem';
import { Unreadable } from './Unreadable';

// Shows the dishes while a menu is being read.
export function Reading({ id }: { id: string }) {
  const menu = useMenu(id);
  const pages = useLiveQuery(() => menuPages(id), [id]);
  const dishes = useLiveQuery(() => menuDishes(id), [id]);
  const [name, setName] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [problem, setProblem] = useState<AnyProblem | null>(null);

  // Starts reading, or carries on if the app was closed halfway.
  useEffect(() => void readWaitingPages(id), [id]);

  if (menu === null) return <Gone to="/" />;
  if (!menu || !pages || !dishes) return null;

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

  // Without any dish, the reason why reading failed gets the whole screen.
  if (failed && !busy && !dishes.length) {
    if (failed.problem === 'unreadable')
      return (
        <Unreadable
          onFiles={(files) => void addFiles(files, true)}
          onLeave={(path) => {
            replaceWith(path);
            void deleteMenu(id);
          }}
        />
      );
    return (
      <Problem problem={failed.problem ?? 'busy'} back="/" onRetry={() => void tryAgain(id)} />
    );
  }

  // Leaves the screen. Reading stops, and an empty menu is not kept.
  const open = async () => {
    if (busy) await stopReading(id);
    if (dishes.length) replaceWith(`/menu/${id}`);
    else {
      // First deleted, so closing the app right now leaves no empty menu.
      await deleteMenu(id);
      replaceWith('/');
    }
  };

  return (
    <Page title="Reading the menu" tone="cream" top="sage">
      <Band tone="sage" next="cream" shape={1} className="h-55 overflow-hidden">
        <CoverBackButton onClick={() => goBack('/')} />
        <div className="absolute top-8 left-1/2 -translate-x-1/2">
          <PaperMenu />
        </div>
        <Flower color="cream" className="absolute top-27 left-11" />
        <Flower color="peach" className="absolute top-17 right-10 size-9" />
      </Band>
      <div className="px-5 pt-2.5 pb-3">
        <h1 className="script text-[2.25rem] leading-[1.08] text-green">
          {busy ? 'Reading the menu' : 'Your menu is ready'}
        </h1>
        <p className="mt-1 mb-3" role="status">
          {dishes.length
            ? `${count(dishes.length, 'dish')} found${busy ? ' so far' : ''}`
            : 'The first dishes appear in a few seconds'}
        </p>
        <Field
          label="Name this café"
          value={name ?? menu.cafe}
          maxLength={80}
          onValue={(value) => {
            setName(value);
            void renameMenu(id, value.trim());
          }}
        />
        {/* With some dishes found, a problem is only a note above them */}
        {failed && !busy && (
          <div className="mt-3.5 flex items-center gap-3 rounded-card bg-peach p-3.5" role="alert">
            <p className="flex-1">
              {failed.problem === 'unreadable'
                ? `Page ${pages.indexOf(failed) + 1} couldn’t be read.`
                : 'Reading stopped before the end.'}
            </p>
            <button
              type="button"
              className="min-h-11 press px-2 font-extrabold underline underline-offset-3"
              onClick={() => void tryAgain(id)}
            >
              Try again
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
            {busy ? 'Stop here' : 'Open the menu'}
          </Button>
          <FileButton
            icon="plus"
            several
            disabled={adding || pages.length >= MAX_PAGES}
            onFiles={(files) => void addFiles(files)}
          >
            Add a page
          </FileButton>
        </SideBySide>
      </Actions>
    </Page>
  );
}

// One dish in the growing list, with a tick once its photo is there.
function FoundDish({ dish }: { dish: Dish }) {
  const ref = usePhotosInView(dish);
  const ready = dish.photoIds.length > 0;
  return (
    <div ref={ref} className="flex items-center gap-3.5 rounded-card bg-milk py-1.5 pr-3.5 pl-1.5">
      <DishPicture dish={dish} className="h-15 w-18 shrink-0 rounded-field text-xs" />
      <div className="min-w-0 flex-1">
        <div className="font-extrabold wrap-break-word">{dish.name}</div>
        {dish.photoState === 'waiting' && 'Finding a photo'}
      </div>
      {ready && <Icon name="check" className="size-6 text-green" />}
    </div>
  );
}
