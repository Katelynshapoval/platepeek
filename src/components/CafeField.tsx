import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '../data/db';
import { t } from '../lib/i18n';
import { toKey } from '../lib/text';
import { Field } from './Form';
import { Icon } from './Icon';

type Props = {
  label: string;
  value: string;
  onValue: (name: string) => void;
  // The menu being named, whose own name is no suggestion.
  menuId?: string;
  className?: string;
};

// The names of all saved cafés, the newest first and each one once.
async function savedCafes(menuId?: string) {
  const menus = await db.menus.orderBy('createdAt').reverse().toArray();
  const names = new Map<string, string>();
  for (const { id, cafe } of menus)
    if (id !== menuId && cafe && !names.has(toKey(cafe))) names.set(toKey(cafe), cafe);
  return [...names.values()];
}

// The name of a café: typed, or picked from the saved ones that open below the field.
export function CafeField({ label, value, onValue, menuId, className = '' }: Props) {
  const cafes = useLiveQuery(() => savedCafes(menuId), [menuId]);
  const [open, setOpen] = useState(false);
  // Typing narrows the list. Before that, every café is offered.
  const [typed, setTyped] = useState(false);
  const words = typed ? toKey(value) : '';
  const shown = cafes?.filter((name) => name !== value && toKey(name).includes(words)) ?? [];
  return (
    <div
      className={`relative ${className}`}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => event.key === 'Escape' && setOpen(false)}
    >
      <Field
        label={label}
        placeholder="Bar Pepe"
        value={value}
        maxLength={80}
        onFocus={() => {
          setTyped(false);
          setOpen(true);
        }}
        onValue={(name) => {
          setTyped(true);
          setOpen(true);
          onValue(name);
        }}
      />
      {/* It lies over the page, so nothing below has to move */}
      {open && shown.length > 0 && (
        <div
          role="group"
          aria-label={t('Saved cafés')}
          // The field keeps the focus, or the list would close before the tap counts.
          onMouseDown={(event) => event.preventDefault()}
          className="absolute inset-x-0 top-full z-20 mt-1.5 max-h-50 origin-top pop-in overflow-y-auto overscroll-contain rounded-field border-2 border-green bg-milk py-1"
        >
          {shown.map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => {
                onValue(name);
                setOpen(false);
              }}
              className="flex min-h-12 w-full press items-center gap-3 px-3.5 py-2 text-left"
            >
              <Icon name="menus" className="size-5" />
              <span className="min-w-0 flex-1 wrap-break-word">{name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
