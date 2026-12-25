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
  // One or two words for the label on the photo.
  label: string;
  // A warning for below the dish. Empty if the photo surely belongs to it.
  note: string;
};

// Says in a few words where a photo came from, on which website it was, and how sure it is.
export async function photoSource(id: string): Promise<Source | null> {
  const photo = await db.photos.get(id);
  if (!photo) return null;
  if (photo.own) return { name: t('My photo'), site: '', label: t('My photo'), note: '' };
  const from = photo.from ?? (await guessFrom(photo));
  if (from === 'review')
    return {
      name: t('Google review'),
      site: '',
      label: t('Review'),
      note: t('Photo from a review, it might be another dish'),
    };
  const site = siteOf(photo);
  if (from === 'website') return { name: t('Their website'), site, label: t('Website'), note: '' };
  // The spare photo service is not Google.
  const label = t('Online search');
  return site.endsWith('pexels.com')
    ? { name: 'Pexels', site: '', label, note: t('Photo from Pexels, just an example') }
    : {
        name: t('Google Images'),
        site,
        label,
        note: t('Photo from Google Images, the least reliable'),
      };
}

export const usePhotoSource = (id?: string) =>
  useLiveQuery(() => (id ? photoSource(id) : null), [id]);
