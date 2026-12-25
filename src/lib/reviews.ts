import type { Review } from '../../shared/types';
import { locale } from './i18n';

// The average with one digit, such as "4.6" or in Spanish "4,6".
export const averageStars = (reviews: Pick<Review, 'stars'>[], language = locale()) =>
  (reviews.reduce((sum, { stars }) => sum + stars, 0) / reviews.length).toLocaleString(language, {
    maximumFractionDigits: 1,
  });
