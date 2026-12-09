export type ImageOutputFormat = 'webp' | 'png' | 'jpeg';

export type ImageResizeMode = 'contain' | 'cover' | 'fit_max' | 'original';

export type BackgroundDetectionMode = 'auto' | 'white';

export interface ImageConverterSettings {
  outputFormat: ImageOutputFormat;
  resizeMode: ImageResizeMode;
  width: number;
  height: number;
  lockAspect: boolean;
  quality: number; // 50..100
  removeBackground: boolean;
  bgDetectionMode: BackgroundDetectionMode;
  bgTolerance: number; // 8..85
  bgFeather: boolean;
  autoCenterCutout: boolean;
  paddingPercent: number; // 0..16
  opaqueFillColor: string; // used when output is jpeg or removeBackground=false on contain
}

export interface DimensionPreset {
  id: string;
  label: string;
  dimensionsLabel: string;
  width: number;
  height: number;
  resizeMode: ImageResizeMode;
}

export const DIMENSION_PRESETS: DimensionPreset[] = [
  {
    id: 'product-800',
    label: 'Produto Padrão',
    dimensionsLabel: '800 × 800',
    width: 800,
    height: 800,
    resizeMode: 'contain',
  },
  {
    id: 'product-1000',
    label: 'Vitrine HD',
    dimensionsLabel: '1000 × 1000',
    width: 1000,
    height: 1000,
    resizeMode: 'contain',
  },
  {
    id: 'product-1200',
    label: 'Zoom Detalhe',
    dimensionsLabel: '1200 × 1200',
    width: 1200,
    height: 1200,
    resizeMode: 'contain',
  },
  {
    id: 'banner-16-9',
    label: 'Banner Topo',
    dimensionsLabel: '1200 × 675',
    width: 1200,
    height: 675,
    resizeMode: 'cover',
  },
  {
    id: 'social-1080',
    label: 'Post Social',
    dimensionsLabel: '1080 × 1080',
    width: 1080,
    height: 1080,
    resizeMode: 'contain',
  },
  {
    id: 'original',
    label: 'Tamanho Original',
    dimensionsLabel: 'Manter px',
    width: 800,
    height: 800,
    resizeMode: 'original',
  },
];

export const DEFAULT_IMAGE_CONVERTER_SETTINGS: ImageConverterSettings = {
  outputFormat: 'webp',
  resizeMode: 'contain',
  width: 800,
  height: 800,
  lockAspect: true,
  quality: 86,
  removeBackground: false,
  bgDetectionMode: 'auto',
  bgTolerance: 30,
  bgFeather: true,
  autoCenterCutout: true,
  paddingPercent: 4,
  opaqueFillColor: '#FFFFFF',
};

export interface ConvertedImageResult {
  blob: Blob;
  objectUrl: string;
  fileName: string;
  mimeType: string;
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
  originalBytes: number;
  convertedBytes: number;
  savingsPercent: number;
  removedBackground: boolean;
  detectedBgHex: string | null;
  processingMs: number;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export function getExtensionForFormat(format: ImageOutputFormat): string {
  if (format === 'png') return 'png';
  if (format === 'jpeg') return 'jpg';
  return 'webp';
}

export function getMimeForFormat(format: ImageOutputFormat): string {
  if (format === 'png') return 'image/png';
  if (format === 'jpeg') return 'image/jpeg';
  return 'image/webp';
}

export function sanitizeOutputFileName(
  originalName: string,
  settings: ImageConverterSettings,
  outWidth: number,
  outHeight: number
): string {
  const withoutExt = originalName.replace(/\.[^/.]+$/, '').trim() || 'imagem';
  const slug = withoutExt
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'imagem';

  const ext = getExtensionForFormat(settings.outputFormat);
  const dimSuffix =
    settings.resizeMode === 'original' ? '' : `-${outWidth}x${outHeight}`;
  const bgSuffix =
    settings.removeBackground && settings.outputFormat !== 'jpeg'
      ? '-sem-fundo'
      : '';

  return `${slug}${dimSuffix}${bgSuffix}.${ext}`;
}

export function decodeImageFile(file: File): Promise<{
  image: HTMLImageElement;
  width: number;
  height: number;
}> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      URL.revokeObjectURL(url);
      const width = img.naturalWidth || img.width;
      const height = img.naturalHeight || img.height;
      if (!width || !height) {
        reject(new Error('Dimensões inválidas na imagem enviada.'));
        return;
      }
      resolve({ image: img, width, height });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(
        new Error(
          `Não foi possível ler "${file.name}". Verifique se o arquivo é uma imagem válida.`
        )
      );
    };
    img.src = url;
  });
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

/**
 * Perceptual weighted RGB distance (redmean approximation), normalized to 0..255 scale.
 */
function colorDistance(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  const rMean = (r1 + r2) * 0.5;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  const distSq =
    ((2 + rMean / 256) * dr * dr +
      4 * dg * dg +
      (2 + (255 - rMean) / 256) * db * db) /
    9;
  return Math.sqrt(distSq);
}

/**
 * Samples the border pixels (corners + perimeter) to identify the dominant backdrop color.
 */
function sampleDominantBorderColor(
  data: Uint8ClampedArray,
  width: number,
  height: number
): { r: number; g: number; b: number; opaqueBorderRatio: number } {
  const buckets = new Map<
    string,
    { count: number; sumR: number; sumG: number; sumB: number }
  >();

  let totalSampled = 0;
  let opaqueCount = 0;

  const samplePixel = (x: number, y: number, weight: number) => {
    const idx = (y * width + x) * 4;
    const a = data[idx + 3];
    totalSampled += weight;
    if (a < 20) return;
    opaqueCount += weight;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    // 16-level quantization per channel to group slight studio gradients together
    const key = `${r >> 4}-${g >> 4}-${b >> 4}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.count += weight;
      existing.sumR += r * weight;
      existing.sumG += g * weight;
      existing.sumB += b * weight;
    } else {
      buckets.set(key, {
        count: weight,
        sumR: r * weight,
        sumG: g * weight,
        sumB: b * weight,
      });
    }
  };

  const stepX = Math.max(1, Math.floor(width / 80));
  const stepY = Math.max(1, Math.floor(height / 80));

  for (let x = 0; x < width; x += stepX) {
    samplePixel(x, 0, 1);
    samplePixel(x, height - 1, 1);
    if (height > 6) {
      samplePixel(x, 2, 1);
      samplePixel(x, height - 3, 1);
    }
  }
  for (let y = 0; y < height; y += stepY) {
    samplePixel(0, y, 1);
    samplePixel(width - 1, y, 1);
    if (width > 6) {
      samplePixel(2, y, 1);
      samplePixel(width - 3, y, 1);
    }
  }

  // Extra weight for the 4 corners (classic product photography background anchors)
  const cornerMargin = Math.min(8, Math.floor(Math.min(width, height) / 10));
  const corners = [
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1],
    [cornerMargin, cornerMargin],
    [width - 1 - cornerMargin, cornerMargin],
    [cornerMargin, height - 1 - cornerMargin],
    [width - 1 - cornerMargin, height - 1 - cornerMargin],
  ];
  for (const [cx, cy] of corners) {
    if (cx >= 0 && cx < width && cy >= 0 && cy < height) {
      samplePixel(cx, cy, 3);
    }
  }

  let best = { count: 0, sumR: 255, sumG: 255, sumB: 255 };
  for (const bucket of buckets.values()) {
    if (bucket.count > best.count) {
      best = bucket;
    }
  }

  if (best.count === 0) {
    return { r: 255, g: 255, b: 255, opaqueBorderRatio: 0 };
  }

  return {
    r: Math.round(best.sumR / best.count),
    g: Math.round(best.sumG / best.count),
    b: Math.round(best.sumB / best.count),
    opaqueBorderRatio: totalSampled > 0 ? opaqueCount / totalSampled : 1,
  };
}

/**
 * Removes background using edge-connected flood-fill from image borders
 * so internal white details (e.g., product labels) remain intact.
 * Includes anti-aliased edge feathering and halo color decontamination.
 */
function removeBackgroundFromCanvas(
  sourceCanvas: HTMLCanvasElement,
  mode: BackgroundDetectionMode,
  tolerance: number,
  feather: boolean
): { detectedHex: string | null } {
  const width = sourceCanvas.width;
  const height = sourceCanvas.height;
  const ctx = sourceCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx || width === 0 || height === 0) {
    return { detectedHex: null };
  }

  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  const totalPixels = width * height;

  const sampled = sampleDominantBorderColor(data, width, height);
  // If image border is already predominantly transparent, preserve existing cutout
  if (sampled.opaqueBorderRatio < 0.08) {
    return { detectedHex: null };
  }

  const bgR = mode === 'white' ? 255 : sampled.r;
  const bgG = mode === 'white' ? 255 : sampled.g;
  const bgB = mode === 'white' ? 255 : sampled.b;

  // Map UI tolerance (8..85) to perceptual RGB distance threshold
  const primaryThreshold = Math.max(8, Math.min(125, tolerance * 1.35));
  const softOuterThreshold = primaryThreshold + (feather ? 24 : 6);
  const neighborStepThreshold = Math.max(10, primaryThreshold * 0.42);

  // 0 = unvisited, 1 = confirmed background, 2 = visited foreground
  const state = new Uint8Array(totalPixels);
  const queue = new Int32Array(totalPixels);
  let qHead = 0;
  let qTail = 0;

  const matchesBackground = (pixelIdx: number, threshold: number): boolean => {
    const i = pixelIdx * 4;
    const a = data[i + 3];
    if (a < 18) return true;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    if (mode === 'white') {
      // High luminance + low saturation check for light studio white backgrounds
      const minC = Math.min(r, g, b);
      const maxC = Math.max(r, g, b);
      const chroma = maxC - minC;
      const dist = colorDistance(r, g, b, 255, 255, 255);
      return dist <= threshold && chroma <= Math.max(22, threshold * 0.72);
    }

    return colorDistance(r, g, b, bgR, bgG, bgB) <= threshold;
  };

  const tryEnqueueBorder = (x: number, y: number) => {
    const pIdx = y * width + x;
    if (state[pIdx] !== 0) return;
    if (matchesBackground(pIdx, primaryThreshold * 1.08)) {
      state[pIdx] = 1;
      queue[qTail++] = pIdx;
    }
  };

  for (let x = 0; x < width; x++) {
    tryEnqueueBorder(x, 0);
    tryEnqueueBorder(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    tryEnqueueBorder(0, y);
    tryEnqueueBorder(width - 1, y);
  }

  // Edge-connected BFS flood fill
  while (qHead < qTail) {
    const curr = queue[qHead++];
    const cx = curr % width;
    const cy = (curr - cx) / width;
    const ci = curr * 4;
    const cr = data[ci];
    const cg = data[ci + 1];
    const cb = data[ci + 2];

    // 4-connected neighbors
    const checkNeighbor = (nx: number, ny: number) => {
      const nIdx = ny * width + nx;
      if (state[nIdx] !== 0) return;

      const ni = nIdx * 4;
      const na = data[ni + 3];
      if (na < 18) {
        state[nIdx] = 1;
        queue[qTail++] = nIdx;
        return;
      }

      const nr = data[ni];
      const ng = data[ni + 1];
      const nb = data[ni + 2];
      const distBg = colorDistance(nr, ng, nb, bgR, bgG, bgB);
      const distStep = colorDistance(nr, ng, nb, cr, cg, cb);

      const ok =
        mode === 'white'
          ? matchesBackground(nIdx, primaryThreshold) ||
            (distBg <= primaryThreshold * 1.25 &&
              distStep <= neighborStepThreshold &&
              Math.max(nr, ng, nb) - Math.min(nr, ng, nb) <=
                Math.max(24, primaryThreshold * 0.7))
          : distBg <= primaryThreshold ||
            (distBg <= primaryThreshold * 1.28 &&
              distStep <= neighborStepThreshold);

      if (ok) {
        state[nIdx] = 1;
        queue[qTail++] = nIdx;
      } else {
        state[nIdx] = 2;
      }
    };

    if (cx > 0) checkNeighbor(cx - 1, cy);
    if (cx < width - 1) checkNeighbor(cx + 1, cy);
    if (cy > 0) checkNeighbor(cx, cy - 1);
    if (cy < height - 1) checkNeighbor(cx, cy + 1);
  }

  // Zero out confirmed background pixels
  for (let p = 0; p < totalPixels; p++) {
    if (state[p] === 1) {
      data[p * 4 + 3] = 0;
    }
  }

  // Smooth anti-aliased edge feathering + subtle halo decontamination (2 passes on boundary)
  if (feather) {
    const boundaryPixels: number[] = [];
    for (let y = 1; y < height - 1; y++) {
      const rowOffset = y * width;
      for (let x = 1; x < width - 1; x++) {
        const p = rowOffset + x;
        if (state[p] === 1) continue;
        // Check if adjacent to a removed background pixel
        if (
          state[p - 1] === 1 ||
          state[p + 1] === 1 ||
          state[p - width] === 1 ||
          state[p + width] === 1
        ) {
          boundaryPixels.push(p);
        }
      }
    }

    const span = Math.max(8, softOuterThreshold - primaryThreshold * 0.65);
    for (let k = 0; k < boundaryPixels.length; k++) {
      const p = boundaryPixels[k];
      const i = p * 4;
      const a = data[i + 3];
      if (a === 0) continue;

      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const dist = colorDistance(r, g, b, bgR, bgG, bgB);

      if (dist < softOuterThreshold) {
        const factor = Math.max(
          0,
          Math.min(1, (dist - primaryThreshold * 0.65) / span)
        );
        // Smoothstep curve for natural edges
        const smoothAlpha = factor * factor * (3 - 2 * factor);
        const newAlpha = Math.round(a * smoothAlpha);
        data[i + 3] = newAlpha;

        // Subtle color decontamination to avoid white fringe on dark surfaces
        if (smoothAlpha > 0.12 && smoothAlpha < 0.92) {
          const inv = 1 / smoothAlpha;
          const decontamStrength = 0.55;
          const dr = Math.max(
            0,
            Math.min(255, Math.round((r - bgR * (1 - smoothAlpha)) * inv))
          );
          const dg = Math.max(
            0,
            Math.min(255, Math.round((g - bgG * (1 - smoothAlpha)) * inv))
          );
          const db = Math.max(
            0,
            Math.min(255, Math.round((b - bgB * (1 - smoothAlpha)) * inv))
          );
          data[i] = Math.round(r * (1 - decontamStrength) + dr * decontamStrength);
          data[i + 1] = Math.round(
            g * (1 - decontamStrength) + dg * decontamStrength
          );
          data[i + 2] = Math.round(
            b * (1 - decontamStrength) + db * decontamStrength
          );
        }
      }
    }

    // Light 1px alpha blur on outer edge ring for silky cutouts
    const alphaCopy = new Uint8ClampedArray(totalPixels);
    for (let p = 0; p < totalPixels; p++) {
      alphaCopy[p] = data[p * 4 + 3];
    }
    for (let k = 0; k < boundaryPixels.length; k++) {
      const p = boundaryPixels[k];
      const avg =
        (alphaCopy[p] * 4 +
          alphaCopy[p - 1] +
          alphaCopy[p + 1] +
          alphaCopy[p - width] +
          alphaCopy[p + width]) /
        8;
      data[p * 4 + 3] = Math.round(avg);
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return { detectedHex: rgbToHex(bgR, bgG, bgB) };
}

/**
 * Finds the tight bounding box of non-transparent pixels on a canvas.
 */
function findOpaqueBoundingBox(
  canvas: HTMLCanvasElement
): { sx: number; sy: number; sw: number; sh: number } | null {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  const { width, height } = canvas;
  const data = ctx.getImageData(0, 0, width, height).data;

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      if (data[(row + x) * 4 + 3] > 14) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) return null;
  return {
    sx: minX,
    sy: minY,
    sw: maxX - minX + 1,
    sh: maxY - minY + 1,
  };
}

/**
 * Progressive multi-step downsampling for crisp, anti-aliased product imagery.
 */
function drawCrispScaled(
  source: CanvasImageSource,
  srcX: number,
  srcY: number,
  srcW: number,
  srcH: number,
  targetCtx: CanvasRenderingContext2D,
  dstX: number,
  dstY: number,
  dstW: number,
  dstH: number
): void {
  let currCanvas = document.createElement('canvas');
  currCanvas.width = Math.max(1, Math.round(srcW));
  currCanvas.height = Math.max(1, Math.round(srcH));
  const initCtx = currCanvas.getContext('2d');
  if (!initCtx) return;
  initCtx.imageSmoothingEnabled = true;
  initCtx.imageSmoothingQuality = 'high';
  initCtx.drawImage(
    source,
    srcX,
    srcY,
    srcW,
    srcH,
    0,
    0,
    currCanvas.width,
    currCanvas.height
  );

  // Halve progressively while > 1.85x target size
  while (currCanvas.width * 0.54 > dstW && currCanvas.height * 0.54 > dstH) {
    const nextW = Math.max(Math.round(dstW), Math.round(currCanvas.width * 0.5));
    const nextH = Math.max(Math.round(dstH), Math.round(currCanvas.height * 0.5));
    const nextCanvas = document.createElement('canvas');
    nextCanvas.width = nextW;
    nextCanvas.height = nextH;
    const nextCtx = nextCanvas.getContext('2d');
    if (!nextCtx) break;
    nextCtx.imageSmoothingEnabled = true;
    nextCtx.imageSmoothingQuality = 'high';
    nextCtx.drawImage(
      currCanvas,
      0,
      0,
      currCanvas.width,
      currCanvas.height,
      0,
      0,
      nextW,
      nextH
    );
    currCanvas = nextCanvas;
  }

  targetCtx.imageSmoothingEnabled = true;
  targetCtx.imageSmoothingQuality = 'high';
  targetCtx.drawImage(
    currCanvas,
    0,
    0,
    currCanvas.width,
    currCanvas.height,
    dstX,
    dstY,
    dstW,
    dstH
  );
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Falha ao codificar a imagem convertida.'));
          return;
        }
        resolve(blob);
      },
      mimeType,
      mimeType === 'image/png' ? undefined : Math.max(0.1, Math.min(1, quality))
    );
  });
}

export async function convertImageFile(
  file: File,
  settings: ImageConverterSettings
): Promise<ConvertedImageResult> {
  const startedAt = performance.now();
  const { image, width: origW, height: origH } = await decodeImageFile(file);

  // Cap intermediate working resolution for fast background removal without quality loss
  const safeTargetW = Math.max(32, Math.min(4096, Math.round(settings.width || 800)));
  const safeTargetH = Math.max(32, Math.min(4096, Math.round(settings.height || 800)));

  const maxWorkDim = settings.removeBackground
    ? Math.max(1600, safeTargetW * 1.5, safeTargetH * 1.5)
    : Math.max(origW, origH);

  let workW = origW;
  let workH = origH;
  if (Math.max(workW, workH) > maxWorkDim) {
    const scale = maxWorkDim / Math.max(workW, workH);
    workW = Math.max(1, Math.round(workW * scale));
    workH = Math.max(1, Math.round(workH * scale));
  }

  const workCanvas = document.createElement('canvas');
  workCanvas.width = workW;
  workCanvas.height = workH;
  const workCtx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!workCtx) {
    throw new Error('Contexto gráfico indisponível no navegador.');
  }
  workCtx.imageSmoothingEnabled = true;
  workCtx.imageSmoothingQuality = 'high';
  workCtx.drawImage(image, 0, 0, workW, workH);

  const effectiveRemoveBg =
    settings.removeBackground && settings.outputFormat !== 'jpeg';
  let detectedBgHex: string | null = null;

  if (effectiveRemoveBg) {
    const bgResult = removeBackgroundFromCanvas(
      workCanvas,
      settings.bgDetectionMode,
      settings.bgTolerance,
      settings.bgFeather
    );
    detectedBgHex = bgResult.detectedHex;
  }

  // Crop source bounds cleanly when autoCenterCutout is active on transparent cutouts
  let srcX = 0;
  let srcY = 0;
  let srcW = workW;
  let srcH = workH;

  if (
    effectiveRemoveBg &&
    settings.autoCenterCutout &&
    settings.resizeMode !== 'original'
  ) {
    const bbox = findOpaqueBoundingBox(workCanvas);
    if (bbox && bbox.sw > 4 && bbox.sh > 4) {
      srcX = bbox.sx;
      srcY = bbox.sy;
      srcW = bbox.sw;
      srcH = bbox.sh;
    }
  }

  // Compute output canvas dimensions and placement rectangle
  let outW = safeTargetW;
  let outH = safeTargetH;
  let dstX = 0;
  let dstY = 0;
  let dstW = outW;
  let dstH = outH;

  if (settings.resizeMode === 'original') {
    outW = origW;
    outH = origH;
    dstW = outW;
    dstH = outH;
  } else if (settings.resizeMode === 'fit_max') {
    const scale = Math.min(safeTargetW / srcW, safeTargetH / srcH, 1);
    outW = Math.max(1, Math.round(srcW * scale));
    outH = Math.max(1, Math.round(srcH * scale));
    dstW = outW;
    dstH = outH;
  } else if (settings.resizeMode === 'cover') {
    outW = safeTargetW;
    outH = safeTargetH;
    const scale = Math.max(outW / srcW, outH / srcH);
    const cropW = outW / scale;
    const cropH = outH / scale;
    srcX += (srcW - cropW) * 0.5;
    srcY += (srcH - cropH) * 0.5;
    srcW = cropW;
    srcH = cropH;
    dstX = 0;
    dstY = 0;
    dstW = outW;
    dstH = outH;
  } else {
    // 'contain' — exact W x H canvas with centered proportional subject
    outW = safeTargetW;
    outH = safeTargetH;
    const padRatio = Math.max(0, Math.min(0.2, (settings.paddingPercent || 0) / 100));
    const usableW = outW * (1 - padRatio * 2);
    const usableH = outH * (1 - padRatio * 2);
    const scale = Math.min(usableW / srcW, usableH / srcH);
    dstW = Math.max(1, Math.round(srcW * scale));
    dstH = Math.max(1, Math.round(srcH * scale));
    dstX = Math.round((outW - dstW) * 0.5);
    dstY = Math.round((outH - dstH) * 0.5);
  }

  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) {
    throw new Error('Falha ao criar camada de exportação da imagem.');
  }

  // Fill background only when opaque output is desired (JPEG or contain without background removal)
  const shouldKeepTransparent =
    settings.outputFormat !== 'jpeg' &&
    (effectiveRemoveBg ||
      file.type === 'image/png' ||
      file.type === 'image/webp' ||
      file.type === 'image/svg+xml' ||
      file.name.toLowerCase().endsWith('.png') ||
      file.name.toLowerCase().endsWith('.webp') ||
      file.name.toLowerCase().endsWith('.svg'));

  if (!shouldKeepTransparent) {
    outCtx.fillStyle = settings.opaqueFillColor || '#FFFFFF';
    outCtx.fillRect(0, 0, outW, outH);
  }

  drawCrispScaled(
    workCanvas,
    srcX,
    srcY,
    srcW,
    srcH,
    outCtx,
    dstX,
    dstY,
    dstW,
    dstH
  );

  const mimeType = getMimeForFormat(settings.outputFormat);
  const blob = await canvasToBlob(outCanvas, mimeType, settings.quality / 100);
  const objectUrl = URL.createObjectURL(blob);
  const fileName = sanitizeOutputFileName(file.name, settings, outW, outH);
  const savingsPercent =
    file.size > 0 ? Math.round(((file.size - blob.size) / file.size) * 100) : 0;

  return {
    blob,
    objectUrl,
    fileName,
    mimeType,
    width: outW,
    height: outH,
    originalWidth: origW,
    originalHeight: origH,
    originalBytes: file.size,
    convertedBytes: blob.size,
    savingsPercent,
    removedBackground: effectiveRemoveBg,
    detectedBgHex,
    processingMs: Math.max(1, Math.round(performance.now() - startedAt)),
  };
}

// ============================================================================
// ZERO-DEPENDENCY PURE TYPESCRIPT ZIP BUILDER (STORE / CRC-32 / UTF-8)
// ============================================================================

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function computeCrc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export interface ZipInputFile {
  name: string;
  blob: Blob;
}

function deduplicateFileName(name: string, used: Set<string>): string {
  if (!used.has(name.toLowerCase())) {
    used.add(name.toLowerCase());
    return name;
  }
  const dotIdx = name.lastIndexOf('.');
  const base = dotIdx > 0 ? name.slice(0, dotIdx) : name;
  const ext = dotIdx > 0 ? name.slice(dotIdx) : '';
  let counter = 2;
  let candidate = `${base}-${counter}${ext}`;
  while (used.has(candidate.toLowerCase())) {
    counter++;
    candidate = `${base}-${counter}${ext}`;
  }
  used.add(candidate.toLowerCase());
  return candidate;
}

export async function createZipBlob(files: ZipInputFile[]): Promise<Blob> {
  const encoder = new TextEncoder();
  const usedNames = new Set<string>();
  const now = new Date();
  const dosTime =
    ((now.getHours() & 0x1f) << 11) |
    ((now.getMinutes() & 0x3f) << 5) |
    ((now.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) |
    (((now.getMonth() + 1) & 0x0f) << 5) |
    (now.getDate() & 0x1f);

  const localParts: Uint8Array<ArrayBuffer>[] = [];
  const centralParts: Uint8Array<ArrayBuffer>[] = [];
  let offset = 0;

  for (const item of files) {
    const safeName = deduplicateFileName(item.name, usedNames);
    const nameBytes = encoder.encode(safeName);
    const dataBuffer = await item.blob.arrayBuffer();
    const dataBytes = new Uint8Array(dataBuffer);
    const crc = computeCrc32(dataBytes);
    const size = dataBytes.length;

    // Local file header (30 bytes + name)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true); // signature
    lv.setUint16(4, 20, true); // version needed (2.0)
    lv.setUint16(6, 0x0800, true); // UTF-8 flag
    lv.setUint16(8, 0, true); // compression method: STORE
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    // Central directory header (46 bytes + name)
    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true); // signature
    cv.setUint16(4, 20, true); // version made by
    cv.setUint16(6, 20, true); // version needed
    cv.setUint16(8, 0x0800, true); // UTF-8 flag
    cv.setUint16(10, 0, true); // STORE
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true); // extra length
    cv.setUint16(32, 0, true); // comment length
    cv.setUint16(34, 0, true); // disk start
    cv.setUint16(36, 0, true); // internal attrs
    cv.setUint32(38, 0, true); // external attrs
    cv.setUint32(42, offset, true); // relative offset of local header
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  let centralSize = 0;
  for (const part of centralParts) {
    centralSize += part.length;
  }

  // End of central directory record (22 bytes)
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return new Blob([...localParts, ...centralParts, eocd], {
    type: 'application/zip',
  });
}

export function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
