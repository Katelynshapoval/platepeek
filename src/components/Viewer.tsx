import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { isCalm } from '../lib/motion';
import { closeViewer, useViewer, type ViewerPicture } from '../lib/viewer';
import { usePhotoSource } from '../lib/photo-source';
import { usePictureAddress } from '../lib/use-picture-address';
import { Button, RoundButton } from './Button';
import { SideBySide } from './Page';
import { usePhotoAddress } from './Photo';
import { t } from '../lib/i18n';

const MAX_ZOOM = 5;
const TAP_ZOOM = 2.5;
// Two taps this close in time and place count as a double tap.
const DOUBLE_TAP = 300;
const NEAR = 30;
// Pulling a picture this far up or down closes it.
const PULL = 110;

// Pictures on the full screen. It lies above every page.
export function Viewer() {
  const viewer = useViewer();
  if (!viewer) return null;
  return <Open key={viewer.pictures.map(({ id }) => id).join()} {...viewer} />;
}

type OpenProps = NonNullable<ReturnType<typeof useViewer>>;

function Open({ pictures, start, actions }: OpenProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(start);

  useEffect(() => {
    dialog.current?.showModal();
    strip.current?.scrollTo({ left: start * strip.current.clientWidth, behavior: 'instant' });
  }, [start]);

  // Going back must not leave the picture lying over another page.
  useEffect(() => {
    window.addEventListener('popstate', closeViewer);
    return () => window.removeEventListener('popstate', closeViewer);
  }, []);

  // Fades out before it is removed.
  const close = () => {
    const leaving = dialog.current?.animate({ opacity: 0 }, { duration: 150, easing: 'ease-out' });
    if (leaving) leaving.onfinish = closeViewer;
    else closeViewer();
  };

  const step = (by: number) => {
    const width = strip.current?.clientWidth ?? 0;
    strip.current?.scrollTo({
      left: (index + by) * width,
      behavior: isCalm() ? 'instant' : 'smooth',
    });
  };

  return (
    <dialog
      ref={dialog}
      aria-label={t('Picture')}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onKeyDown={(event) => {
        if (event.key === 'ArrowRight') step(1);
        if (event.key === 'ArrowLeft') step(-1);
      }}
      className="m-0 size-full max-h-none max-w-none overscroll-none bg-ink text-milk viewer-in"
    >
      <div className="flex h-full flex-col pt-safe">
        <div className="flex items-center justify-between px-3.5 py-3">
          <span className="px-1.5 font-extrabold tabular-nums" role="status">
            {pictures.length > 1 && t('{n} of {total}', { n: index + 1, total: pictures.length })}
          </span>
          <RoundButton icon="close" label={t('Close')} className="text-ink" onClick={close} />
        </div>
        <div
          ref={strip}
          onScroll={({ currentTarget }) =>
            setIndex(Math.round(currentTarget.scrollLeft / currentTarget.clientWidth))
          }
          className="no-scrollbar flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto overflow-y-hidden"
        >
          {pictures.map((picture, place) => (
            <Zoomable key={picture.id ?? place} picture={picture} onClose={close} />
          ))}
        </div>
        <Source id={pictures[index]?.id} />
        <div className="px-5 pt-3 pb-safe text-ink">
          {actions.length > 0 && (
            <SideBySide>
              {actions.map(({ name, danger, run }) => (
                <Button
                  key={name}
                  look={danger ? 'danger' : 'soft'}
                  onClick={() => {
                    close();
                    void run(index);
                  }}
                >
                  {name}
                </Button>
              ))}
            </SideBySide>
          )}
        </div>
      </div>
    </dialog>
  );
}

// Where the picture on screen came from, with the website if it is known.
function Source({ id }: { id?: string }) {
  const source = usePhotoSource(id);
  if (!source) return null;
  return (
    <p className="px-5 pt-3 text-center font-extrabold wrap-break-word">
      {[source.name, source.site].filter(Boolean).join(', ')}
      {source.doubt && <span className="block font-normal">{source.doubt}</span>}
    </p>
  );
}

type Point = { x: number; y: number };
const middle = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

// One picture that can be pinched, double tapped, moved around, and pulled away to close it.
function Zoomable({ picture, onClose }: { picture: ViewerPicture; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const saved = usePhotoAddress(picture.id);
  const own = usePictureAddress(picture.picture ?? null);
  // Kept outside of React, because it changes with every movement of a finger.
  const view = useRef({ zoom: 1, x: 0, y: 0 });
  const fingers = useRef(new Map<number, Point>());
  const lastTap = useRef({ time: 0, x: 0, y: 0 });
  const moved = useRef(0);

  const show = (smooth: boolean) => {
    const { zoom, x, y } = view.current;
    if (!image.current || !box.current) return;
    image.current.style.transition = smooth ? 'transform 220ms var(--ease-out)' : 'none';
    image.current.style.transform = `translate(${x}px, ${y}px) scale(${zoom})`;
    // Without zoom, the phone itself swipes to the next picture.
    box.current.style.touchAction = zoom > 1 ? 'none' : 'pan-x';
  };

  // Keeps the picture from being pushed out of sight.
  const limit = () => {
    const { clientWidth, clientHeight } = box.current!;
    const now = view.current;
    const far = { x: ((now.zoom - 1) * clientWidth) / 2, y: ((now.zoom - 1) * clientHeight) / 2 };
    now.x = Math.max(-far.x, Math.min(far.x, now.x));
    now.y = Math.max(-far.y, Math.min(far.y, now.y));
  };

  // Changes the zoom so that the point under the finger stays where it is.
  const zoomTo = (zoom: number, at: Point) => {
    const now = view.current;
    const area = box.current!.getBoundingClientRect();
    const x = at.x - area.left - area.width / 2;
    const y = at.y - area.top - area.height / 2;
    const ratio = zoom / now.zoom;
    now.x = x - (x - now.x) * ratio;
    now.y = y - (y - now.y) * ratio;
    now.zoom = zoom;
  };

  const onDown = (event: PointerEvent) => {
    if (!fingers.current.size) moved.current = 0;
    fingers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (view.current.zoom > 1) box.current?.setPointerCapture(event.pointerId);
  };

  const onMove = (event: PointerEvent) => {
    const before = fingers.current.get(event.pointerId);
    if (!before) return;
    const point = { x: event.clientX, y: event.clientY };
    const other = [...fingers.current].find(([id]) => id !== event.pointerId)?.[1];
    fingers.current.set(event.pointerId, point);
    moved.current += distance(before, point);
    const now = view.current;
    if (other) {
      const ratio = distance(point, other) / Math.max(1, distance(before, other));
      zoomTo(Math.max(1, Math.min(MAX_ZOOM, now.zoom * ratio)), middle(point, other));
      limit();
    } else if (now.zoom > 1) {
      now.x += point.x - before.x;
      now.y += point.y - before.y;
      limit();
    } else now.y += point.y - before.y;
    show(false);
  };

  const onUp = (event: PointerEvent) => {
    if (!fingers.current.delete(event.pointerId) || fingers.current.size) return;
    const now = view.current;
    const pulled = now.zoom === 1 && Math.abs(now.y) > PULL && event.type === 'pointerup';
    if (pulled) return onClose();
    if (event.type === 'pointerup' && moved.current < 10) {
      const tap = { time: Date.now(), x: event.clientX, y: event.clientY };
      const last = lastTap.current;
      const twice = tap.time - last.time < DOUBLE_TAP && distance(tap, last) < NEAR;
      lastTap.current = twice ? { time: 0, x: 0, y: 0 } : tap;
      if (twice) zoomTo(now.zoom > 1 ? 1 : TAP_ZOOM, tap);
    }
    if (now.zoom < 1.05) now.zoom = 1;
    limit();
    show(!isCalm());
  };

  const address = saved ?? own;
  return (
    <div
      ref={box}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      className="flex size-full shrink-0 touch-pan-x snap-center items-center justify-center overflow-hidden select-none"
    >
      {address && (
        <img
          ref={image}
          src={address}
          alt={picture.alt}
          draggable={false}
          className="max-h-full w-full object-contain"
        />
      )}
    </div>
  );
}
