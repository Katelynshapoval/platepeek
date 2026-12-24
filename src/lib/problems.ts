import type { PageProblem } from '../data/db';
import { PictureError } from './image';
import { FullError } from './scan';

// Every reason the app can give for something not working.
export type AnyProblem = PageProblem | 'full' | 'picture';

// Finds out what went wrong with a chosen picture.
export function fileProblem(error: unknown): 'full' | 'picture' | 'busy' {
  if (error instanceof FullError) return 'full';
  if (error instanceof PictureError) return 'picture';
  return 'busy';
}
