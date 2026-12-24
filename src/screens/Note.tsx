import { useState } from 'react';
import { Button } from '../components/Button';
import { Confirm } from '../components/Confirm';
import { DishPicture } from '../components/DishPicture';
import { TextArea } from '../components/Form';
import { Actions, Band, Page, PageTitle, SideBySide } from '../components/Page';
import type { Dish } from '../data/db';
import { editDish } from '../data/menus';
import { goBack } from '../lib/navigation';

export function Note({ dish }: { dish: Dish }) {
  const [note, setNote] = useState(dish.note);
  const [asking, setAsking] = useState(false);
  const back = `/dish/${dish.id}`;

  const save = async (text: string) => {
    await editDish(dish.id, { note: text.trim() });
    goBack(back);
  };

  return (
    <Page title="My note" tone="sage" top="cream">
      <Band tone="cream" next="sage">
        <PageTitle title="My note" tone="cream" back={back} />
        <div className="flex items-center gap-3.5 px-5">
          <DishPicture dish={dish} className="h-15 w-18 shrink-0 rounded-field text-xs" />
          <div className="min-w-0">
            <div className="font-extrabold wrap-break-word">{dish.name}</div>
            {dish.cafe}
          </div>
        </div>
      </Band>
      <div className="px-5 pt-5 pb-4">
        <TextArea label="What did you think?" value={note} onValue={setNote} />
        <p className="mt-3">Only you can see this.</p>
      </div>
      <Actions tone="sage">
        {asking ? (
          <Confirm
            question="Delete this note?"
            yes="Delete"
            onNo={() => setAsking(false)}
            onYes={() => void save('')}
          >
            You can’t undo this.
          </Confirm>
        ) : (
          <SideBySide>
            {dish.note && <Button onClick={() => setAsking(true)}>Delete note</Button>}
            <Button look="main" onClick={() => void save(note)}>
              Save note
            </Button>
          </SideBySide>
        )}
      </Actions>
    </Page>
  );
}
