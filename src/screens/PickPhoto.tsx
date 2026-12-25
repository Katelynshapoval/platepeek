import { useEffect, useState } from 'react';
import type { FoundPhoto } from '../../shared/types';
import { Button, FileButton, RoundButton, WebButton } from '../components/Button';
import { Field, Form } from '../components/Form';
import { Icon } from '../components/Icon';
import { Actions, Band, Page, PageTitle, SideBySide } from '../components/Page';
import { Photo, PhotoSource, Waiting } from '../components/Photo';
import { db, type Dish } from '../data/db';
import { pickPhoto } from '../data/menus';
import { problemOf } from '../lib/api';
import { goBack } from '../lib/navigation';
import { addOwnPhoto, keepPhoto, photosFor, searchAgain } from '../lib/photos';
import { googleImages, toKey } from '../lib/text';
import { fileProblem, type AnyProblem } from '../lib/problems';
import { saveWithToast, toast } from '../lib/toast';
import { openViewer } from '../lib/viewer';
import { Problem } from './Problem';
import { t } from '../lib/i18n';

// Everything found for a dish, to choose which photo is shown.
export function PickPhoto({ dish }: { dish: Dish }) {
  const [ids, setIds] = useState(dish.photoIds);
  const [loading, setLoading] = useState(0);
  const [chosen, setChosen] = useState(dish.photoIds[0] ?? '');
  const [problem, setProblem] = useState<AnyProblem | null>(null);
  const back = `/dish/${dish.id}`;
  const { name, look, kind, menuId, description, ingredients } = dish;
  const [words, setWords] = useState(look || name);
  const known = dish.photoIds.length;
  // A dish with photos only gets more of them after a tap, because that uses up searches. Someone who
  // comes here from a dish without one has just tapped on "Find a photo".
  const [asked, setAsked] = useState(known ? 0 : 1);

  useEffect(() => {
    if (!asked) return;
    let left = false;
    // Copies one photo and adds it to the grid.
    const load = async (found: FoundPhoto) => {
      try {
        const id = await keepPhoto(found, 'search');
        if (!left) setIds((list) => (list.includes(id) ? list : [...list, id]));
      } catch {
        // A photo that cannot be copied is simply not offered.
      } finally {
        if (!left) setLoading((amount) => amount - 1);
      }
    };
    void (async () => {
      setLoading(1);
      try {
        const photos = await photosFor({ name, look, kind, menuId, description, ingredients });
        if (left) return;
        setLoading(photos.length);
        await Promise.all(photos.map(load));
      } catch (error) {
        if (left) return;
        setLoading(0);
        // Photos the dish already has can still be chosen.
        if (!known) setProblem(problemOf(error));
      }
    })();
    return () => {
      left = true;
    };
  }, [name, look, kind, menuId, description, ingredients, known, asked]);

  // An own photo is used at once, without a second tap.
  const chooseOwn = async ([file]: File[]) => {
    try {
      if (!file) return;
      await addOwnPhoto(dish.id, file);
      toast(t('Photo added'));
      goBack(back);
    } catch (error) {
      setProblem(fileProblem(error));
    }
  };

  if (problem)
    return (
      <Problem
        problem={problem}
        back={back}
        dish={dish.name}
        onOwnPhoto={(files) => void chooseOwn(files)}
        onRetry={() => {
          setProblem(null);
          setAsked(asked + 1);
        }}
      />
    );

  return (
    <Page title={t('Pick a photo')} tone="cream" top="peach">
      <Band tone="peach" next="cream" shape={1}>
        <PageTitle title={t('Pick a photo')} tone="peach" back={back} />
        <p className="-mt-2 mb-3 px-5 wrap-break-word">{dish.name}</p>
        {/* Better words find better photos, for example "crêpe" in front of the name */}
        <Form
          className="flex items-end gap-2.5 px-5"
          onSubmit={() => {
            if (!toKey(words)) return;
            setAsked(asked + 1);
            if (toKey(words) === toKey(look || name)) return;
            setIds(dish.photoIds);
            void searchAgain(dish.id, words);
          }}
        >
          <Field
            label={t('Search online for')}
            enterKeyHint="search"
            maxLength={120}
            value={words}
            onValue={setWords}
            className="flex-1"
          />
          <button
            type="submit"
            aria-label={t('Search with these words')}
            className="flex size-13.5 shrink-0 press items-center justify-center rounded-field bg-coral"
          >
            <Icon name="search" />
          </button>
        </Form>
        {!asked && (
          <p className="mt-2 px-5 text-sm">{t('Nothing is searched until you tap the button.')}</p>
        )}
      </Band>
      <div className="grid grid-cols-2 gap-2.5 px-4 pt-3 pb-4">
        {ids.map((id, index) => (
          <div key={id} className="relative">
            <button
              type="button"
              aria-label={t('Photo {n}', { n: index + 1 })}
              aria-pressed={id === chosen}
              onClick={() => setChosen(id)}
              className="block w-full press"
            >
              <Photo id={id} alt="" className="h-37.5 w-full rounded-card" />
              <PhotoSource id={id} className="absolute bottom-2 left-2" />
            </button>
            {id === chosen && (
              <span className="pointer-events-none absolute top-2 left-2 flex size-9.5 pop-in items-center justify-center rounded-full bg-coral">
                <Icon name="check" className="size-5.5" />
              </span>
            )}
            <RoundButton
              icon="expand"
              label={t('Open photo {n}', { n: index + 1 })}
              className="absolute top-1.5 right-1.5"
              onClick={() =>
                openViewer(
                  ids.map((other, place) => ({ id: other, alt: t('Photo {n}', { n: place + 1 }) })),
                  index,
                  [{ name: t('Choose this one'), run: (at) => setChosen(ids[at]!) }],
                )
              }
            />
          </div>
        ))}
        {/* Empty places for photos that are still loading */}
        {Array.from({ length: Math.max(0, loading) }, (_, index) => (
          <Waiting key={index} className="h-37.5 rounded-card" />
        ))}
      </div>
      {!ids.length && !loading && (
        <p className="px-5">{t('No photos found. Try Google, or use your own photo.')}</p>
      )}
      <Actions tone="cream">
        <Button
          look="main"
          disabled={!chosen}
          onClick={async () => {
            const use = async () => {
              if (await db.photos.get(chosen)) await pickPhoto(dish.id, chosen);
            };
            if (await saveWithToast(use, t('Photo changed'))) goBack(back);
          }}
        >
          {t('Use this photo')}
        </Button>
        <SideBySide>
          <WebButton href={googleImages(dish.name)}>{t('Search on Google')}</WebButton>
          <FileButton icon="camera" onFiles={(files) => void chooseOwn(files)}>
            {t('My own photo')}
          </FileButton>
        </SideBySide>
      </Actions>
    </Page>
  );
}
