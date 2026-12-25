import { useEffect, useRef, type ReactNode } from 'react';
import { Button } from './Button';
import { SideBySide } from './Page';
import { t } from '../lib/i18n';

type Props = {
  question: string;
  children: ReactNode;
  yes: string;
  // True if nothing is deleted.
  safe?: boolean;
  onYes: () => void;
  onNo: () => void;
};

// Asks before something is deleted or costs money. It replaces the buttons at the bottom.
export function Confirm({ question, children, yes, safe, onYes, onNo }: Props) {
  const box = useRef<HTMLDivElement>(null);
  // Moves the focus here, so a screen reader reads the question.
  useEffect(() => box.current?.focus(), []);
  return (
    <div
      ref={box}
      tabIndex={-1}
      role="alertdialog"
      aria-label={question}
      onKeyDown={(event) => event.key === 'Escape' && onNo()}
      className="pop-in rounded-photo bg-peach px-4 pt-4.5 pb-4 outline-none"
    >
      <h2 className="mb-1.5 script text-card wrap-break-word">{question}</h2>
      <p className="mb-3.5">{children}</p>
      <SideBySide>
        {/* The safe choice comes first */}
        <Button onClick={onNo}>{safe ? t('Not now') : t('Keep it')}</Button>
        <Button look={safe ? 'main' : 'danger'} onClick={onYes}>
          {yes}
        </Button>
      </SideBySide>
    </div>
  );
}
