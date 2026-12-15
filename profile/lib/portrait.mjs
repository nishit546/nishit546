import path from 'node:path';
import sharp from 'sharp';

/**
 * Loads the portrait photo, crops to the face region (upper-center of subject),
 * resizes to 40x40, and returns a 40x40 matrix of levels:
 *   -1 = background (empty square)
 *   0..6 = 7 luminance levels (0 = darkest, 6 = brightest)
 */
export async function buildPortraitGrid(photoPath, size = 40) {
  const absPath = path.resolve(photoPath);
  const img = sharp(absPath);
  const meta = await img.metadata();
  const w = meta.width ?? 400;
  const h = meta.height ?? 400;

  // Detect subject bounding box by scanning a downscaled copy for non-white pixels.
  const scanSize = 100;
  const { data: scanData } = await sharp(absPath)
    .resize(scanSize, scanSize, { fit: 'fill' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  let minX = scanSize;
  let maxX = 0;
  let minY = scanSize;
  let maxY = 0;

  for (let y = 0; y < scanSize; y += 1) {
    for (let x = 0; x < scanSize; x += 1) {
      const idx = (y * scanSize + x) * 4;
      const r = scanData[idx];
      const g = scanData[idx + 1];
      const b = scanData[idx + 2];
      const a = scanData[idx + 3];
      const isBg = a < 40 || (r > 238 && g > 238 && b > 238);
      if (!isBg) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  // Default full-image square if detection didn't find a clear subject
  let cropLeft = 0;
  let cropTop = 0;
  let cropWidth = w;
  let cropHeight = h;

  if (maxX > minX && maxY > minY) {
    // Focus on the upper head/face square (~52% of subject height from top of head)
    const subjW = ((maxX - minX) / scanSize) * w;
    const subjH = ((maxY - minY) / scanSize) * h;
    const subjCenterX = (((minX + maxX) / 2) / scanSize) * w;
    const subjTopY = (minY / scanSize) * h;

    const faceSide = Math.round(Math.min(w, h, Math.max(subjW * 0.62, subjH * 0.56)));
    cropWidth = faceSide;
    cropHeight = faceSide;
    cropLeft = Math.max(0, Math.min(w - faceSide, Math.round(subjCenterX - faceSide / 2)));
    cropTop = Math.max(0, Math.min(h - faceSide, Math.round(subjTopY - faceSide * 0.06)));
  }

  const { data } = await sharp(absPath)
    .extract({ left: cropLeft, top: cropTop, width: cropWidth, height: cropHeight })
    .resize(size, size, { fit: 'cover' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const lumValues = [];
  const rawPixels = [];

  for (let i = 0; i < size * size; i += 1) {
    const idx = i * 4;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const a = data[idx + 3];
    const isBg = a < 60 || (r > 236 && g > 236 && b > 236);
    if (isBg) {
      rawPixels.push(null);
    } else {
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      rawPixels.push(lum);
      lumValues.push(lum);
    }
  }

  const sorted = [...lumValues].sort((a, b) => a - b);
  const low = sorted[Math.floor(sorted.length * 0.03)] ?? 0;
  const high = sorted[Math.floor(sorted.length * 0.97)] ?? 255;
  const span = Math.max(1, high - low);

  const grid = [];
  for (let y = 0; y < size; y += 1) {
    const row = [];
    for (let x = 0; x < size; x += 1) {
      const lum = rawPixels[y * size + x];
      if (lum === null) {
        row.push(-1);
      } else {
        const norm = Math.max(0, Math.min(1, (lum - low) / span));
        const level = Math.min(6, Math.floor(norm * 7));
        row.push(level);
      }
    }
    grid.push(row);
  }

  return grid;
}
