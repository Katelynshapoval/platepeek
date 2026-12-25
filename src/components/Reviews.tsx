import { useRef, useState } from 'react';
import type { Review } from '../../shared/types';
import { locale, t } from '../lib/i18n';
import { isCalm } from '../lib/motion';
import { averageStars } from '../lib/reviews';
import { count, safeLink } from '../lib/text';
import { RoundButton } from './Button';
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

// The same line as a button below the price, which leads down to the reviews.
export function ReviewsLink({ reviews }: { reviews: Review[] }) {
  if (!reviews.length) return null;
  const show = () =>
    document
      .getElementById('reviews')
      ?.scrollIntoView({ behavior: isCalm() ? 'auto' : 'smooth', block: 'start' });
  return (
    <button
      type="button"
      className="mt-1.5 flex min-h-11 press items-center gap-2.5"
      onClick={show}
    >
      <span className="flex items-center gap-1 rounded-full bg-milk py-1 pr-3 pl-2 font-extrabold tabular-nums">
        <Icon name="star" filled className="size-5 text-honey" />
        {averageStars(reviews)}
      </span>
      <span className="flex items-center gap-1">
        {count(reviews.length, 'review')}
        <Icon name="next" className="size-4 rotate-90" />
      </span>
    </button>
  );
}

// What guests wrote on Google Maps about one dish, as cards to swipe through.
export function Reviews({ reviews }: { reviews: Review[] }) {
  const strip = useRef<HTMLDivElement>(null);
  const several = reviews.length > 1;

  // Moves one card on, and from the end back to the first.
  const showNext = () => {
    const element = strip.current;
    const [first, second] = element?.children ?? [];
    if (!element || !first || !second) return;
    const step = second.getBoundingClientRect().left - first.getBoundingClientRect().left;
    const atEnd = element.scrollLeft + element.clientWidth >= element.scrollWidth - 2;
    element.scrollTo({
      left: atEnd ? 0 : (Math.round(element.scrollLeft / step) + 1) * step,
      behavior: isCalm() ? 'auto' : 'smooth',
    });
  };

  return (
    <section id="reviews" className="pt-3">
      <div className="flex items-center justify-between gap-3 px-5">
        <h2 className="min-w-0 script text-section">{t('What guests say')}</h2>
        {several && <RoundButton icon="next" label={t('Next review')} onClick={showNext} />}
      </div>
      <p className="mt-1 px-5 text-sm">{t('Google reviews that mention this dish')}</p>
      <div
        ref={strip}
        tabIndex={several ? 0 : undefined}
        role="group"
        aria-label={t('What guests say')}
        className="mt-1.5 no-scrollbar flex snap-x snap-mandatory scroll-px-5 items-start gap-2.5 overflow-x-auto px-5 py-1.5"
      >
        {reviews.map((review) => (
          // The next card peeks in from the side, which shows that there is more.
          <ReviewCard
            key={review.id}
            review={review}
            className={several ? 'min-h-56 w-[86%]' : 'w-full'}
          />
        ))}
      </div>
    </section>
  );
}

// Longer texts are cut after a few lines until someone wants to read them.
const LONG = 180;

function ReviewCard({ review, className }: { review: Review; className: string }) {
  const { author, stars, date, text } = review;
  const [open, setOpen] = useState(false);
  const day = Date.parse(date);
  const when = day
    ? new Date(day).toLocaleDateString(locale(), { month: 'long', year: 'numeric' })
    : '';
  // The link is checked, because it becomes something to tap.
  const link = safeLink(review.link);
  return (
    <article
      className={`flex shrink-0 snap-start flex-col rounded-2xl bg-milk p-3.5 pb-1.5 ${className}`}
    >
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
      <div className="mt-auto flex flex-wrap gap-x-5">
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
