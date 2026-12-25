import { useState } from 'react';
import { Button } from '../components/Button';
import { Field, Form } from '../components/Form';
import { Actions, Band, Page, PageTitle } from '../components/Page';
import { isDelivery, safeLink } from '../lib/text';
import { useNewMenu } from '../lib/use-new-menu';
import { Problem } from './Problem';
import { t } from '../lib/i18n';

// Adds a menu from a café's website. The link can also be filled in already.
export function WebLink() {
  const { startWeb, busy, problem, clear } = useNewMenu();
  const [link, setLink] = useState(() => new URLSearchParams(location.search).get('url') ?? '');
  const [error, setError] = useState('');
  const [screenshots, setScreenshots] = useState(false);
  if (problem) return <Problem problem={problem} back="/link" onRetry={clear} />;
  return (
    <Page title={t('From a website')} tone="cream" top="sage">
      <Form
        className="flex flex-1 flex-col"
        onSubmit={() => {
          const address = safeLink(link);
          const delivery = !!address && isDelivery(address);
          setScreenshots(delivery);
          if (delivery)
            setError(
              t('Glovo and Uber Eats don’t let apps read their links. Use screenshots instead.'),
            );
          else if (address) void startWeb(address);
          else setError(t('That isn’t a web address. It looks like restaurant.com/menu'));
        }}
      >
        <Band tone="sage" next="cream" shape={1}>
          <PageTitle title={t('From a website')} tone="sage" back="/" />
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
            {screenshots && (
              <div className="mt-3 flex">
                <Button to="/delivery">{t('Use screenshots')}</Button>
              </div>
            )}
          </div>
        </Band>
        <div className="flex flex-col gap-3 px-5 pt-5 pb-4">
          <p>
            {t(
              'Open the menu on the café’s website, copy its address and paste it here. PDF menus work too.',
            )}
          </p>
          <p>
            {t(
              'If the website shows photos of its dishes, you’ll see those instead of searched ones.',
            )}
          </p>
        </div>
        <Actions tone="cream">
          <Button look="main" type="submit" disabled={!link.trim() || busy}>
            {t('Read this menu')}
          </Button>
        </Actions>
      </Form>
    </Page>
  );
}
