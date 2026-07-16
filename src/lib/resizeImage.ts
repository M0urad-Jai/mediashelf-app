/**
 * Resizes an image file down to a small square JPEG data URL, client-side,
 * before it's ever sent to the server. Keeps avatar payloads tiny — this
 * app stores avatars as a data URL in the DB rather than object storage,
 * so shrinking it here matters a lot more than it would for a normal
 * file-upload flow.
 */
export async function fileToAvatarDataUrl(file: File, size = 256): Promise<string> {
  const bitmap = await createImageBitmap(file);

  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas not supported");

  // Center-crop to a square so the result isn't stretched.
  const side = Math.min(bitmap.width, bitmap.height);
  const sx = (bitmap.width - side) / 2;
  const sy = (bitmap.height - side) / 2;
  ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, size, size);

  return canvas.toDataURL("image/jpeg", 0.85);
}
