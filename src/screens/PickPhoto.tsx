import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState } from 'react';
import type { FoundPhoto, GuestPhoto } from '../../shared/types';
import { Button, FileButton, RoundButton, WebButton } from '../components/Button';
import { Field, Form } from '../components/Form';
import { Icon } from '../components/Icon';
import { Actions, Band, Page, PageTitle, SideBySide } from '../components/Page';
import { Photo, PhotoLabel, PhotoSource, Waiting } from '../components/Photo';
import { db, type Dish } from '../data/db';
import { pickPhoto } from '../data/menus';
import { problemOf } from '../lib/api';
import { goBack } from '../lib/navigation';
import { sortGuestPhotos } from '../lib/guests';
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
  const [attempt, setAttempt] = useState(0);
  const back = `/dish/${dish.id}`;
  const { name, look, kind, menuId, description, ingredients } = dish;
  const [words, setWords] = useState(look || name);
  const menu = useLiveQuery(
    async () => (dish.menuId ? await db.menus.get(dish.menuId) : undefined),
    [dish.menuId],
  );
  const known = dish.photoIds.length;

  useEffect(() => {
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
  }, [name, look, kind, menuId, description, ingredients, known, attempt]);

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
          setAttempt(attempt + 1);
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
            if (!toKey(words) || toKey(words) === toKey(look || name)) return;
            setIds(dish.photoIds);
            void searchAgain(dish.id, words);
          }}
        >
          <Field
            label={t('Search for')}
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
      </Band>
      {menu?.place && (
        <GuestPhotos
          photos={menu.place.photos}
          dish={dish}
          onPicked={(id) => {
            setIds((list) => (list.includes(id) ? list : [id, ...list]));
            setChosen(id);
          }}
        />
      )}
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

// How many photos of guests are shown at first, and added with every tap on "More".
const SOME = 6;

type GuestProps = {
  photos: GuestPhoto[];
  dish: Dish;
  onPicked: (photoId: string) => void;
};

// Photos that guests took at this café. Showing them costs no searches.
function GuestPhotos({ photos, dish, onPicked }: GuestProps) {
  const [amount, setAmount] = useState(SOME);
  const [ids, setIds] = useState<Record<string, string | null>>({});
  const { key, name, description, ingredients } = dish;
  const sorted = useMemo(
    () => sortGuestPhotos(photos, { key, name, description, ingredients }),
    [photos, key, name, description, ingredients],
  );
  const shown = sorted.slice(0, amount);

  useEffect(() => {
    let left = false;
    void (async () => {
      for (const { guest } of sorted.slice(0, amount)) {
        const { url } = guest.photo;
        // A photo that cannot be copied is simply not offered.
        const id = await keepPhoto(guest.photo, 'review').catch(() => null);
        if (left) return;
        setIds((before) => ({ ...before, [url]: id }));
      }
    })();
    return () => {
      left = true;
    };
  }, [sorted, amount]);

  if (!photos.length) return null;
  return (
    <section className="px-4 pt-3">
      <h2 className="mx-1 mb-2.5 script text-section text-green">{t('From guests here')}</h2>
      <div className="grid grid-cols-3 gap-2.5">
        {shown.map(({ guest, points }, index) => {
          const id = ids[guest.photo.url];
          if (id === null) return null;
          if (!id) return <Waiting key={guest.photo.url} className="h-24 rounded-button" />;
          return (
            <button
              key={guest.photo.url}
              type="button"
              aria-label={guest.caption || guest.shows || t('Guest photo {n}', { n: index + 1 })}
              onClick={() => onPicked(id)}
              className="relative press"
            >
              <Photo id={id} alt="" className="h-24 w-full rounded-button" />
              {/* The guest wrote about this very dish */}
              {points > 0 && (
                <PhotoLabel className="absolute bottom-1.5 left-1.5">{t('Match')}</PhotoLabel>
              )}
            </button>
          );
        })}
      </div>
      {sorted.length > amount && (
        <button
          type="button"
          className="mx-1 mt-1 min-h-11 press font-extrabold underline underline-offset-3"
          onClick={() => setAmount(amount + SOME)}
        >
          {t('More from guests')}
        </button>
      )}
    </section>
  );
}
