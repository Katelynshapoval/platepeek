import { useState } from 'react';
import type { Source } from '../data/db';
import { accessCode } from './access';
import { go } from './navigation';
import { fileProblem, type AnyProblem } from './problems';
import { startLink, startMenu } from './scan';

// Saves chosen pictures or a web address as a new menu and opens the reading screen.
export function useNewMenu() {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<AnyProblem | null>(null);

  // Saves the menu and opens the reading screen.
  const open = async (save: () => Promise<string>) => {
    // Without a private link nothing can be read, so no empty menu is left behind.
    if (!accessCode()) return setProblem('no-access');
    setBusy(true);
    try {
      const id = await save();
      // Asks the phone not to clear saved menus on its own.
      void navigator.storage?.persist?.();
      go(`/scan/${id}`);
    } catch (error) {
      setProblem(fileProblem(error));
    } finally {
      setBusy(false);
    }
  };

  const start = (files: File[], source?: Source, cafe?: string) =>
    open(() => startMenu(files, source, cafe));
  const startWeb = (link: string) => open(() => startLink(link));

  return { start, startWeb, busy, problem, clear: () => setProblem(null) };
}
