import { useState } from 'react';
import { FileButton } from '../components/Button';
import { CafeField } from '../components/CafeField';
import { Chips } from '../components/Form';
import { Actions, Band, Page, PageTitle } from '../components/Page';
import { useNewMenu } from '../lib/use-new-menu';
import { Problem } from './Problem';
import { t, type Text } from '../lib/i18n';

// Uber Eats asks for proof of a human, and Glovo sends no dishes without an address.
const STEPS: Text[] = [
  'Open the café in Uber Eats or Glovo',
  'Take screenshots of its menu',
  'Come back and choose them here',
];

const APPS = [
  ['ubereats', 'Uber Eats'],
  ['glovo', 'Glovo'],
] as const;

// Adds a menu from screenshots of a delivery app.
export function Delivery() {
  const { start, busy, problem, clear } = useNewMenu();
  const [app, setApp] = useState<'ubereats' | 'glovo'>('glovo');
  const [cafe, setCafe] = useState('');
  if (problem) return <Problem problem={problem} back="/delivery" onRetry={clear} />;
  return (
    <Page title={t('From Uber Eats or Glovo')} tone="cream" top="peach">
      <Band tone="peach" next="cream">
        <PageTitle title={t('From Uber Eats or Glovo')} tone="peach" back="/add" />
        <ol className="flex flex-col gap-3 px-5">
          {STEPS.map((step, index) => (
            <li key={step} className="flex items-center gap-3">
              <span className="flex size-8.5 shrink-0 items-center justify-center rounded-full bg-milk font-extrabold">
                {index + 1}
              </span>
              {t(step)}
            </li>
          ))}
        </ol>
        <p className="px-5 pt-3">
          {t(
            'These apps don’t let others read their menus from a link, so screenshots are the way in.',
          )}
        </p>
      </Band>
      <div className="px-5 pt-5 pb-4">
        <h2 className="mb-3 script text-section text-green">{t('Where is it from?')}</h2>
        {/* The app decides how prices are marked later */}
        <Chips label={t('App')} hideLabel options={APPS} value={app} onValue={setApp} />
        <CafeField label={t('Café name')} value={cafe} onValue={setCafe} className="mt-5.5" />
        <p className="mt-4">
          {t(
            'Prices will be marked with the app’s name, because they can be different at the café.',
          )}
        </p>
      </div>
      {/* Choosing the screenshots starts reading right away */}
      <Actions tone="cream">
        <FileButton
          look="main"
          icon="camera"
          several
          disabled={busy}
          onFiles={(files) => void start(files, app, cafe)}
        >
          {busy ? t('Opening your pictures') : t('Choose screenshots')}
        </FileButton>
      </Actions>
    </Page>
  );
}
