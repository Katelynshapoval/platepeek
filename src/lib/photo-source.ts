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

// Says in a few words where a photo came from, and on which website it was.
export async function photoSource(id: string) {
  const photo = await db.photos.get(id);
  if (!photo) return null;
  if (photo.own) return { name: t('My photo'), site: '' };
  const from = photo.from ?? (await guessFrom(photo));
  if (from === 'review') return { name: t('Google review'), site: '' };
  const site = siteOf(photo);
  if (from === 'website') return { name: t('Their website'), site };
  // The spare photo service is not Google.
  return site.endsWith('pexels.com')
    ? { name: 'Pexels', site: '' }
    : { name: t('Google Images'), site };
}

export const usePhotoSource = (id?: string) =>
  useLiveQuery(() => (id ? photoSource(id) : null), [id]);
