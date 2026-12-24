// The offer is shown only once.
const SEEN = 'platepeek-install-seen';

type InstallEvent = Event & { prompt: () => Promise<unknown> };

let installEvent: InstallEvent | null = null;

// Android offers its own install window, which can be opened later from a button.
export function setUpInstall() {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installEvent = event as InstallEvent;
  });
}

const isInstalled = () => matchMedia('(display-mode: standalone)').matches;
const isPhone = () => matchMedia('(pointer: coarse)').matches;

export const shouldOfferInstall = () => isPhone() && !isInstalled() && !localStorage.getItem(SEEN);

export const markInstallSeen = () => localStorage.setItem(SEEN, '1');

// Returns false if the phone has no install window, as on iPhone.
export async function openInstallWindow() {
  if (!installEvent) return false;
  await installEvent.prompt();
  installEvent = null;
  return true;
}
