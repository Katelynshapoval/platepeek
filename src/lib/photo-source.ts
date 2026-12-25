import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Photo } from '../data/db';
import { t } from './i18n';

// The website without "www.", such as "vips.es".
const siteOf = ({ site, url }: Photo) =>
  (site || (URL.canParse(url) ? new URL(url).hostname : '')).replace(/^www\./, '');

// Photos saved before the app remembered where they came from can still be told apart.
async function guessFrom({ url }: Photo): Promise<Photo['from']> {
  if (/^https:\/\/lh\d+\.googleusercontent\.com\//.test(url)) return 'review';
  const web = await db.dishes.filter(({ webPhoto }) => webPhoto?.url === url).first();
  return web ? 'website' : 'search';
}

type Source = {
  name: string;
  site: string;
  // A warning for photos that may show something else.
  doubt?: string;
};

// Says in a few words where a photo came from, on which website it was, and how sure it is.
export async function photoSource(id: string): Promise<Source | null> {
  const photo = await db.photos.get(id);
  if (!photo) return null;
  if (photo.own) return { name: t('My photo'), site: '' };
  const from = photo.from ?? (await guessFrom(photo));
  if (from === 'review')
    return { name: t('Google review'), site: '', doubt: t('Might be another dish') };
  const site = siteOf(photo);
  if (from === 'website') return { name: t('Their website'), site };
  // The spare photo service is not Google.
  const doubt = t('Least reliable, just an example');
  return site.endsWith('pexels.com')
    ? { name: 'Pexels', site: '', doubt }
    : { name: t('Google Images'), site, doubt };
}

export const usePhotoSource = (id?: string) =>
  useLiveQuery(() => (id ? photoSource(id) : null), [id]);
