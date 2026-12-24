import { useEffect, useState } from 'react';
import type { FoundPhoto } from '../../shared/types';
import { Button, FileButton, WebButton } from '../components/Button';
import { Icon } from '../components/Icon';
import { Actions, Band, Page, PageTitle, SideBySide } from '../components/Page';
import { Photo, Waiting } from '../components/Photo';
import { db, type Dish } from '../data/db';
import { addPhoto, usePhoto as setMainPhoto } from '../data/menus';
import { problemOf } from '../lib/api';
import { preparePhoto } from '../lib/image';
import { goBack } from '../lib/navigation';
import { keepPhoto, photosFor } from '../lib/photos';
import { googleImages } from '../lib/text';
import { fileProblem } from '../lib/use-new-menu';
import { Problem, type AnyProblem } from './Problem';

// Everything found for a dish, to choose which photo is shown.
export function PickPhoto({ dish }: { dish: Dish }) {
  const [ids, setIds] = useState(dish.photoIds);
  const [loading, setLoading] = useState(0);
  const [chosen, setChosen] = useState(dish.photoIds[0] ?? '');
  const [problem, setProblem] = useState<AnyProblem | null>(null);
  const [attempt, setAttempt] = useState(0);
  const back = `/dish/${dish.id}`;
  const { name, key, kind } = dish;
  const known = dish.photoIds.length;

  useEffect(() => {
    let left = false;
    const load = async (found: FoundPhoto) => {
      try {
        const id = await keepPhoto(found);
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
        const photos = await photosFor({ name, key, kind });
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
  }, [name, key, kind, known, attempt]);

  const useOwn = async ([file]: File[]) => {
    try {
      if (!file) return;
      await setMainPhoto(dish.id, await addPhoto(await preparePhoto(file), true));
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
        onOwnPhoto={(files) => void useOwn(files)}
        onRetry={() => {
          setProblem(null);
          setAttempt(attempt + 1);
        }}
      />
    );

  return (
    <Page title="Pick a photo" tone="cream" top="peach">
      <Band tone="peach" next="cream" shape={1}>
        <PageTitle title="Pick a photo" tone="peach" back={back} />
        <p className="-mt-2 px-5 wrap-break-word">{dish.name}</p>
      </Band>
      <div className="grid grid-cols-2 gap-2.5 px-4 pt-3 pb-4">
        {ids.map((id, index) => (
          <button
            key={id}
            type="button"
            aria-label={`Photo ${index + 1}`}
            aria-pressed={id === chosen}
            onClick={() => setChosen(id)}
            className="relative press"
          >
            <Photo id={id} alt="" className="h-37.5 w-full rounded-card" />
            {id === chosen && (
              <span className="absolute right-2 bottom-2 flex size-9.5 items-center justify-center rounded-full bg-coral">
                <Icon name="check" className="size-5.5" />
              </span>
            )}
          </button>
        ))}
        {Array.from({ length: Math.max(0, loading) }, (_, index) => (
          <Waiting key={index} className="h-37.5 rounded-card" />
        ))}
      </div>
      {!ids.length && !loading && (
        <p className="px-5">No photos found. Try Google, or use your own photo.</p>
      )}
      <Actions tone="cream">
        <Button
          look="main"
          disabled={!chosen}
          onClick={async () => {
            if (await db.photos.get(chosen)) await setMainPhoto(dish.id, chosen);
            goBack(back);
          }}
        >
          Use this photo
        </Button>
        <SideBySide>
          <WebButton href={googleImages(dish.name)}>Search on Google</WebButton>
          <FileButton icon="camera" onFiles={(files) => void useOwn(files)}>
            My own photo
          </FileButton>
        </SideBySide>
      </Actions>
    </Page>
  );
}
