interface PreparedPhoto {
  file: File;
  width: number;
  height: number;
}

/**
 * Re-encodes a photo as a reasonably sized JPEG before uploading.
 * The photo service decodes JPEG/PNG/GIF/BMP only, and the gateway has no size limit,
 * so shrinking here keeps uploads fast and predictable.
 */
export async function preparePhoto(file: File, maxEdge = 2048): Promise<PreparedPhoto> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error(`${file.name} is not an image the browser can read.`);
  }

  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) {
    bitmap.close();
    throw new Error('Could not prepare the image in this browser.');
  }
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.86));
  if (!blob) throw new Error('Could not compress the image.');
  const name = `${file.name.replace(/\.[^.]+$/, '') || 'photo'}.jpg`;
  return { file: new File([blob], name, { type: 'image/jpeg' }), width, height };
}

export function localTimestamp(date: Date): string {
  const pad = (value: number) => value.toString().padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function toDateTimeLocal(iso: string | null): string {
  if (!iso) return '';
  return iso.length >= 16 ? iso.slice(0, 16) : iso;
}

export function photoTitleFromFile(file: File): string {
  return (
    file.name
      .replace(/\.[^.]+$/, '')
      .replace(/[_-]+/g, ' ')
      .trim()
      .slice(0, 140) || 'Photo'
  );
}
