import { Button } from '../components/Button';
import { Message } from '../components/Message';
import { markInstallSeen, openInstallWindow } from '../lib/install';
import { t } from '../lib/i18n';

// iPhones have no install window, so they get a written explanation.
const isApple = /iPhone|iPad|Macintosh/.test(navigator.userAgent);

// Shown once on a phone, before the first scan, because an installed app keeps its menus better.
export function Install({ onDone }: { onDone: () => void }) {
  const finish = () => {
    markInstallSeen();
    onDone();
  };
  return (
    <Message
      tone="sage"
      art="phone"
      title={t('Put it on your phone')}
      actions={
        <>
          {!isApple && (
            <Button look="main" onClick={async () => (await openInstallWindow()) && finish()}>
              {t('Add to my phone')}
            </Button>
          )}
          <Button onClick={finish}>{t('Not now')}</Button>
        </>
      }
    >
      <p>
        {t('It opens like an app there, and your phone is less likely to clear your saved menus.')}{' '}
        {isApple
          ? t('Tap Share, then Add to Home Screen.')
          : t('If nothing happens, open the browser’s menu and choose Add to Home screen.')}
      </p>
    </Message>
  );
}
