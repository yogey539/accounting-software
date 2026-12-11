import { t } from 'fyo';
import { showDialog } from './interactive';
import { getDataURL } from './misc';

const MAX_SIDE = 1600;
const JPEG_QUALITY = 0.8;
const SHRINKABLE = ['image/jpeg', 'image/png', 'image/webp'];

/**
 * Makes big photos small: at most 1600 px on the long side. JPEG and WEBP
 * photos are saved as JPEG at 80% quality; PNG stays PNG (keeps
 * transparent logos). Returns the original when it is already small.
 */
export async function shrinkImage(
  bytes: Uint8Array,
  type: string
): Promise<{ bytes: Uint8Array; type: string }> {
  if (!SHRINKABLE.includes(type)) {
    return { bytes, type };
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(new Blob([bytes], { type }));
  } catch {
    return { bytes, type };
  }

  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const outType = type === 'image/png' ? 'image/png' : 'image/jpeg';
  if (scale === 1 && bytes.byteLength < 500 * 1024) {
    bitmap.close();
    return { bytes, type };
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    return { bytes, type };
  }

  if (outType === 'image/jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, outType, JPEG_QUALITY)
  );
  if (!blob || blob.size >= bytes.byteLength) {
    return { bytes, type };
  }

  return { bytes: new Uint8Array(await blob.arrayBuffer()), type: outType };
}

/**
 * Saves a picked file as an attachment of the open shop and returns the
 * value to store in the field: a kadai-file:// link, or (before a shop
 * exists, e.g. in the setup wizard) a data URL that is moved to a file the
 * next time the shop opens. Returns null if the file was refused.
 */
export async function saveAttachment(
  data: Uint8Array,
  type: string
): Promise<string | null> {
  const small = await shrinkImage(data, type);
  const { url, errorCode } = await ipc.saveAttachment(small.bytes, small.type);

  if (url) {
    return url;
  }

  if (errorCode === 'no-shop') {
    return await getDataURL(small.type, small.bytes);
  }

  await showDialog({
    title:
      errorCode === 'too-big'
        ? t`This file is too big`
        : t`This type of file cannot be attached`,
    detail:
      errorCode === 'too-big'
        ? t`Please choose a file smaller than 5 MB.`
        : t`Please choose a photo (JPG, PNG, WEBP) or a PDF.`,
    type: 'error',
  });
  return null;
}

/** Downloads an attachment, whether it is a link to a file or a data URL. */
export async function downloadAttachment(url: string, name: string) {
  let href = url;
  let objectURL = '';
  if (!url.startsWith('data:')) {
    const blob = await (await fetch(url)).blob();
    objectURL = URL.createObjectURL(blob);
    href = objectURL;
  }

  const a = document.createElement('a');
  a.style.display = 'none';
  a.href = href;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);

  if (objectURL) {
    setTimeout(() => URL.revokeObjectURL(objectURL), 10_000);
  }
}
