import { useEffect, useRef, useState } from 'react';
import { Button, WebButton } from '../components/Button';
import { Field, Form } from '../components/Form';
import { Actions, Band, Page, PageTitle } from '../components/Page';
import { Photo, Waiting } from '../components/Photo';
import { addFavourite } from '../data/menus';
import { problemOf } from '../lib/api';
import { replaceWith } from '../lib/navigation';
import { keepPhoto, photosFor } from '../lib/photos';
import { googleImages, toKey } from '../lib/text';
import type { AnyProblem } from '../lib/problems';
import { saveWithToast } from '../lib/toast';
import { openViewer } from '../lib/viewer';
import { Problem } from './Problem';
import { t } from '../lib/i18n';

// One large photo and two small ones.
const PHOTOS = 3;

type Result = { name: string; ids: string[]; done: boolean };

// Shows what a dish looks like without scanning a menu. This uses no AI.
export function TypeDish() {
  const [name, setName] = useState(() => new URLSearchParams(location.search).get('dish') ?? '');
  const [result, setResult] = useState<Result | null>(null);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<AnyProblem | null>(null);
  // Answers for an earlier dish are ignored.
  const latest = useRef(0);

  // Finds photos and shows each one as soon as it is there.
  const show = async () => {
    const wanted = name.trim();
    if (!toKey(wanted)) return;
    const turn = ++latest.current;
    const ids: string[] = [];
    setResult({ name: wanted, ids, done: false });
    try {
      for (const found of await photosFor({ name: wanted, look: '', kind: '' })) {
        if (turn !== latest.current) return;
        if (ids.length === PHOTOS) break;
        const id = await keepPhoto(found, 'search').catch(() => null);
        if (id) ids.push(id);
        if (turn === latest.current) setResult({ name: wanted, ids: [...ids], done: false });
      }
      if (turn === latest.current) setResult({ name: wanted, ids: [...ids], done: true });
    } catch (error) {
      if (turn !== latest.current) return;
      setResult(null);
      setProblem(problemOf(error));
    }
  };

  // Coming from Search, the dish is already filled in.
  const started = useRef(false);
  useEffect(() => {
    if (started.current || !name) return;
    started.current = true;
    void show();
  });

  if (problem)
    return (
      <Problem
        problem={problem}
        back="/type"
        dish={name}
        onRetry={() => {
          setProblem(null);
          void show();
        }}
      />
    );

  const nothing = result?.done && !result.ids.length;
  // A photo, a waiting space, or nothing if fewer were found.
  const picture = (index: number, className: string) => {
    const id = result?.ids[index];
    if (id)
      return (
        <button
          type="button"
          aria-label={t('Open photo {n}', { n: index + 1 })}
          className="block w-full press"
          onClick={() =>
            openViewer(
              result.ids.map((photo, place) => ({
                id: photo,
                alt: t('{name}, photo {n}', { name: result.name, n: place + 1 }),
              })),
              index,
            )
          }
        >
          <Photo
            id={id}
            alt={t('{name}, photo {n}', { name: result.name, n: index + 1 })}
            className={className}
          />
        </button>
      );
    return result?.done ? null : <Waiting className={className} />;
  };

  return (
    <Page title={t('What’s the dish?')} tone={result ? 'sage' : 'cream'} top="cream">
      <Band tone="cream" next={result ? 'sage' : undefined}>
        <PageTitle title={t('What’s the dish?')} tone="cream" back="/" />
        <Form
          className="flex flex-col gap-2.5 px-5"
          onSubmit={() => {
            started.current = true;
            void show();
          }}
        >
          <Field
            label={t('Name on the menu')}
            placeholder={t('Spanish omelette')}
            value={name}
            enterKeyHint="search"
            onValue={(value) => {
              // Typing must not start a search on its own.
              started.current = true;
              setName(value);
            }}
          />
          <Button look="main" type="submit" disabled={!toKey(name)}>
            {t('Show me')}
          </Button>
        </Form>
      </Band>
      {result && (
        <>
          <div className="px-4 pt-3 pb-4">
            <h2 className="mb-3 script text-section" role="status">
              {nothing ? t('No photos found') : t('It looks like this')}
            </h2>
            {!nothing && (
              <>
                {/* One large photo and two small ones below */}
                {picture(0, 'rounded-card h-54.5 w-full')}
                <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                  {picture(1, 'h-31 w-full rounded-2xl')}
                  {picture(2, 'h-31 w-full rounded-2xl')}
                </div>
              </>
            )}
          </div>
          <Actions tone="sage">
            {nothing ? (
              <WebButton href={googleImages(result.name)}>{t('Search on Google')}</WebButton>
            ) : (
              <Button
                look="main"
                icon="heart"
                disabled={!result.ids.length || saving}
                onClick={async () => {
                  setSaving(true);
                  latest.current++;
                  const add = () => addFavourite({ name: result.name, photoIds: result.ids });
                  if (await saveWithToast(add, t('Saved to Favourites')))
                    replaceWith('/favourites');
                  else setSaving(false);
                }}
              >
                {t('Save to Favourites')}
              </Button>
            )}
          </Actions>
        </>
      )}
    </Page>
  );
}
