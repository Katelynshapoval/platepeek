import { useLiveQuery } from 'dexie-react-hooks';
import { useState, type ReactNode } from 'react';
import { db } from '../data/db';
import { usePhotoSource } from '../lib/photo-source';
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

// The address of a saved photo, as soon as it is loaded.
export function usePhotoAddress(id?: string) {
  const known = id ? addresses.get(id) : undefined;
  const photo = useLiveQuery(() => (id && !known ? db.photos.get(id) : undefined), [id, known]);
  return known ?? (id && photo?.id === id ? addressOf(id, photo.picture) : undefined);
}

// "dish" lets the photo glide to the next page when that dish is opened.
type Props = { id?: string; alt: string; className: string; dish?: string };

// A saved photo. The space is always reserved, so nothing jumps when it appears.
export function Photo({ id, alt, className, dish }: Props) {
  // A photo that is already known shows at once. A new one fades in.
  const [isNew] = useState(() => !id || !addresses.has(id));
  const address = usePhotoAddress(id);
  if (!address) return <Waiting className={className} dish={dish} />;
  return (
    <img
      src={address}
      alt={alt}
      data-photo={dish}
      className={`block bg-leaf object-cover ${isNew ? 'fade-in' : ''} ${className}`}
    />
  );
}

// Keeps the place of a photo that is still loading. The flower turns slowly meanwhile.
export function Waiting({ className, dish }: { className: string; dish?: string }) {
  return (
    <span data-photo={dish} className={`flex items-center justify-center bg-leaf ${className}`}>
      <Flower color="milk" className="flower-turn" />
    </span>
  );
}

// A small label that lies on a photo.
export function PhotoLabel({
  className = '',
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={`pointer-events-none rounded-full bg-milk px-3 py-1.5 text-sm font-extrabold ${className}`}
    >
      {children}
    </span>
  );
}

// Says where a photo came from.
export function PhotoSource({ id, className }: { id: string; className?: string }) {
  const source = usePhotoSource(id);
  return source ? <PhotoLabel className={className}>{source.name}</PhotoLabel> : null;
}
