import { useState } from 'react';
import type { Source } from '../data/db';
import { go } from './navigation';
import { FullError, startMenu } from './scan';
import { PictureError } from './image';

type Problem = 'full' | 'picture' | 'busy';

export const fileProblem = (error: unknown): Problem =>
  error instanceof FullError ? 'full' : error instanceof PictureError ? 'picture' : 'busy';

// Saves chosen pictures as a new menu and opens the reading screen.
export function useNewMenu() {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);

  const start = async (files: File[], source?: Source, cafe?: string) => {
    setBusy(true);
    try {
      const id = await startMenu(files, source, cafe);
      // Asks the phone not to clear saved menus on its own.
      void navigator.storage?.persist?.();
      go(`/scan/${id}`);
    } catch (error) {
      setProblem(fileProblem(error));
    } finally {
      setBusy(false);
    }
  };

  return { start, busy, problem, clear: () => setProblem(null) };
}
