import { useEffect, useState } from 'react';
import { Button, FileButton, PILL, CoverBackButton } from '../components/Button';
import { Flower, Wave } from '../components/Decoration';
import { NoteCard } from '../components/NoteCard';
import { Actions, Page, SideBySide } from '../components/Page';
import { PhotoStrip } from '../components/PhotoStrip';
import type { Dish } from '../data/db';
import { toggleFavourite } from '../lib/favourites';
import { goBack, useOnline } from '../lib/navigation';
import { addOwnPhoto, wantPhotos } from '../lib/photos';
import { priceLabel } from '../lib/text';
import { fileProblem, type AnyProblem } from '../lib/problems';
import { toast } from '../lib/toast';
import { Problem } from './Problem';

// One dish from a menu, with its photos, price and note.
export function DishView({ dish }: { dish: Dish }) {
  const [problem, setProblem] = useState<AnyProblem | null>(null);
  const online = useOnline();
  const waiting = dish.photoState === 'waiting' && online;
  // Asks for photos if the dish was opened before the list could do it.
  useEffect(() => {
    if (waiting) wantPhotos(dish.id);
  }, [waiting, dish.id]);

  const addPhoto = async ([file]: File[]) => {
    try {
      if (!file) return;
      await addOwnPhoto(dish.id, file);
      toast('Photo added');
    } catch (error) {
      setProblem(fileProblem(error));
    }
  };

  const back = dish.menuId ? `/menu/${dish.menuId}` : '/favourites';
  if (problem)
    return <Problem problem={problem} back={`/dish/${dish.id}`} onRetry={() => setProblem(null)} />;

  const price = priceLabel(dish);
  // For example "€8.50 at Café Marlow", or only the part that is known.
  const where = [price, dish.cafe && `${price ? 'at' : 'At'} ${dish.cafe}`]
    .filter(Boolean)
    .join(' ');
  return (
    <Page title={dish.name} tone="sage">
      <div className="relative">
        <PhotoStrip dish={dish} waiting={waiting} />
        <Wave tone="sage" shape={1} />
        <CoverBackButton onClick={() => goBack(back)} />
        <FileButton
          icon="camera"
          className={`${PILL} absolute! top-4 right-3.5`}
          onFiles={(files) => void addPhoto(files)}
        >
          Add my photo
        </FileButton>
        <Flower color="cream" className="absolute right-6 bottom-0" />
      </div>
      <div className="px-5 pt-2 pb-16">
        <h1 className="script text-title wrap-break-word">{dish.name}</h1>
        {where && <p className="mt-1.5 text-price font-extrabold tabular-nums">{where}</p>}
        {/* Ingredients that are not on the menu are marked as a guess */}
        {dish.ingredients && (
          <div className="mt-6">
            <h2 className="font-extrabold">{dish.printed ? 'Made with' : 'Usually made with'}</h2>
            <p className="wrap-break-word">{dish.ingredients}</p>
          </div>
        )}
        <NoteCard dish={dish} />
      </div>
      {/* Edit and heart always stay in reach of the thumb */}
      <Actions tone="cream" icing>
        <SideBySide>
          <Button icon="edit" to={`/dish/${dish.id}/edit`}>
            Edit
          </Button>
          <Button
            look="main"
            icon="heart"
            iconFilled={dish.saved === 1}
            aria-pressed={dish.saved === 1}
            onClick={() => void toggleFavourite(dish)}
          >
            {dish.saved ? 'Saved' : 'Save'}
          </Button>
        </SideBySide>
      </Actions>
    </Page>
  );
}
