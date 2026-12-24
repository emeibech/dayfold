export const photoLimit = 5;
export const previewSize = 640;
export type Photo = { id: string; width: number; height: number };
export type PhotoDraft = Photo & { files?: { preview: Blob; image: Blob } };

async function resize(source: ImageBitmap, limit: number, quality: number) {
  const scale = Math.min(1, limit / Math.max(source.width, source.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(source.width * scale));
  canvas.height = Math.max(1, Math.round(source.height * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Image processing unavailable.');
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(result => result ? resolve(result) : reject(new Error('Encoding failed.')), 'image/webp', quality);
  });
  return { blob, width: canvas.width, height: canvas.height };
}

export async function prepareAvatar(file: File) {
  const source = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const side = Math.min(source.width, source.height);
    const size = Math.min(side, 256);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const context = canvas.getContext('2d');
    if (!context || !size) throw new Error('Image processing unavailable.');
    context.imageSmoothingQuality = 'high';
    context.drawImage(source, (source.width - side) / 2, (source.height - side) / 2,
      side, side, 0, 0, size, size);
    return canvas.toDataURL('image/webp', 0.8);
  } finally {
    source.close();
  }
}

export async function preparePhoto(file: File): Promise<PhotoDraft> {
  if (!/^image\/(jpeg|png|webp|avif)$/.test(file.type) || file.size > 25 * 1024 * 1024) {
    throw new Error('Unsupported file.');
  }
  const source = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    if (source.width * source.height > 50_000_000) throw new Error('Photo too large.');
    const { blob: image, width, height } = await resize(source, 2048, 0.88);
    const { blob: preview } = await resize(source, previewSize, 0.78);
    return { id: crypto.randomUUID(), width, height, files: { image, preview } };
  } finally {
    source.close();
  }
}