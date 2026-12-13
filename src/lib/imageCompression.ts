/**
 * Client-side image compression for Supabase Storage free-tier friendliness.
 * Resizes images to max 1280px on the longest edge and outputs WebP/JPEG under 500 KB.
 */

const MAX_DIMENSION = 1280;
const MAX_BYTES = 480 * 1024; // ~480 KB target (under 500 KB limit)
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export function validateImageFile(file: File): string | null {
  if (!ALLOWED_TYPES.includes(file.type)) {
    return 'Please pick a JPG, PNG, WebP, or GIF image (no video uploads).';
  }
  if (file.size > 15 * 1024 * 1024) {
    return 'Original file is too large (max 15 MB before compression).';
  }
  return null;
}

export async function compressImageForUpload(file: File): Promise<{
  blob: Blob;
  extension: string;
  contentType: string;
  previewUrl: string;
}> {
  const err = validateImageFile(file);
  if (err) {
    throw new Error(err);
  }

  // Keep small animated GIFs intact if already under 500 KB
  if (file.type === 'image/gif' && file.size <= MAX_BYTES) {
    return {
      blob: file,
      extension: 'gif',
      contentType: 'image/gif',
      previewUrl: URL.createObjectURL(file),
    };
  }

  const bitmap = await createImageBitmap(file);
  const { width, height } = bitmap;

  let targetW = width;
  let targetH = height;

  if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
    if (width >= height) {
      targetW = MAX_DIMENSION;
      targetH = Math.round((height / width) * MAX_DIMENSION);
    } else {
      targetH = MAX_DIMENSION;
      targetW = Math.round((width / height) * MAX_DIMENSION);
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    throw new Error('Could not initialize image compressor.');
  }

  ctx.drawImage(bitmap, 0, 0, targetW, targetH);
  bitmap.close();

  const tryEncode = (type: string, quality: number) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

  // Prefer WebP for smaller size, fallback to JPEG
  let contentType = 'image/webp';
  let extension = 'webp';
  let quality = 0.72;
  let blob = await tryEncode(contentType, quality);

  if (!blob || blob.type !== 'image/webp') {
    contentType = 'image/jpeg';
    extension = 'jpg';
    blob = await tryEncode(contentType, quality);
  }

  while (blob && blob.size > MAX_BYTES && quality > 0.35) {
    quality -= 0.1;
    blob = await tryEncode(contentType, quality);
  }

  if (!blob) {
    throw new Error('Image compression failed.');
  }

  return {
    blob,
    extension,
    contentType,
    previewUrl: URL.createObjectURL(blob),
  };
}
