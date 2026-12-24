import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Button, FileButton } from '../components/Button';
import { Confirm } from '../components/Confirm';
import { Field } from '../components/Form';
import { Gone } from '../components/Gone';
import { Actions, Band, Page, PageTitle } from '../components/Page';
import type { MenuPage } from '../data/db';
import { useMenu } from '../data/hooks';
import { deleteMenu, menuDishes, menuPages, renameMenu } from '../data/menus';
import { go, goBack, replaceWith } from '../lib/navigation';
import { addToMenu, MAX_PAGES, stopReading } from '../lib/scan';
import { usePictureAddress } from '../lib/use-picture-address';
import { count, menuName } from '../lib/text';
import { fileProblem, type AnyProblem } from '../lib/problems';
import { saveWithToast } from '../lib/toast';
import { Problem } from './Problem';

// Renames a menu, adds pages to it, or deletes it.
export function EditMenu({ id }: { id: string }) {
  const menu = useMenu(id);
  const pages = useLiveQuery(() => menuPages(id), [id]);
  const dishes = useLiveQuery(() => menuDishes(id), [id]);
  // Null means that the name was not touched yet.
  const [name, setName] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [adding, setAdding] = useState(false);
  const [problem, setProblem] = useState<AnyProblem | null>(null);

  if (menu === null) return <Gone to="/menus" />;
  if (!menu || !pages || !dishes) return null;
  const back = `/menu/${id}`;
  if (problem) return <Problem problem={problem} back={back} onRetry={() => setProblem(null)} />;

  // Notes on dishes without a heart are lost with the menu, so the question mentions them.
  const lostNotes = dishes.filter((dish) => dish.note && !dish.saved).length;

  // New pages are read right away on the reading screen.
  const addFiles = async (files: File[]) => {
    setAdding(true);
    try {
      await addToMenu(id, files);
      go(`/scan/${id}`);
    } catch (error) {
      setProblem(fileProblem(error));
      setAdding(false);
    }
  };

  return (
    <Page title="Edit menu" tone="cream" top="sage">
      <Band tone="sage" next="cream" shape={1}>
        <PageTitle title="Edit menu" tone="sage" back={back} />
        <div className="px-5">
          <Field label="Café name" value={name ?? menu.cafe} maxLength={80} onValue={setName} />
        </div>
      </Band>
      {/* The photographed pages */}
      <div className="px-5 pt-4 pb-4">
        <h2 className="mb-3 script text-section text-green">Pages</h2>
        <div className="flex flex-wrap gap-2.5">
          {pages.map((page, index) => (
            <PagePicture key={page.id} page={page} number={index + 1} />
          ))}
          {pages.length < MAX_PAGES && (
            <FileButton
              icon="plus"
              several
              disabled={adding}
              onFiles={(files) => void addFiles(files)}
              className="flex h-33.5 w-27.5 press flex-col items-center justify-center gap-2 rounded-field bg-leaf font-extrabold"
            >
              Add a page
            </FileButton>
          )}
        </div>
      </div>
      {/* Deleting asks first, in the place of the buttons */}
      <Actions tone="cream">
        {asking ? (
          <Confirm
            question={`Delete ${menuName(menu)}?`}
            yes="Delete"
            onNo={() => setAsking(false)}
            onYes={async () => {
              replaceWith('/menus');
              await stopReading(id);
              await saveWithToast(() => deleteMenu(id), 'Menu deleted');
            }}
          >
            You can’t undo this. Dishes you saved stay in Favourites.
            {lostNotes > 0 && ` ${count(lostNotes, 'note')} on other dishes will be deleted.`}
          </Confirm>
        ) : (
          <>
            <Button
              look="main"
              onClick={async () => {
                const rename = () => renameMenu(id, (name ?? menu.cafe).trim());
                if (name === null || (await saveWithToast(rename, 'Changes saved'))) goBack(back);
              }}
            >
              Save changes
            </Button>
            <Button onClick={() => setAsking(true)}>Delete this menu</Button>
          </>
        )}
      </Actions>
    </Page>
  );
}

// A small picture of one photographed page.
function PagePicture({ page, number }: { page: MenuPage; number: number }) {
  const address = usePictureAddress(page.picture);
  return (
    <figure className="w-27.5">
      <div className="h-33.5 overflow-hidden rounded-field bg-peach">
        {address && <img src={address} alt="" className="size-full object-cover object-top" />}
      </div>
      <figcaption className="mt-1.5">Page {number}</figcaption>
    </figure>
  );
}
