import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState, type ReactNode } from 'react';
import type { Usage } from '../../shared/types';
import { Button, WebButton } from '../components/Button';
import { Flower } from '../components/Decoration';
import { Chips, Field, Form, Switch } from '../components/Form';
import { Actions, Band, Page, PageTitle } from '../components/Page';
import { db } from '../data/db';
import { accessCode, saveLink } from '../lib/access';
import { getUsage, problemOf } from '../lib/api';
import { chooseWantsPhotos, useWantsPhotos } from '../lib/photo-choice';
import { retryFailedPhotos } from '../lib/photos';
import { count, dayName } from '../lib/text';
import { toast } from '../lib/toast';
import { LANGUAGES, locale, setLanguage, t, useLanguage } from '../lib/i18n';

// Very small costs get a third digit, so they do not show as $0.00.
const money = (amount: number) => `$${amount.toFixed(amount && amount < 0.01 ? 3 : 2)}`;

// What scanning has cost, what is left, and the private link.
export function Settings() {
  const language = useLanguage();
  const photos = useWantsPhotos();
  const [usage, setUsage] = useState<Usage | null>(null);
  const [problem, setProblem] = useState('');
  const [linked, setLinked] = useState(!!accessCode());
  const [changing, setChanging] = useState(false);
  const costs = useLiveQuery(() => db.costs.orderBy('at').reverse().toArray());

  // Asks the server for the numbers whenever the phone gets a link.
  useEffect(() => {
    if (!linked) return;
    let left = false;
    getUsage().then(
      (result) => !left && setUsage(result),
      (error: unknown) => {
        if (left) return;
        const code = problemOf(error);
        setProblem(
          code === 'offline'
            ? t('Costs need a connection.')
            : code === 'no-access'
              ? t('Your private link no longer works. Paste a new one below.')
              : t('The costs can’t be shown right now.'),
        );
      },
    );
    return () => {
      left = true;
    };
  }, [linked]);

  if (!costs) return null;
  // The average only counts menus scanned on this phone.
  const total = costs.reduce((sum, { cost }) => sum + cost, 0);

  return (
    <Page title={t('Settings')} tone="cream" top="sage">
      <Band tone="sage" next="cream" shape={1}>
        <PageTitle title={t('Settings')} tone="sage" back="/" />
        <Numbers
          usage={usage}
          average={costs.length ? total / costs.length : null}
          problem={linked ? problem : t('This phone needs your private link to scan menus.')}
        />
      </Band>
      <div className="px-5 pt-4 pb-4">
        {/* Changing it draws the whole app again, so there is nothing to save */}
        <h2 className="mb-2.5 script text-section text-green">{t('Language')}</h2>
        <Chips
          label={t('Language')}
          hideLabel
          options={LANGUAGES}
          value={language ?? 'en'}
          onValue={setLanguage}
        />
        <p className="mt-2.5 mb-6">{t('Menus stay in their own language.')}</p>
        <h2 className="mb-2.5 script text-section text-green">{t('Photos')}</h2>
        {/* Without photos a menu is only text, and uses no photo searches */}
        <Switch
          label={t('Suggest photos of dishes')}
          hint={t('For new menus. Each menu has its own switch too.')}
          on={photos}
          onChange={chooseWantsPhotos}
        />
        <div className="h-6" />
        {costs.length > 0 && (
          <>
            {/* The last five menus and what they cost */}
            <h2 className="mb-2.5 script text-section text-green">{t('Last menus')}</h2>
            <dl className="mb-4 rounded-card bg-milk py-1">
              {costs.slice(0, 5).map(({ menuId, cafe, at, pages, cost }) => (
                <Line
                  key={menuId}
                  name={cafe || t('Menu without a name')}
                  detail={`${dayName(at)}, ${count(pages, 'page')}`}
                  value={money(cost)}
                />
              ))}
            </dl>
          </>
        )}
        <p>{t('AI only reads menus. It never makes pictures.')}</p>
        <h2 className="mt-6 mb-2.5 script text-section text-green">{t('Private link')}</h2>
        {/* The link itself is never shown, only that there is one */}
        {linked && !changing ? (
          <div className="flex items-center justify-between gap-3">
            <p>{t('This phone is linked and can scan menus.')}</p>
            <button
              type="button"
              className="min-h-11 press font-extrabold underline underline-offset-3"
              onClick={() => setChanging(true)}
            >
              {t('Change')}
            </button>
          </div>
        ) : (
          <LinkForm
            onSaved={() => {
              setUsage(null);
              setProblem('');
              setChanging(false);
              // Runs the check again with the new link.
              setLinked(false);
              setTimeout(() => setLinked(true));
              void retryFailedPhotos();
              toast(t('This phone is linked'));
            }}
          />
        )}
      </div>
      {/* Each LangSmith region has its own address. This account is in the region AWS US. */}
      <Actions tone="cream">
        <WebButton icon="link" href="https://aws.smith.langchain.com">
          {t('See details in LangSmith')}
        </WebButton>
      </Actions>
    </Page>
  );
}

type NumbersProps = { usage: Usage | null; average: number | null; problem: string };

// The costs and what is left. Every line is there from the start, so nothing moves when the numbers
// arrive. A problem is shown in the same space.
function Numbers({ usage, average, problem }: NumbersProps) {
  // A turning flower while waiting, and a dash for a number nobody knows.
  const value = (number: number | null | undefined, write: (number: number) => string) => {
    if (number != null) return write(number);
    return usage ? '–' : <Flower color="sage" className="size-5! flower-turn" />;
  };
  return (
    <div className="mx-5 grid rounded-card bg-milk py-1" aria-busy={!usage && !problem}>
      <dl className={`col-start-1 row-start-1 ${problem ? 'invisible' : ''}`}>
        <Line name={t('AI cost this month')} value={value(usage?.month, money)} />
        {average !== null && <Line name={t('Average per menu')} value={money(average)} />}
        <Line name={t('AI credit left')} value={value(usage?.creditLeft, money)} />
        <Line name={t('AI limit left today')} value={value(usage?.leftToday, money)} />
        <Line
          name={t('Photo searches left')}
          value={value(usage?.searchesLeft, (left) => left.toLocaleString(locale()))}
        />
      </dl>
      <p role="status" className="col-start-1 row-start-1 self-center px-4 text-center">
        {problem || (!usage && <span className="sr-only">{t('Checking what is left')}</span>)}
      </p>
    </div>
  );
}

// Accepts a pasted private link, for example in the installed app.
function LinkForm({ onSaved }: { onSaved: () => void }) {
  const [link, setLink] = useState('');
  const [error, setError] = useState('');
  return (
    <Form
      className="flex flex-col gap-2.5"
      onSubmit={() => {
        if (saveLink(link)) onSaved();
        else setError(t('That isn’t a complete PlatePeek link.'));
      }}
    >
      <Field
        label={t('Paste your link')}
        value={link}
        maxLength={300}
        onValue={setLink}
        error={error}
        autoCapitalize="none"
        spellCheck={false}
      />
      <Button look="main" type="submit" disabled={!link.trim()}>
        {t('Link this phone')}
      </Button>
    </Form>
  );
}

// One line with a name on the left and a number on the right.
function Line({ name, detail, value }: { name: string; detail?: ReactNode; value: ReactNode }) {
  return (
    <div className="flex justify-between gap-3 px-4 py-2.5">
      <dt className="min-w-0 wrap-break-word">
        {name}
        {detail && <span className="block text-sm">{detail}</span>}
      </dt>
      <dd className="flex shrink-0 items-center font-extrabold tabular-nums">{value}</dd>
    </div>
  );
}
