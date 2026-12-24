import { useEffect, useRef, useState } from 'react';
import { Button, FileButton, PILL, RoundButton } from '../components/Button';
import { Flower, Wave } from '../components/Decoration';
import { Icon } from '../components/Icon';
import { Actions, Page, SideBySide } from '../components/Page';
import { Photo, Waiting } from '../components/Photo';
import type { Dish } from '../data/db';
import { addPhoto, saveDish, usePhoto as setMainPhoto } from '../data/menus';
import { preparePhoto } from '../lib/image';
import { go, goBack, useOnline } from '../lib/navigation';
import { wantPhotos } from '../lib/photos';
import { priceLabel } from '../lib/text';
import { fileProblem } from '../lib/use-new-menu';
import { Problem, type AnyProblem } from './Problem';

const HEIGHT = 'h-92 w-full';

export function DishView({ dish }: { dish: Dish }) {
  const [problem, setProblem] = useState<AnyProblem | null>(null);
  const online = useOnline();
  const waiting = dish.photoState === 'waiting' && online;
  useEffect(() => {
    if (waiting) wantPhotos(dish.id);
  }, [waiting, dish.id]);

  const addOwnPhoto = async ([file]: File[]) => {
    try {
      if (file) await setMainPhoto(dish.id, await addPhoto(await preparePhoto(file), true));
    } catch (error) {
      setProblem(fileProblem(error));
    }
  };

  const back = dish.menuId ? `/menu/${dish.menuId}` : '/favourites';
  if (problem)
    return <Problem problem={problem} back={`/dish/${dish.id}`} onRetry={() => setProblem(null)} />;

  const price = priceLabel(dish);
  const where = [price, dish.cafe && `${price ? 'at' : 'At'} ${dish.cafe}`]
    .filter(Boolean)
    .join(' ');
  return (
    <Page title={dish.name} tone="sage">
      <div className="relative">
        <Photos dish={dish} waiting={waiting} />
        <Wave tone="sage" shape={1} />
        <RoundButton
          icon="back"
          label="Back"
          plain
          className="absolute top-4 left-3.5 bg-cream"
          onClick={() => goBack(back)}
        />
        <FileButton
          icon="camera"
          className={`${PILL} absolute! top-4 right-3.5`}
          onFiles={(files) => void addOwnPhoto(files)}
        >
          Add my photo
        </FileButton>
        <Flower color="cream" className="absolute right-6 bottom-0" />
      </div>
      <div className="px-5 pt-2 pb-6">
        <h1 className="script text-title wrap-break-word">{dish.name}</h1>
        {where && <p className="mt-1.5 text-price font-extrabold tabular-nums">{where}</p>}
        {dish.ingredients && (
          <div className="mt-6">
            <h2 className="font-extrabold">{dish.printed ? 'Made with' : 'Usually made with'}</h2>
            <p className="wrap-break-word">{dish.ingredients}</p>
          </div>
        )}
        <NoteCard dish={dish} />
      </div>
      <div className="relative mt-auto h-11">
        <Wave tone="cream" />
      </div>
      <Actions tone="cream">
        <SideBySide>
          <Button icon="edit" to={`/dish/${dish.id}/edit`}>
            Edit
          </Button>
          <Button
            look="main"
            icon="heart"
            iconFilled={dish.saved === 1}
            aria-pressed={dish.saved === 1}
            onClick={() => void saveDish(dish.id, !dish.saved)}
          >
            {dish.saved ? 'Saved' : 'Save'}
          </Button>
        </SideBySide>
      </Actions>
    </Page>
  );
}

// The photos, to swipe through or to step through with a button.
function Photos({ dish, waiting }: { dish: Dish; waiting: boolean }) {
  const strip = useRef<HTMLDivElement>(null);
  const total = dish.photoIds.length;

  if (!total && waiting) return <Waiting className={HEIGHT} />;
  if (!total)
    return (
      <div className={`flex flex-col items-center justify-center gap-3 bg-leaf ${HEIGHT}`}>
        No photo yet
        <button type="button" className={PILL} onClick={() => go(`/dish/${dish.id}/photos`)}>
          Find a photo
        </button>
      </div>
    );

  const showNext = () => {
    const element = strip.current;
    if (!element) return;
    const next = Math.round(element.scrollLeft / element.clientWidth) + 1;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    element.scrollTo({
      left: next >= total ? 0 : next * element.clientWidth,
      behavior: calm ? 'auto' : 'smooth',
    });
  };

  return (
    <>
      <div
        ref={strip}
        tabIndex={0}
        role="group"
        aria-label="Photos of this dish"
        className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto"
      >
        {dish.photoIds.map((id, index) => (
          <div key={id} className="relative w-full shrink-0 snap-start">
            <Photo id={id} alt={`${dish.name}, photo ${index + 1}`} className={HEIGHT} />
            {total > 1 && (
              <span className="absolute bottom-14 left-5 rounded-full bg-milk px-3 py-1.5 text-sm font-extrabold">
                Photo {index + 1} of {total}
              </span>
            )}
          </div>
        ))}
      </div>
      {total > 1 && (
        <RoundButton
          icon="next"
          label="Next photo"
          className="absolute right-3.5 bottom-15 z-1"
          onClick={showNext}
        />
      )}
    </>
  );
}

export function NoteCard({ dish }: { dish: Dish }) {
  return (
    <button
      type="button"
      onClick={() => go(`/dish/${dish.id}/note`)}
      className="mt-4 flex min-h-14 w-full press items-center gap-3 rounded-2xl bg-milk px-3.5 py-2.5 text-left"
    >
      <span className="min-w-0 flex-1">
        <span className="block font-extrabold">{dish.note ? 'My note' : 'Add a note'}</span>
        {dish.note && (
          <span className="block wrap-break-word whitespace-pre-line">{dish.note}</span>
        )}
      </span>
      <Icon name="edit" />
    </button>
  );
}
