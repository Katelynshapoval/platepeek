import { useEffect, useRef, useState } from 'react';
import { Button } from '../components/Button';
import { Field, Form } from '../components/Form';
import { Gone } from '../components/Gone';
import { Actions, Band, Page, PageTitle } from '../components/Page';
import { Waiting } from '../components/Photo';
import type { Menu } from '../data/db';
import { useMenu } from '../data/hooks';
import { t } from '../lib/i18n';
import type { AnyProblem } from '../lib/problems';
import { count, safeLink } from '../lib/text';
import { takeWebsitePhotos } from '../lib/web-photos';
import { Problem } from './Problem';

export function WebsitePhotos({ id }: { id: string }) {
  const menu = useMenu(id);
  if (menu === null) return <Gone to="/menus" />;
  return menu ? <PhotoLink menu={menu} /> : null;
}

// Takes photos from the café's website for a menu that is already saved.
function PhotoLink({ menu }: { menu: Menu }) {
  const [link, setLink] = useState(() => new URLSearchParams(location.search).get('url') ?? '');
  const [error, setError] = useState('');
  const [result, setResult] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<AnyProblem | null>(null);
  const reading = useRef<AbortController>(undefined);
  const back = `/menu/${menu.id}`;

  // Leaving the page stops the reading.
  useEffect(() => () => reading.current?.abort(), []);

  if (problem) return <Problem problem={problem} back={back} onRetry={() => setProblem(null)} />;

  const take = async () => {
    const address = safeLink(link);
    if (!address) return setError(t('That isn’t a web address. It looks like restaurant.com/menu'));
    const stop = new AbortController();
    reading.current = stop;
    setError('');
    setResult('');
    setBusy(true);
    try {
      const done = await takeWebsitePhotos(menu.id, address, stop.signal);
      if (stop.signal.aborted) return;
      if ('problem' in done) return setProblem(done.problem ?? 'busy');
      if (!done.used) return setResult(t('I found no photos of these dishes there.'));
      setLink('');
      setResult(t('Photos added to {dishes}.', { dishes: count(done.used, 'dish') }));
    } catch {
      if (!stop.signal.aborted) setProblem('busy');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page title={t('Photos from their website')} tone="cream" top="sage">
      <Form className="flex flex-1 flex-col" onSubmit={() => !busy && void take()}>
        <Band tone="sage" next="cream" shape={1}>
          <PageTitle title={t('Photos from their website')} tone="sage" back={back} />
          <div className="px-5">
            <Field
              label={t('Link to the menu')}
              placeholder={t('restaurant.com/menu')}
              type="url"
              inputMode="url"
              autoCapitalize="none"
              maxLength={1000}
              value={link}
              onValue={setLink}
              error={error}
            />
          </div>
        </Band>
        <div className="flex flex-col gap-3 px-5 pt-5 pb-4">
          <div role="status">
            {busy && <Waiting className="mb-3 h-24 rounded-card" />}
            <p className="font-extrabold">
              {busy ? t('Looking for photos on their website') : result}
            </p>
          </div>
          <p>{t('The same dishes get their photo. Names, prices and notes stay as they are.')}</p>
          <p>{t('One link is enough, also if the menu has a page for each kind of dish.')}</p>
        </div>
        <Actions tone="cream">
          <Button look="main" type="submit" disabled={!link.trim() || busy}>
            {t('Use these photos')}
          </Button>
        </Actions>
      </Form>
    </Page>
  );
}
