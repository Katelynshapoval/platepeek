import { useState } from 'react';
import type { Review } from '../../shared/types';
import { locale, t } from '../lib/i18n';
import { isCalm } from '../lib/motion';
import { averageStars } from '../lib/reviews';
import { count, safeLink } from '../lib/text';
import { PILL } from './Button';
import { Icon } from './Icon';

// Five stars, of which some are filled. The number is read out by screen readers.
export function Stars({ stars }: { stars: number }) {
  return (
    <span role="img" aria-label={t('{n} of 5 stars', { n: stars })} className="flex shrink-0">
      {[1, 2, 3, 4, 5].map((star) => (
        <Icon
          key={star}
          name="star"
          filled
          className={`size-4.5 ${star <= Math.round(stars) ? 'text-honey' : 'text-leaf'}`}
        />
      ))}
    </span>
  );
}

// A short line for lists, such as "★ 4.6 (5)".
export function StarLine({ reviews }: { reviews: Review[] }) {
  const words = `${averageStars(reviews)}, ${count(reviews.length, 'review')}`;
  return (
    <span className="flex items-center gap-1 text-sm font-extrabold tabular-nums">
      <Icon name="star" filled className="size-4 text-honey" />
      <span className="sr-only">{words}</span>
      <span aria-hidden="true">
        {averageStars(reviews)} ({reviews.length})
      </span>
    </span>
  );
}

// The same line as a button near the price, which leads down to the reviews.
export function ReviewsLink({ reviews }: { reviews: Review[] }) {
  if (!reviews.length) return null;
  const show = () =>
    document
      .getElementById('reviews')
      ?.scrollIntoView({ behavior: isCalm() ? 'auto' : 'smooth', block: 'start' });
  return (
    <button type="button" className={`${PILL} mt-3`} onClick={show}>
      <Icon name="star" filled className="size-5 text-honey" />
      {averageStars(reviews)}
      <span className="underline underline-offset-3">{count(reviews.length, 'review')}</span>
    </button>
  );
}

// So many reviews are shown before a tap on "Show more".
const FEW = 2;

// What guests wrote on Google Maps about one dish.
export function Reviews({ reviews }: { reviews: Review[] }) {
  const [all, setAll] = useState(false);
  if (!reviews.length) return null;
  const shown = all ? reviews : reviews.slice(0, FEW);
  return (
    <section id="reviews" className="mt-6 scroll-mt-4">
      <h2 className="script text-section">{t('What guests say')}</h2>
      <p className="mt-1 mb-3 flex flex-wrap items-center gap-x-2">
        <Stars stars={Number(averageStars(reviews, 'en'))} />
        <strong className="tabular-nums">{averageStars(reviews)}</strong>
        <span>{t('Google reviews that mention it')}</span>
      </p>
      <div className="flex flex-col gap-2.5">
        {shown.map((review) => (
          <ReviewCard key={review.id} review={review} />
        ))}
      </div>
      {reviews.length > FEW && (
        <button
          type="button"
          className="mt-1 min-h-11 press font-extrabold underline underline-offset-3"
          onClick={() => setAll(!all)}
        >
          {all ? t('Show fewer') : t('Show all {n}', { n: reviews.length })}
        </button>
      )}
    </section>
  );
}

// Longer texts are cut after a few lines until someone wants to read them.
const LONG = 180;

function ReviewCard({ review }: { review: Review }) {
  const { author, stars, date, text } = review;
  const [open, setOpen] = useState(false);
  const day = Date.parse(date);
  const when = day
    ? new Date(day).toLocaleDateString(locale(), { month: 'long', year: 'numeric' })
    : '';
  // The link is checked, because it becomes something to tap.
  const link = safeLink(review.link);
  return (
    <article className="pop-in rounded-2xl bg-milk p-3.5">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-extrabold wrap-break-word">{author || t('A guest')}</h3>
          {when && <p className="text-sm">{when}</p>}
        </div>
        <Stars stars={stars} />
      </header>
      <p className={`mt-2 wrap-break-word whitespace-pre-line ${open ? '' : 'line-clamp-4'}`}>
        {text}
      </p>
      <div className="flex flex-wrap gap-x-5">
        {(text.length > LONG || text.split('\n').length > 4) && (
          <button
            type="button"
            aria-expanded={open}
            className="min-h-11 press text-sm font-extrabold underline underline-offset-3"
            onClick={() => setOpen(!open)}
          >
            {open ? t('Read less') : t('Read more')}
          </button>
        )}
        {link && (
          <a
            href={link}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-11 press items-center text-sm font-extrabold underline underline-offset-3"
          >
            {t('See it on Google')}
          </a>
        )}
      </div>
    </article>
  );
}
