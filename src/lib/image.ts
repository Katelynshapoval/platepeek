// The longest side in pixels. Menus stay larger, because small text must be readable.
const MENU_SIDE = 1800;
const PHOTO_SIDE = 900;

// A picture taller than this is a long screenshot and is cut into pieces.
const LONG_RATIO = 2.5;
const PIECE_RATIO = 1.7;
const OVERLAP = 0.2;

export class PictureError extends Error {}

// Opens a picture the right way up.
async function open(file: Blob) {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new PictureError();
  }
}

// Redraws part of a picture. This also removes the location hidden in phone photos.
function draw(image: ImageBitmap, top: number, height: number, maxSide: number) {
  const scale = Math.min(1, maxSide / Math.max(image.width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext('2d')!;
  context.fillStyle = 'white';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, top, image.width, height, 0, 0, canvas.width, canvas.height);
  return new Promise<Blob>((done, fail) =>
    canvas.toBlob((blob) => (blob ? done(blob) : fail(new PictureError())), 'image/jpeg', 0.85),
  );
}

// Works out where to cut a long screenshot. Pieces overlap, so no dish is cut in half in both.
export function cutPoints(width: number, height: number) {
  if (height <= width * LONG_RATIO) return [{ top: 0, height }];
  const piece = Math.round(width * PIECE_RATIO);
  const step = Math.round(piece * (1 - OVERLAP));
  const pieces: { top: number; height: number }[] = [];
  for (let top = 0; ; top += step) {
    if (top + piece >= height) {
      pieces.push({ top: height - piece, height: piece });
      return pieces;
    }
    pieces.push({ top, height: piece });
  }
}

// Prepares a menu picture for reading: small enough to send, still sharp enough to read.
export async function prepareMenuPicture(file: Blob) {
  const image = await open(file);
  const pieces: Blob[] = [];
  for (const { top, height } of cutPoints(image.width, image.height))
    pieces.push(await draw(image, top, height, MENU_SIDE));
  image.close();
  return pieces;
}

// Shrinks a dish photo for storage.
export async function preparePhoto(file: Blob) {
  const image = await open(file);
  const photo = await draw(image, 0, image.height, PHOTO_SIDE);
  image.close();
  return photo;
}
