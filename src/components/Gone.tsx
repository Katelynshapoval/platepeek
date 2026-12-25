import { useEffect } from 'react';
import { replaceWith } from '../lib/navigation';

// Leaves a page whose menu or dish was deleted.
export function Gone({ to }: { to: string }) {
  useEffect(() => void replaceWith(to), [to]);
  return null;
}
