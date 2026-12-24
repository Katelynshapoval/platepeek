import { useEffect, useRef, type ReactNode } from 'react';
import { Button } from './Button';
import { SideBySide } from './Page';

type Props = {
  question: string;
  children: ReactNode;
  yes: string;
  onYes: () => void;
  onNo: () => void;
};

// Asks before something is deleted for good. It replaces the buttons at the bottom.
export function Confirm({ question, children, yes, onYes, onNo }: Props) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current?.focus(), []);
  return (
    <div
      ref={box}
      tabIndex={-1}
      role="alertdialog"
      aria-label={question}
      onKeyDown={(event) => event.key === 'Escape' && onNo()}
      className="rounded-photo bg-peach px-4 pt-4.5 pb-4 outline-none"
    >
      <h2 className="mb-1.5 script text-card wrap-break-word">{question}</h2>
      <p className="mb-3.5">{children}</p>
      <SideBySide>
        <Button onClick={onNo}>Keep it</Button>
        <Button look="danger" onClick={onYes}>
          {yes}
        </Button>
      </SideBySide>
    </div>
  );
}
