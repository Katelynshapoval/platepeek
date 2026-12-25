import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react';
import { isCalm } from '../lib/motion';
import { Icon } from './Icon';
import { t } from '../lib/i18n';

// How wide the delete button is, and how far to pull before it stays open.
const WIDTH = 96;
const ENOUGH = 40;
const HOLD = 450;
// A quick flick opens it too, however short. In pixels for each millisecond.
const FLICK = 0.3;

type Props = {
  // What is deleted, for screen readers.
  name: string;
  onDelete: () => void;
  // The corners, which have to match the card inside.
  className: string;
  children: ReactNode;
};

// Only one card is open at a time.
let closeOpenCard: (() => void) | null = null;

// A card that shows a delete button when it is swiped to the left, or held for a moment.
export function SwipeToDelete({ name, onDelete, className, children }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  // Kept outside of React, because it changes with every movement of a finger.
  const drag = useRef({
    x: 0,
    y: 0,
    from: 0,
    time: 0,
    active: false,
    sideways: false,
    handled: false,
  });
  const place = useRef(0);
  const holding = useRef<ReturnType<typeof setTimeout>>(undefined);

  const moveTo = (x: number, smooth: boolean) => {
    place.current = x;
    if (!card.current || !button.current) return;
    card.current.style.transition =
      smooth && !isCalm() ? 'transform 220ms var(--ease-out)' : 'none';
    card.current.style.transform = x ? `translateX(${x}px)` : '';
    // A closed button cannot be reached by accident, also not with a keyboard.
    if (x) button.current.style.visibility = 'visible';
    else {
      const hide = () => {
        if (!place.current && button.current) button.current.style.visibility = 'hidden';
      };
      if (smooth) setTimeout(hide, 220);
      else hide();
    }
  };
  const close = useRef(() => moveTo(0, true)).current;

  const open = () => {
    if (closeOpenCard !== close) closeOpenCard?.();
    closeOpenCard = close;
    moveTo(-WIDTH, true);
  };

  // The card folds up, so the ones below glide into its place instead of jumping.
  const remove = async () => {
    const leaving = box.current;
    if (!leaving || isCalm()) return onDelete();
    const gap = parseFloat(getComputedStyle(leaving.parentElement!).rowGap) || 0;
    const folding = leaving.animate(
      {
        height: [`${leaving.offsetHeight}px`, '0px'],
        marginBottom: ['0px', `${-gap}px`],
        opacity: [1, 0],
      },
      { duration: 200, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'forwards' },
    );
    await folding.finished;
    onDelete();
    // If it could not be deleted, the card comes back.
    setTimeout(() => folding.cancel(), 1000);
  };

  useEffect(
    () => () => {
      clearTimeout(holding.current);
      if (closeOpenCard === close) closeOpenCard = null;
    },
    [close],
  );

  const onDown = (event: PointerEvent) => {
    // A second finger must not pull the card somewhere else.
    if (event.button || !event.isPrimary) return;
    drag.current = {
      x: event.clientX,
      y: event.clientY,
      from: place.current,
      time: event.timeStamp,
      active: true,
      sideways: false,
      handled: false,
    };
    holding.current = setTimeout(() => {
      if (!drag.current.active || drag.current.sideways) return;
      drag.current.handled = true;
      open();
    }, HOLD);
  };

  const onMove = (event: PointerEvent) => {
    const now = drag.current;
    if (!now.active || !event.isPrimary) return;
    const x = event.clientX - now.x;
    const y = event.clientY - now.y;
    if (Math.hypot(x, y) > 8) clearTimeout(holding.current);
    if (!now.sideways) {
      if (Math.abs(x) < 8 || Math.abs(x) < Math.abs(y)) return;
      now.sideways = true;
      now.handled = true;
      card.current?.setPointerCapture(event.pointerId);
    }
    const wanted = Math.min(0, now.from + x);
    // Past the button, the card follows more slowly.
    moveTo(wanted < -WIDTH ? -WIDTH + (wanted + WIDTH) / 4 : wanted, false);
  };

  const onUp = (event: PointerEvent) => {
    if (!event.isPrimary) return;
    clearTimeout(holding.current);
    const now = drag.current;
    if (!now.active) return;
    now.active = false;
    // The tap that ends this movement comes right after it. Later taps count again.
    setTimeout(() => (now.handled = false), 50);
    if (!now.sideways) return;
    // Opening needs a pull to the left, and closing one to the right.
    const pulled = place.current - now.from;
    const quick = Math.abs(pulled) / (event.timeStamp - now.time) > FLICK;
    const enough = quick ? 12 : ENOUGH;
    if (pulled < -enough || (now.from && pulled < enough)) open();
    else moveTo(0, true);
  };

  return (
    <div ref={box} className={`relative overflow-hidden ${className}`}>
      <button
        ref={button}
        type="button"
        aria-label={t('Delete {name}', { name })}
        onClick={() => void remove()}
        className="invisible absolute inset-y-0 right-0 flex w-26 flex-col items-center justify-center gap-1 rounded-r-[inherit] bg-brick pl-2 text-sm font-extrabold text-milk"
      >
        <Icon name="trash" />
        {t('Delete')}
      </button>
      <div
        ref={card}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        // With a mouse, the browser would drag the photo instead of the card.
        onDragStart={(event) => event.preventDefault()}
        onContextMenu={(event) => event.preventDefault()}
        // A swipe or a tap on an open card must not open what is inside.
        onClickCapture={(event) => {
          if (!drag.current.handled && !place.current) return;
          event.preventDefault();
          event.stopPropagation();
          if (!drag.current.handled) close();
          drag.current.handled = false;
        }}
        className="relative swipe-card"
      >
        {children}
      </div>
    </div>
  );
}
