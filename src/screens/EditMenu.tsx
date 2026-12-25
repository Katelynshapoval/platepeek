import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Button, FileButton, WebButton } from '../components/Button';
import { CafeField } from '../components/CafeField';
import { Confirm } from '../components/Confirm';
import { Field, Switch } from '../components/Form';
import { Gone } from '../components/Gone';
import { Icon } from '../components/Icon';
import { Actions, Band, Page, PageTitle, SideBySide } from '../components/Page';
import type { MenuPage } from '../data/db';
import { useMenu } from '../data/hooks';
import {
  addSet,
  deletePage,
  markOld,
  menuDishes,
  menuPages,
  menuSets,
  renameMenu,
  setFood,
  setPhotos,
} from '../data/menus';
import { go, goBack, replaceWith } from '../lib/navigation';
import { addToMenu, discardMenu, MAX_PAGES } from '../lib/scan';
import { usePictureAddress } from '../lib/use-picture-address';
import { count, menuName } from '../lib/text';
import { fileProblem, type AnyProblem } from '../lib/problems';
import { openViewer } from '../lib/viewer';
import { deleteWithToast, saveWithToast } from '../lib/toast';
import { Problem } from './Problem';
import { t } from '../lib/i18n';

// Renames a menu, adds pages to it, or deletes it.
export function EditMenu({ id }: { id: string }) {
  const menu = useMenu(id);
  const pages = useLiveQuery(() => menuPages(id), [id]);
  const dishes = useLiveQuery(() => menuDishes(id), [id]);
  const sets = useLiveQuery(() => menuSets(id), [id]);
  // Null means that the name was not touched yet.
  const [name, setName] = useState<string | null>(null);
  const [food, setFoodName] = useState<string | null>(null);
  const [asking, setAsking] = useState<'delete' | 'again' | null>(null);
  const [adding, setAdding] = useState(false);
  const [problem, setProblem] = useState<AnyProblem | null>(null);

  if (menu === null) return <Gone to="/menus" />;
  if (!menu || !pages || !dishes || !sets) return null;
  const back = `/menu/${id}`;
  if (problem) return <Problem problem={problem} back={back} onRetry={() => setProblem(null)} />;

  // Favourites and notes are lost with the menu, so the question mentions them.
  const saved = dishes.filter((dish) => dish.saved).length;
  const notes = dishes.filter((dish) => dish.note).length;
  const lost = [saved > 0 && count(saved, 'favourite'), notes > 0 && count(notes, 'note')];

  // New pages are read right away on the reading screen, which knows which ones are new.
  const addFiles = async (files: File[]) => {
    setAdding(true);
    try {
      await addToMenu(id, files);
      void replaceWith(`/scan/${id}?new=${(pages.at(-1)?.order ?? -1) + 1}`);
    } catch (error) {
      setProblem(fileProblem(error));
      setAdding(false);
    }
  };

  // Shows the photographed pages large, starting with this one.
  const openPage = (page: MenuPage, index: number) => {
    const pictures = pages.filter(({ picture }) => picture);
    openViewer(
      pictures.map(({ picture }, place) => ({ picture, alt: t('Page {n}', { n: place + 1 }) })),
      pictures.indexOf(page),
      [
        {
          name: t('Delete this page'),
          danger: true,
          run: (at) => {
            const { id: pageId } = pictures[at] ?? pages[index]!;
            const gone = dishes.filter((dish) => dish.pageId === pageId);
            const hearts = gone.filter((dish) => dish.saved).length;
            // Favourites are named too, because they go with the page.
            const things = [
              gone.length > 0 && count(gone.length, 'dish'),
              hearts > 0 && count(hearts, 'favourite'),
            ].filter(Boolean);
            const done = things.length
              ? t('Page deleted, with {things}', { things: things.join(', ') })
              : t('Page deleted');
            return deleteWithToast(() => deletePage(pageId), done);
          },
        },
      ],
    );
  };

  // Saves the two fields that were touched.
  const save = async () => {
    if (name !== null) await renameMenu(id, name.trim());
    if (food !== null) await setFood(id, food);
  };

  return (
    <Page title={t('Edit menu')} tone="cream" top="sage">
      <Band tone="sage" next="cream" shape={1}>
        <PageTitle title={t('Edit menu')} tone="sage" back={back} />
        <div className="px-5">
          <CafeField
            label={t('Café name')}
            menuId={id}
            value={name ?? menu.cafe}
            onValue={setName}
          />
          <Field
            label={t('What kind of food is it?')}
            placeholder={t('Crêpes, pizza…')}
            hint={t('Changing it looks for new photos.')}
            value={food ?? menu.food}
            maxLength={80}
            onValue={setFoodName}
            className="mt-3.5"
          />
          <div className="mt-3.5">
            <Switch
              label={t('Suggest photos of dishes')}
              hint={t('You can also add them later.')}
              on={!menu.noPhotos}
              onChange={(on) => void setPhotos(id, on)}
            />
          </div>
        </div>
      </Band>
      {/* The photographed pages */}
      <div className="px-5 pt-4 pb-4">
        <h2 className="mb-3 script text-section text-green">{t('Pages')}</h2>
        <div className="flex flex-wrap gap-2.5">
          {pages.map((page, index) => (
            <PagePicture
              key={page.id}
              page={page}
              number={index + 1}
              onOpen={() => openPage(page, index)}
            />
          ))}
          {pages.length < MAX_PAGES && (
            <FileButton
              icon="plus"
              several
              disabled={adding}
              onFiles={(files) => void addFiles(files)}
              className="flex h-33.5 w-27.5 press flex-col items-center justify-center gap-2 rounded-field bg-leaf px-2 text-center font-extrabold"
            >
              {t('Add a page')}
            </FileButton>
          )}
        </div>
      </div>
      {/* Every set menu is changed on a page of its own */}
      {sets.length > 0 && (
        <div className="px-5 pt-1 pb-5">
          <h2 className="mb-3 script text-section text-green">
            {sets.length > 1 ? t('Set menus') : t('Set menu')}
          </h2>
          <div className="flex flex-col gap-2">
            {sets.map((set) => (
              <button
                key={set.id}
                type="button"
                onClick={() => go(`/set/${set.id}/edit`)}
                className="flex min-h-14 w-full press items-center gap-3 rounded-2xl bg-milk px-3.5 py-2 text-left"
              >
                <span className="min-w-0 flex-1 font-extrabold wrap-break-word">{set.name}</span>
                <span className="shrink-0 tabular-nums">{set.price}</span>
                <Icon name="edit" className="size-5" />
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="flex flex-col gap-2.5 px-5 pb-4">
        <h2 className="mb-0.5 script text-section text-green">{t('Something missing?')}</h2>
        <SideBySide>
          <Button icon="plus" to={`/menu/${id}/add`}>
            {t('Add a dish')}
          </Button>
          <Button icon="plus" onClick={async () => go(`/set/${await addSet(id)}/edit`)}>
            {t('Add a set menu')}
          </Button>
        </SideBySide>
        {pages.length > 0 && (
          <SideBySide>
            <Button onClick={() => setAsking('again')}>{t('Read the whole menu again')}</Button>
          </SideBySide>
        )}
      </div>
      {/* Deleting asks first, in the place of the buttons */}
      <Actions tone="cream">
        {asking === 'again' ? (
          <Confirm
            question={t('Read it again?')}
            yes={t('Read again')}
            safe
            onNo={() => setAsking(null)}
            onYes={async () => {
              await markOld(id);
              void replaceWith(`/scan/${id}?again`);
            }}
          >
            {t(
              'This costs as much as a new scan. Hearts, notes and your own photos stay, but other changes to dishes are replaced.',
            )}
          </Confirm>
        ) : asking ? (
          <Confirm
            question={t('Delete {name}?', { name: menuName(menu) })}
            yes={t('Delete')}
            onNo={() => setAsking(null)}
            onYes={async () => {
              await replaceWith('/menus');
              await deleteWithToast(() => discardMenu(id), t('Menu deleted'));
            }}
          >
            {t('All its dishes are deleted too.')}
            {(saved > 0 || notes > 0) &&
              ` ${t('That includes: {things}.', { things: lost.filter(Boolean).join(', ') })}`}
          </Confirm>
        ) : (
          <>
            <Button
              look="main"
              onClick={async () => {
                const untouched = name === null && food === null;
                if (untouched || (await saveWithToast(save, t('Changes saved')))) goBack(back);
              }}
            >
              {t('Save changes')}
            </Button>
            <Button onClick={() => setAsking('delete')}>{t('Delete this menu')}</Button>
          </>
        )}
      </Actions>
    </Page>
  );
}

type PageProps = { page: MenuPage; number: number; onOpen: () => void };

// A small picture of one photographed page. A website has only its address.
function PagePicture({ page, number, onOpen }: PageProps) {
  const address = usePictureAddress(page.picture ?? null);
  if (page.link)
    return (
      <div className="flex w-full">
        <WebButton icon="link" href={page.link}>
          {t('Open the website')}
        </WebButton>
      </div>
    );
  return (
    <figure className="w-27.5">
      <button
        type="button"
        aria-label={t('Open page {n}', { n: number })}
        onClick={onOpen}
        className="block h-33.5 w-full press overflow-hidden rounded-field bg-peach"
      >
        {address && <img src={address} alt="" className="size-full object-cover object-top" />}
      </button>
      <figcaption className="mt-1.5">{t('Page {n}', { n: number })}</figcaption>
    </figure>
  );
}
