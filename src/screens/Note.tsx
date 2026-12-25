import { useState } from 'react';
import { Button } from '../components/Button';
import { Confirm } from '../components/Confirm';
import { DishPicture } from '../components/DishPicture';
import { TextArea } from '../components/Form';
import { Actions, Band, Page, PageTitle, SideBySide } from '../components/Page';
import type { Dish } from '../data/db';
import { editDish } from '../data/menus';
import { goBack } from '../lib/navigation';
import { saveWithToast } from '../lib/toast';
import { t } from '../lib/i18n';

// Writes, changes or deletes the note about a dish.
export function Note({ dish }: { dish: Dish }) {
  const [note, setNote] = useState(dish.note);
  const [asking, setAsking] = useState(false);
  const back = `/dish/${dish.id}`;

  // An emptied note counts as deleted, and an unchanged one is not saved again.
  const save = async (text: string) => {
    const note = text.trim();
    const done = note ? t('Note saved') : t('Note deleted');
    if (note === dish.note) goBack(back);
    else if (await saveWithToast(() => editDish(dish.id, { note }), done)) goBack(back);
  };

  return (
    <Page title={t('My note')} tone="sage" top="cream">
      {/* Shows which dish the note is about */}
      <Band tone="cream" next="sage">
        <PageTitle title={t('My note')} tone="cream" back={back} />
        <div className="flex items-center gap-3.5 px-5">
          <DishPicture dish={dish} className="h-15 w-18 shrink-0 rounded-field text-xs" />
          <div className="min-w-0">
            <div className="font-extrabold wrap-break-word">{dish.name}</div>
            {dish.cafe}
          </div>
        </div>
      </Band>
      <div className="px-5 pt-5 pb-4">
        <TextArea
          label={t('What did you think?')}
          placeholder={t('Very good, but a bit salty')}
          value={note}
          onValue={setNote}
        />
        <p className="mt-3">{t('Only you can see this.')}</p>
      </div>
      <Actions tone="sage">
        {asking ? (
          <Confirm
            question={t('Delete this note?')}
            yes={t('Delete')}
            onNo={() => setAsking(false)}
            onYes={() => void save('')}
          >
            {t('You can’t undo this.')}
          </Confirm>
        ) : (
          <SideBySide>
            {dish.note && <Button onClick={() => setAsking(true)}>{t('Delete note')}</Button>}
            <Button look="main" onClick={() => void save(note)}>
              {t('Save note')}
            </Button>
          </SideBySide>
        )}
      </Actions>
    </Page>
  );
}
