import { useLiveQuery } from 'dexie-react-hooks';
import type { ReactNode } from 'react';
import { db } from '../data/db';
import { Flower } from './Decoration';

// Addresses for saved photos. They are kept, so a photo shows at once when a page opens again.
const addresses = new Map<string, string>();

function addressOf(id: string, picture: Blob) {
  const known = addresses.get(id);
  if (known) return known;
  const address = URL.createObjectURL(picture);
  addresses.set(id, address);
  return address;
}

type Props = { id?: string; alt: string; className: string };

// A saved photo. The space is always reserved, so nothing jumps when it appears.
export function Photo({ id, alt, className }: Props) {
  const known = id ? addresses.get(id) : undefined;
  const photo = useLiveQuery(() => (id && !known ? db.photos.get(id) : undefined), [id, known]);
  const address = known ?? (id && photo?.id === id ? addressOf(id, photo.picture) : undefined);
  if (!address) return <Waiting className={className} />;
  return <img src={address} alt={alt} className={`block bg-leaf object-cover ${className}`} />;
}

// Keeps the place of a photo that is still loading.
export function Waiting({ className }: { className: string }) {
  return (
    <span className={`flex items-center justify-center bg-leaf ${className}`}>
      <Flower color="milk" />
    </span>
  );
}

// A small label that lies on a photo.
export function PhotoLabel({ className, children }: { className: string; children: ReactNode }) {
  return (
    <span
      className={`pointer-events-none absolute rounded-full bg-milk px-3 py-1.5 text-sm font-extrabold ${className}`}
    >
      {children}
    </span>
  );
}
