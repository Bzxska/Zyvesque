function canvasHasTransparency(ctx: CanvasRenderingContext2D, width: number, height: number): boolean {
  const { data } = ctx.getImageData(0, 0, width, height);
  // Sample step of 1 for accuracy on edges/corners
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 250) {
      return true;
    }
  }
  return false;
}

function encodeCanvasToDataUrl(
  canvas: HTMLCanvasElement,
  maxChars: number,
  preserveAlpha: boolean
): string {
  const qualities = [0.86, 0.74, 0.62, 0.5, 0.38];

  let working: HTMLCanvasElement = canvas;
  for (let pass = 0; pass < 4; pass += 1) {
    for (const q of qualities) {
      const webp = working.toDataURL('image/webp', q);
      if (webp.startsWith('data:image/webp') && webp.length <= maxChars) {
        return webp;
      }
      if (!preserveAlpha) {
        const jpeg = working.toDataURL('image/jpeg', q);
        if (jpeg.length <= maxChars) {
          return jpeg;
        }
      }
    }

    // Downscale progressively for next pass
    const nextW = Math.max(1, Math.round(working.width * 0.72));
    const nextH = Math.max(1, Math.round(working.height * 0.72));
    const scaled = document.createElement('canvas');
    scaled.width = nextW;
    scaled.height = nextH;
    const sctx = scaled.getContext('2d');
    if (!sctx) break;
    sctx.drawImage(working, 0, 0, nextW, nextH);
    working = scaled;
  }

  if (preserveAlpha) {
    const webp = working.toDataURL('image/webp', 0.36);
    if (webp.startsWith('data:image/webp')) {
      return webp;
    }
    return working.toDataURL('image/png');
  }
  return working.toDataURL('image/jpeg', 0.55);
}

/**
 * Trims excessive transparent or uniform solid margins baked into garment photos
 * once at upload time so storefronts never need expensive runtime pixel scans.
 */
export function trimCanvasMargins(canvas: HTMLCanvasElement): HTMLCanvasElement {
  const naturalW = canvas.width;
  const naturalH = canvas.height;
  if (!naturalW || !naturalH) return canvas;

  const sampleMax = 360;
  const sampleScale = Math.min(1, sampleMax / Math.max(naturalW, naturalH));
  const sw = Math.max(1, Math.round(naturalW * sampleScale));
  const sh = Math.max(1, Math.round(naturalH * sampleScale));

  const sampleCanvas = document.createElement('canvas');
  sampleCanvas.width = sw;
  sampleCanvas.height = sh;
  const sctx = sampleCanvas.getContext('2d', { willReadFrequently: true });
  if (!sctx) return canvas;

  let data: Uint8ClampedArray;
  try {
    sctx.drawImage(canvas, 0, 0, sw, sh);
    data = sctx.getImageData(0, 0, sw, sh).data;
  } catch {
    return canvas;
  }

  let borderTransparentCount = 0;
  let borderTotal = 0;
  for (let x = 0; x < sw; x += 1) {
    borderTotal += 2;
    if (data[x * 4 + 3] < 24) borderTransparentCount += 1;
    if (data[((sh - 1) * sw + x) * 4 + 3] < 24) borderTransparentCount += 1;
  }
  for (let y = 1; y < sh - 1; y += 1) {
    borderTotal += 2;
    if (data[y * sw * 4 + 3] < 24) borderTransparentCount += 1;
    if (data[(y * sw + (sw - 1)) * 4 + 3] < 24) borderTransparentCount += 1;
  }

  const useAlphaTrim = borderTransparentCount / Math.max(1, borderTotal) > 0.7;

  let minX = sw;
  let minY = sh;
  let maxX = -1;
  let maxY = -1;

  if (useAlphaTrim) {
    for (let y = 0; y < sh; y += 1) {
      for (let x = 0; x < sw; x += 1) {
        if (data[(y * sw + x) * 4 + 3] > 20) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
  } else {
    const corners: Array<[number, number, number]> = [
      [0, 0, 0],
      [sw - 1, 0, 0],
      [0, sh - 1, 0],
      [sw - 1, sh - 1, 0],
    ].map(([cx, cy]) => {
      const off = (cy * sw + cx) * 4;
      return [data[off], data[off + 1], data[off + 2]];
    });

    const ref = corners[0];
    const cornersMatch = corners.every(
      (c) => colorDist(c[0], c[1], c[2], ref[0], ref[1], ref[2]) <= 26
    );
    if (!cornersMatch) return canvas;

    let uniformBorderCount = 0;
    for (let x = 0; x < sw; x += 1) {
      const top = x * 4;
      const bot = ((sh - 1) * sw + x) * 4;
      if (colorDist(data[top], data[top + 1], data[top + 2], ref[0], ref[1], ref[2]) <= 28) {
        uniformBorderCount += 1;
      }
      if (colorDist(data[bot], data[bot + 1], data[bot + 2], ref[0], ref[1], ref[2]) <= 28) {
        uniformBorderCount += 1;
      }
    }
    for (let y = 1; y < sh - 1; y += 1) {
      const left = y * sw * 4;
      const right = (y * sw + (sw - 1)) * 4;
      if (colorDist(data[left], data[left + 1], data[left + 2], ref[0], ref[1], ref[2]) <= 28) {
        uniformBorderCount += 1;
      }
      if (colorDist(data[right], data[right + 1], data[right + 2], ref[0], ref[1], ref[2]) <= 28) {
        uniformBorderCount += 1;
      }
    }
    if (uniformBorderCount / Math.max(1, borderTotal) < 0.88) return canvas;

    for (let y = 0; y < sh; y += 1) {
      for (let x = 0; x < sw; x += 1) {
        const off = (y * sw + x) * 4;
        if (colorDist(data[off], data[off + 1], data[off + 2], ref[0], ref[1], ref[2]) > 26) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
  }

  if (maxX <= minX || maxY <= minY) return canvas;

  const contentW = maxX - minX + 1;
  const contentH = maxY - minY + 1;
  const wRatio = contentW / sw;
  const hRatio = contentH / sh;
  if ((wRatio > 0.92 && hRatio > 0.92) || wRatio < 0.14 || hRatio < 0.14) return canvas;

  const invScale = 1 / sampleScale;
  const padX = Math.round(contentW * invScale * 0.025);
  const padY = Math.round(contentH * invScale * 0.025);
  const cropX = Math.max(0, Math.floor(minX * invScale) - padX);
  const cropY = Math.max(0, Math.floor(minY * invScale) - padY);
  const cropRight = Math.min(naturalW, Math.ceil((maxX + 1) * invScale) + padX);
  const cropBottom = Math.min(naturalH, Math.ceil((maxY + 1) * invScale) + padY);
  const cropW = Math.max(1, cropRight - cropX);
  const cropH = Math.max(1, cropBottom - cropY);

  const outCanvas = document.createElement('canvas');
  outCanvas.width = cropW;
  outCanvas.height = cropH;
  const octx = outCanvas.getContext('2d');
  if (!octx) return canvas;
  octx.drawImage(canvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);
  return outCanvas;
}

export async function compressImageToDataUrl(
  file: File,
  options?: { maxDim?: number; maxChars?: number; trim?: boolean }
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Зөвхөн зураг (JPG, PNG, WebP) файл оруулна уу.');
  }

  const maxDim = options?.maxDim ?? 880;
  const maxChars = options?.maxChars ?? 190000;
  const shouldTrim = options?.trim ?? true;

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Зургийг уншиж чадсангүй.'));
      el.src = objectUrl;
    });

    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const targetW = Math.max(1, Math.round(img.width * scale));
    const targetH = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Зураг боловсруулах орчин дэмжигдэхгүй байна.');
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const trimmed = shouldTrim ? trimCanvasMargins(canvas) : canvas;
    const tctx = trimmed.getContext('2d') ?? ctx;
    const hasAlpha = canvasHasTransparency(tctx, trimmed.width, trimmed.height);
    return encodeCanvasToDataUrl(trimmed, maxChars, hasAlpha);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function colorDist(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Removes solid or softly graded outer studio backgrounds using an edge-seeded
 * flood fill + smooth boundary feathering, returning a transparent WebP data URL.
 */
export async function removeBackgroundFromImage(
  srcUrl: string,
  options?: { maxDim?: number; maxChars?: number; tolerance?: number }
): Promise<string> {
  const maxDim = options?.maxDim ?? 820;
  const maxChars = options?.maxChars ?? 135000;
  const tolerance = options?.tolerance ?? 48;
  const stepTolerance = Math.max(22, Math.round(tolerance * 0.55));

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    if (!srcUrl.startsWith('data:') && !srcUrl.startsWith('blob:')) {
      el.crossOrigin = 'anonymous';
    }
    el.onload = () => resolve(el);
    el.onerror = () =>
      reject(
        new Error(
          'Зургийг боловсруулах боломжгүй байна. Гадаад холбоос бол компьютер дээрээ татаж аваад оруулна уу.'
        )
      );
    el.src = srcUrl;
  });

  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Зураг боловсруулах орчин дэмжигдэхгүй байна.');
  }
  ctx.drawImage(img, 0, 0, w, h);

  let imageData: ImageData;
  try {
    imageData = ctx.getImageData(0, 0, w, h);
  } catch {
    throw new Error(
      'Гадаад сайтын хамгаалалтаас болж дэвсгэрийг шууд арилгах боломжгүй байна. Компьютероос зураг оруулаад дахин оролдоно уу.'
    );
  }

  const data = imageData.data;
  const total = w * h;

  // Sample average color from the 4 corner regions (ignoring already transparent pixels)
  const cornerCoords = [
    [0, 0],
    [w - 1, 0],
    [0, h - 1],
    [w - 1, h - 1],
  ];
  const cornerColors: Array<[number, number, number]> = [];
  for (const [cx, cy] of cornerCoords) {
    let sr = 0;
    let sg = 0;
    let sb = 0;
    let count = 0;
    for (let dy = -2; dy <= 2; dy += 1) {
      for (let dx = -2; dx <= 2; dx += 1) {
        const px = Math.min(w - 1, Math.max(0, cx + dx));
        const py = Math.min(h - 1, Math.max(0, cy + dy));
        const off = (py * w + px) * 4;
        if (data[off + 3] > 200) {
          sr += data[off];
          sg += data[off + 1];
          sb += data[off + 2];
          count += 1;
        }
      }
    }
    if (count > 0) {
      cornerColors.push([sr / count, sg / count, sb / count]);
    }
  }

  if (cornerColors.length === 0) {
    // Already transparent corners
    return encodeCanvasToDataUrl(canvas, maxChars, true);
  }

  const minCornerDist = (r: number, g: number, b: number): number => {
    let best = Infinity;
    for (const [cr, cg, cb] of cornerColors) {
      const d = colorDist(r, g, b, cr, cg, cb);
      if (d < best) best = d;
    }
    return best;
  };

  // BFS flood fill seeded from all 4 edges where pixels match corner colors or are transparent
  const bgMask = new Uint8Array(total);
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const trySeed = (x: number, y: number) => {
    const idx = y * w + x;
    if (visited[idx]) return;
    visited[idx] = 1;
    const off = idx * 4;
    const a = data[off + 3];
    if (a < 32 || minCornerDist(data[off], data[off + 1], data[off + 2]) <= tolerance) {
      bgMask[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x += 1) {
    trySeed(x, 0);
    trySeed(x, h - 1);
  }
  for (let y = 1; y < h - 1; y += 1) {
    trySeed(0, y);
    trySeed(w - 1, y);
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % w;
    const y = (idx - x) / w;
    const pOff = idx * 4;
    const pr = data[pOff];
    const pg = data[pOff + 1];
    const pb = data[pOff + 2];

    const checkNeighbor = (nx: number, ny: number) => {
      const nIdx = ny * w + nx;
      if (visited[nIdx]) return;
      visited[nIdx] = 1;
      const nOff = nIdx * 4;
      const na = data[nOff + 3];
      if (na < 32) {
        bgMask[nIdx] = 1;
        queue[tail++] = nIdx;
        return;
      }
      const nr = data[nOff];
      const ng = data[nOff + 1];
      const nb = data[nOff + 2];
      const dCorner = minCornerDist(nr, ng, nb);
      const dStep = colorDist(pr, pg, pb, nr, ng, nb);
      if (dCorner <= tolerance * 1.15 && dStep <= stepTolerance) {
        bgMask[nIdx] = 1;
        queue[tail++] = nIdx;
      }
    };

    if (x > 0) checkNeighbor(x - 1, y);
    if (x + 1 < w) checkNeighbor(x + 1, y);
    if (y > 0) checkNeighbor(x, y - 1);
    if (y + 1 < h) checkNeighbor(x, y + 1);
  }

  // Apply transparency to background + soft feathering on 1px silhouette boundary
  for (let i = 0; i < total; i += 1) {
    const off = i * 4;
    if (bgMask[i] === 1) {
      data[off + 3] = 0;
      continue;
    }

    const x = i % w;
    const y = (i - x) / w;
    const touchesBg =
      (x > 0 && bgMask[i - 1] === 1) ||
      (x + 1 < w && bgMask[i + 1] === 1) ||
      (y > 0 && bgMask[i - w] === 1) ||
      (y + 1 < h && bgMask[i + w] === 1);

    if (touchesBg) {
      const d = minCornerDist(data[off], data[off + 1], data[off + 2]);
      if (d < tolerance * 1.5) {
        const factor = Math.max(0, Math.min(1, (d - tolerance * 0.75) / (tolerance * 0.75)));
        data[off + 3] = Math.round(data[off + 3] * factor);
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);
  const trimmed = trimCanvasMargins(canvas);
  return encodeCanvasToDataUrl(trimmed, maxChars, true);
}

/**
 * Uploads an image data URL to the Express backend media store (/api/media/upload)
 * authenticated with the admin's Firebase ID token. Falls back gracefully to the
 * compressed data URL if the backend media endpoint is unavailable.
 */
export async function uploadImageDataUrlToServer(
  dataUrl: string,
  idToken: string | null | undefined,
  prefix = 'prod'
): Promise<{ url: string; storedOnServer: boolean }> {
  if (!idToken || !dataUrl.startsWith('data:image/')) {
    return { url: dataUrl, storedOnServer: false };
  }

  try {
    const resp = await fetch('/api/media/upload', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ dataUrl, prefix }),
    });
    if (!resp.ok) {
      return { url: dataUrl, storedOnServer: false };
    }
    const json = (await resp.json()) as { ok?: boolean; url?: string };
    if (json.ok && typeof json.url === 'string' && json.url.startsWith('/api/media/')) {
      return { url: json.url, storedOnServer: true };
    }
    return { url: dataUrl, storedOnServer: false };
  } catch {
    return { url: dataUrl, storedOnServer: false };
  }
}

export async function uploadProductImageToServer(
  file: File,
  idToken: string | null | undefined,
  options?: { maxDim?: number; maxChars?: number; prefix?: string; trim?: boolean }
): Promise<{ url: string; storedOnServer: boolean }> {
  // When uploading to the Express server we can preserve higher visual quality
  // (up to ~1200px), while keeping a safe compressed fallback for direct Firestore storage.
  const serverReadyDataUrl = await compressImageToDataUrl(file, {
    maxDim: options?.maxDim ?? 1200,
    maxChars: idToken ? 1_400_000 : (options?.maxChars ?? 135000),
    trim: options?.trim ?? true,
  });

  if (idToken) {
    const uploaded = await uploadImageDataUrlToServer(
      serverReadyDataUrl,
      idToken,
      options?.prefix ?? 'prod'
    );
    if (uploaded.storedOnServer) {
      return uploaded;
    }
  }

  const firestoreSafeDataUrl =
    serverReadyDataUrl.length <= (options?.maxChars ?? 135000)
      ? serverReadyDataUrl
      : await compressImageToDataUrl(file, {
          maxDim: Math.min(820, options?.maxDim ?? 820),
          maxChars: options?.maxChars ?? 135000,
          trim: options?.trim ?? true,
        });
  return { url: firestoreSafeDataUrl, storedOnServer: false };
}

