import { useEffect, useRef, useState } from 'react';
import { isMapsLink, linkIn } from '../lib/cafe-photos';
import { t } from '../lib/i18n';
import { INPUT } from './Form';
import { Icon } from './Icon';

type Props = {
  link: string;
  onLink: (link: string) => void;
  // The name of the café, if the link was used before.
  cafe?: string;
  error: string;
};

// Where to look for photos: an empty field at first, and a neat card once there is a link in it.
export function PhotoLink({ link, onLink, cafe, error }: Props) {
  const field = useRef<HTMLInputElement>(null);
  const [typed, setTyped] = useState('');
  // The field may be far above the button that found the mistake.
  useEffect(() => {
    if (error) field.current?.focus();
  }, [error]);

  const address = linkIn(link);
  const remove = () => {
    setTyped('');
    onLink('');
  };
  if (address) return <LinkCard address={address} cafe={cafe} onRemove={remove} />;

  const paste = async () => {
    // Some phones do not allow this. Then the field opens, and the person pastes by hand.
    const text = await navigator.clipboard?.readText?.().catch(() => '');
    if (!text) return field.current?.focus();
    setTyped(text.trim());
    onLink(text.trim());
  };

  return (
    <div>
      <div className="relative">
        <input
          ref={field}
          aria-label={t('Their website or Google Maps link')}
          placeholder={t('Website or Google Maps link')}
          aria-invalid={error ? true : undefined}
          inputMode="url"
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="done"
          maxLength={4000}
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          // The card only appears once the link is complete, not while it is being typed.
          onBlur={() => typed !== link && onLink(typed)}
          onPaste={(event) => {
            const text = event.clipboardData.getData('text');
            if (!linkIn(text)) return;
            event.preventDefault();
            onLink(text.trim());
          }}
          onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
          className={`${INPUT} h-13.5 pr-26`}
        />
        <button
          type="button"
          // The field keeps what was typed until the tap counts.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => void paste()}
          className="absolute inset-y-1.5 right-1.5 press rounded-[0.625rem] bg-coral px-4 font-extrabold"
        >
          {t('Paste')}
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-1.5 font-extrabold text-brick">
          {error}
        </p>
      )}
    </div>
  );
}

type CardProps = { address: string; cafe?: string; onRemove: () => void };

// Says in words where a link leads, because the address itself tells nobody anything.
function LinkCard({ address, cafe, onRemove }: CardProps) {
  const maps = isMapsLink(address);
  const site = new URL(address).hostname.replace(/^www\./, '');
  return (
    <div className="flex pop-in items-center gap-3 rounded-field bg-milk py-1.5 pr-1 pl-2">
      <span className="flex size-10.5 shrink-0 items-center justify-center rounded-full bg-peach">
        <Icon name={maps ? 'pin' : 'link'} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-extrabold">{maps ? 'Google Maps' : t('Their website')}</span>
        <span className="block truncate text-sm">
          {maps ? cafe || t('Photos and reviews of guests') : site}
        </span>
      </span>
      <button
        type="button"
        aria-label={t('Remove the link')}
        onClick={onRemove}
        className="flex size-11.5 shrink-0 press items-center justify-center rounded-full"
      >
        <Icon name="close" className="size-5" />
      </button>
    </div>
  );
}
