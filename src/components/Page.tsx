import type { ReactNode } from 'react';
import { go, goBack, useScrollPlace } from '../lib/navigation';
import { Wave } from './Decoration';
import { RoundButton } from './Button';
import { Icon, type IconName } from './Icon';
import { BACKGROUND, titleColor, type Tone } from './tones';
import { t, type Text } from '../lib/i18n';

type PageProps = { title: string; tone: Tone; top?: Tone; children: ReactNode };

// One screen. "tone" is the colour at the bottom and "top" the colour behind the phone's status bar.
export function Page({ title, tone, top = tone, children }: PageProps) {
  useScrollPlace();
  return (
    <div className={BACKGROUND[top]}>
      <title>{title === 'PlatePeek' ? title : `${title} | PlatePeek`}</title>
      <main
        className={`relative mx-auto flex min-h-dvh max-w-md flex-col pt-safe ${BACKGROUND[tone]}`}
      >
        {children}
      </main>
    </div>
  );
}

type BandProps = {
  tone: Tone;
  next?: Tone;
  shape?: 0 | 1;
  className?: string;
  children: ReactNode;
};

// A coloured part of a screen that ends in icing when another colour follows.
export function Band({ tone, next, shape, className = '', children }: BandProps) {
  return (
    <section className={`relative ${BACKGROUND[tone]} ${next ? 'pb-15' : ''} ${className}`}>
      {children}
      {next && <Wave tone={next} shape={shape} />}
    </section>
  );
}

type TitleProps = { title: string; tone: Tone; back: string };

// The back arrow with the page title below it.
export function PageTitle({ title, tone, back }: TitleProps) {
  return (
    <header className="px-5 pt-3">
      <RoundButton
        icon="back"
        label={t('Back')}
        plain
        className="-ml-3.5"
        onClick={() => goBack(back)}
      />
      <h1 className={`mt-2 mb-3.5 script text-title ${titleColor(tone)}`}>{title}</h1>
    </header>
  );
}

type ActionsProps = {
  tone: Tone;
  // Draws icing above the buttons, when the page behind them has another colour.
  icing?: boolean;
  // Above the bottom menu the buttons scroll along with the page.
  aboveMenu?: boolean;
  children: ReactNode;
};

// Buttons that stay at the bottom of the screen while the rest scrolls.
export function Actions({ tone, icing, aboveMenu, children }: ActionsProps) {
  const place = aboveMenu ? 'pb-4' : 'pb-safe sticky bottom-0 z-10';
  return (
    <div className={`mt-auto flex flex-col gap-2.5 px-5 pt-3 ${place} ${BACKGROUND[tone]}`}>
      {icing && (
        <div className="pointer-events-none absolute inset-x-0 bottom-full h-11">
          <Wave tone={tone} />
        </div>
      )}
      {children}
    </div>
  );
}

export function SideBySide({ children }: { children: ReactNode }) {
  return <div className="flex gap-2.5">{children}</div>;
}

export type Tab = '/' | '/menus' | '/favourites';

const TABS: { path: Tab; icon: IconName; name: Text }[] = [
  { path: '/', icon: 'camera', name: 'Scan' },
  { path: '/menus', icon: 'menus', name: 'Menus' },
  { path: '/favourites', icon: 'heart', name: 'Favourites' },
];

export function BottomMenu({ current }: { current: Tab }) {
  return (
    <nav
      aria-label={t('Main')}
      className="sticky bottom-0 z-10 flex bg-milk px-3.5 pt-1.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] vt-menu"
    >
      {TABS.map(({ path, icon, name }) => {
        const active = path === current;
        return (
          <a
            key={path}
            href={path}
            aria-current={active ? 'page' : undefined}
            onClick={(event) => {
              event.preventDefault();
              if (active) window.scrollTo({ top: 0 });
              else go(path, 'fade');
            }}
            className={`flex min-h-16 flex-1 press flex-col items-center justify-center gap-0.5 text-sm ${active ? 'font-extrabold' : ''}`}
          >
            <span
              className={`flex h-8 w-15 items-center justify-center rounded-full ${active ? 'bg-leaf' : ''}`}
            >
              <Icon name={icon} />
            </span>
            {t(name)}
          </a>
        );
      })}
    </nav>
  );
}
