import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { tidy } from './data/menus';
import { takeCodeFromAddress } from './lib/access';
import { setUpInstall } from './lib/install';
import { setUpNavigation } from './lib/navigation';
import { retryFailedPhotos } from './lib/photos';
import './styles.css';

// The private link has to be read before anything else asks the server.
takeCodeFromAddress();
window.addEventListener('hashchange', takeCodeFromAddress);

setUpNavigation();
setUpInstall();

// Cleans up what the last visit left behind, and looks again for missing photos.
void tidy().then(retryFailedPhotos).catch(console.error);
window.addEventListener('online', () => void retryFailedPhotos());

// Stores the app for use without internet. Not while developing, because it would hide changes.
if (import.meta.env.PROD && 'serviceWorker' in navigator)
  void navigator.serviceWorker.register('/sw.js');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
