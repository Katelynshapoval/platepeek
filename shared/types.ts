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
  // The printed text about the dish, when there is more than a name.
  description: z.string().trim().max(500).nullish().catch(null),
  // What to search photos with. Null means that nobody needs a photo of it, such as water.
  look: z.string().trim().max(120).nullish().catch(undefined),
  // Only for dishes of a set menu: its name, which course, and whether one dish is picked.
  menu: z.string().trim().max(80).nullish().catch(null),
  course: z.number().int().min(1).max(20).nullish().catch(null),
});

// A photo is only there when the dish was read from a website that shows one.
export type ReadDish = z.infer<typeof dishSchema> & { photo?: FoundPhoto };

// A menu with one fixed price, such as a "menú del día".
export const setSchema = z.object({
  menu: z.string().trim().min(1).max(80),
  price: z.string().trim().max(60).nullish().catch(null),
  includes: z.string().trim().max(200).nullish().catch(null),
  notes: z.string().trim().max(300).nullish().catch(null),
});

export type ReadSet = z.infer<typeof setSchema>;

// What is known about the whole menu.
export const cafeSchema = z.object({
  cafe: z.string().trim().max(80).nullish().catch(null),
  town: z.string().trim().max(80).nullish().catch(null),
  food: z.string().trim().max(80).nullish().catch(null),
});

// Problems the server can report. Each one has its own screen or message in the app.
export type ProblemCode =
  | 'no-access'
  | 'limit'
  | 'credit'
  | 'searches'
  | 'busy'
  | 'no-menu'
  | 'unreadable'
  | 'bad-file'
  | 'setup';

// One line of the answer while a menu page is being read.
export type ReadEvent =
  | { type: 'cafe'; name: string; town?: string; food?: string }
  | { type: 'set'; set: ReadSet }
  | { type: 'dish'; dish: ReadDish }
  // A photo from a website for a dish that was sent along, by its place in that list.
  | { type: 'photo'; dish: number; photo: FoundPhoto }
  | { type: 'done'; cost: number }
  | { type: 'problem'; code: ProblemCode };

// A photo the server found. The signature proves that the address came from the server.
// "site" is the website it was on, only to show it.
export type FoundPhoto = { url: string; thumb: string; sig: string; site?: string };

// A café on Google Maps.
export type Place = { id: string; name: string; address: string; website: string };

// A photo from a guest, with what they wrote about it.
export type GuestPhoto = { photo: FoundPhoto; caption: string; text: string };
// Which dish of a menu a guest photo shows. Both are places in their lists.
export type GuestMatch = { dish: number; photo: number };

// Numbers for Settings. Null means unknown.
export type Usage = {
  today: number | null;
  month: number | null;
  leftToday: number | null;
  creditLeft: number | null;
  searchesLeft: number | null;
};
