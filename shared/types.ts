import { z } from 'zod';

// The kinds the AI can choose from.
const KINDS = ['savoury', 'sweet', 'drink'] as const;

// One dish exactly as the AI must return it. Anything that does not fit is dropped.
export const dishSchema = z.object({
  name: z.string().trim().min(1).max(160),
  // One odd detail must not make the whole dish disappear.
  price: z
    .union([z.string(), z.number().transform(String)])
    .pipe(z.string().trim().max(40))
    .nullish()
    .catch(null),
  section: z.string().trim().max(80).nullish().catch(null),
  ingredients: z
    .array(z.string().trim().min(1).max(80).nullable().catch(null))
    .transform((list) => list.filter((item) => item !== null).slice(0, 12))
    .catch([]),
  printed: z.boolean().catch(false),
  kind: z.enum(KINDS).catch('savoury'),
});

export type ReadDish = z.infer<typeof dishSchema>;

// Problems the server can report. Each one has its own screen or message in the app.
export type ProblemCode =
  'no-access' | 'limit' | 'credit' | 'searches' | 'busy' | 'unreadable' | 'bad-file' | 'setup';

// One line of the answer while a menu page is being read.
export type ReadEvent =
  | { type: 'cafe'; name: string }
  | { type: 'dish'; dish: ReadDish }
  | { type: 'done'; cost: number }
  | { type: 'problem'; code: ProblemCode };

// A photo the server found. The signature proves that the address came from the server.
export type FoundPhoto = { url: string; thumb: string; sig: string };

// Numbers for Settings. Null means unknown.
export type Usage = {
  today: number | null;
  month: number | null;
  leftToday: number | null;
  creditLeft: number | null;
  searchesLeft: number | null;
};
