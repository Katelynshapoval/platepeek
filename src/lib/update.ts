import { askToast } from './toast';
import { t } from './i18n';

// Stores the app for use without internet, and notices when a newer version was put online.
export function setUpUpdates() {
  // Without an old version this is the first visit, so there is nothing to announce.
  const hadVersion = !!navigator.serviceWorker.controller;
  let announced = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadVersion || announced) return;
    announced = true;
    // Asks instead of reloading at once, because someone may be typing.
    askToast(t('A new version is ready'), t('Update'), () => location.reload());
  });
  void navigator.serviceWorker.register('/sw.js').then((worker) => {
    // An app on the home screen can stay open for days, so it looks again whenever it is opened.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') worker.update().catch(() => {});
    });
  });
}
