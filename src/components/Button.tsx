import type { ComponentProps, ReactNode } from 'react';
import { go } from '../lib/navigation';
import { Icon, type IconName } from './Icon';
import { t } from '../lib/i18n';

type Look = 'main' | 'soft' | 'milk' | 'danger';

// "main" is for the one most important button on a screen.
const LOOKS: Record<Look, string> = {
  main: 'bg-coral',
  soft: 'bg-leaf',
  milk: 'bg-milk',
  danger: 'bg-brick text-milk',
};

// The shape that all big buttons share.
const BASE =
  'press flex min-h-14 min-w-0 flex-1 items-center justify-center gap-2.5 rounded-button px-3 py-2 text-center font-extrabold disabled:opacity-60';

type Shared = { look?: Look; icon?: IconName; iconFilled?: boolean; children: ReactNode };

type ButtonProps = Shared & { to?: string } & Omit<ComponentProps<'button'>, 'children'>;

// The big button. With "to" it opens another page of the app.
export function Button({ look = 'soft', icon, iconFilled, to, children, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      onClick={to ? () => go(to) : undefined}
      {...rest}
      className={`${BASE} ${LOOKS[look]}`}
    >
      {icon && <Icon name={icon} filled={iconFilled} />}
      <span className="min-w-0 wrap-break-word">{children}</span>
    </button>
  );
}

// Opens another website without telling it where the visitor came from.
export function WebButton({ look = 'soft', icon, href, children }: Shared & { href: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={`${BASE} ${LOOKS[look]}`}>
      {icon && <Icon name={icon} />}
      <span className="min-w-0 wrap-break-word">{children}</span>
    </a>
  );
}

type FileProps = Shared & {
  onFiles: (files: File[]) => void;
  camera?: boolean;
  several?: boolean;
  disabled?: boolean;
  // Replaces the look of the big button, for example for a small round one.
  className?: string;
};

// Opens the camera or the gallery. A label is used, because phones only allow this after a real tap.
export function FileButton({
  look = 'soft',
  icon,
  onFiles,
  camera,
  several,
  disabled,
  className,
  children,
}: FileProps) {
  return (
    <label
      className={`relative cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-green ${className ?? `${BASE} ${LOOKS[look]}`} ${disabled ? 'pointer-events-none opacity-60' : ''}`}
    >
      {icon && <Icon name={icon} />}
      <span className="min-w-0 wrap-break-word">{children}</span>
      <input
        type="file"
        className="absolute inset-0 -z-10 size-full opacity-0"
        accept="image/jpeg,image/png,image/webp"
        capture={camera ? 'environment' : undefined}
        multiple={several}
        disabled={disabled}
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          // Clearing it allows the same picture to be chosen again.
          event.target.value = '';
          if (files.length) onFiles(files);
        }}
      />
    </label>
  );
}

// A small round button with only an icon. The label is read by screen readers.
type RoundProps = { icon: IconName; label: string; plain?: boolean } & ComponentProps<'button'>;

export function RoundButton({ icon, label, plain, className = '', ...rest }: RoundProps) {
  return (
    <button
      type="button"
      {...rest}
      aria-label={label}
      className={`flex size-11.5 shrink-0 press items-center justify-center rounded-full ${plain ? '' : 'bg-milk'} ${className}`}
    >
      <Icon name={icon} />
    </button>
  );
}

// Opens the page for changing something. The label says what, because a pencil alone does not.
export const EditPill = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button type="button" aria-label={label} className={`${PILL} shrink-0`} onClick={onClick}>
    <Icon name="edit" className="size-5" />
    {t('Edit')}
  </button>
);

// The way back, on top of a photo or a drawing.
export function CoverBackButton({ onClick }: { onClick: () => void }) {
  return (
    <RoundButton
      icon="back"
      label={t('Back')}
      plain
      className="absolute top-4 left-3.5 bg-cream"
      onClick={onClick}
    />
  );
}

// The look of a small rounded button that lies on a photo or beside a title.
export const PILL =
  'press bg-milk flex min-h-11.5 items-center gap-1.5 rounded-full px-4 text-sm font-extrabold';
