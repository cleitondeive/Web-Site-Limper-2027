export type ImageOutputFormat = 'webp' | 'png' | 'jpeg';

export type ImageResizeMode = 'contain' | 'cover' | 'fit_max' | 'original';

export type BackgroundRemovalEngine = 'ai_precision' | 'studio_solid';

export type AiModelQuality = 'isnet_fp16' | 'isnet_quint8';

export type BackgroundDetectionMode = 'auto' | 'white';

export type CutoutBackdropMode = 'transparent' | 'studio_white';

export interface ImageConverterSettings {
  outputFormat: ImageOutputFormat;
  resizeMode: ImageResizeMode;
  width: number;
  height: number;
  lockAspect: boolean;
  quality: number; // 55..100
  sharpen: boolean; // subtle studio unsharp mask after downscale
  removeBackground: boolean;
  bgEngine: BackgroundRemovalEngine;
  aiModelQuality: AiModelQuality;
  cutoutBackdrop: CutoutBackdropMode;
  bgDetectionMode: BackgroundDetectionMode;
  bgTolerance: number; // 8..75 (used in studio_solid mode)
  bgFeather: boolean; // smooth edges & halo cleanup
  autoCenterCutout: boolean;
  paddingPercent: number; // 0..16
  opaqueFillColor: string;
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
  quality: 90,
  sharpen: true,
  removeBackground: false,
  bgEngine: 'ai_precision',
  aiModelQuality: 'isnet_fp16',
  cutoutBackdrop: 'transparent',
  bgDetectionMode: 'auto',
  bgTolerance: 24,
  bgFeather: true,
  autoCenterCutout: false,
  paddingPercent: 10,
  opaqueFillColor: '#FFFFFF',
};

export interface ConversionProgressInfo {
  stage: 'decoding' | 'ai_download' | 'ai_segment' | 'refining' | 'encoding';
  label: string;
  percent?: number;
}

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
  usedAiEngine: boolean;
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
  const slug =
    withoutExt
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64) || 'imagem';

  const ext = getExtensionForFormat(settings.outputFormat);
  const dimSuffix =
    settings.resizeMode === 'original' ? '' : `-${outWidth}x${outHeight}`;
  const bgSuffix = settings.removeBackground
    ? settings.cutoutBackdrop === 'studio_white' || settings.outputFormat === 'jpeg'
      ? '-fundo-branco'
      : '-sem-fundo'
    : '';

  return `${slug}${dimSuffix}${bgSuffix}.${ext}`;
}

export function decodeImageBlob(blob: Blob, label = 'imagem'): Promise<{
  image: HTMLImageElement;
  width: number;
  height: number;
}> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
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
          `Não foi possível ler "${label}". Verifique se o arquivo é uma imagem válida.`
        )
      );
    };
    img.src = url;
  });
}

export function decodeImageFile(file: File): Promise<{
  image: HTMLImageElement;
  width: number;
  height: number;
}> {
  return decodeImageBlob(file, file.name);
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

// ============================================================================
// NEURAL AI BACKGROUND REMOVAL (@imgly/background-removal - ISNet ONNX)
// ============================================================================

let aiModulePromise: Promise<typeof import('@imgly/background-removal')> | null =
  null;

async function loadAiBackgroundModule() {
  if (!aiModulePromise) {
    aiModulePromise = import('@imgly/background-removal');
  }
  return aiModulePromise;
}

/**
 * Runs client-side ISNet neural foreground segmentation on the image,
 * preserving delicate product silhouettes, white/translucent bottles,
 * labels, and complex lifestyle backgrounds (kitchens, tables, plants).
 */
async function removeBackgroundWithAi(
  sourceCanvas: HTMLCanvasElement,
  modelQuality: AiModelQuality,
  onProgress?: (info: ConversionProgressInfo) => void
): Promise<HTMLCanvasElement> {
  onProgress?.({
    stage: 'ai_download',
    label: 'Inicializando motor de recorte IA...',
  });

  const { removeBackground } = await loadAiBackgroundModule();

  // Pass a clean PNG blob of the working canvas so any input format (SVG, AVIF, WebP, JPG) works seamlessly
  const inputBlob = await canvasToBlob(sourceCanvas, 'image/png', 1);

  const cutoutBlob = await removeBackground(inputBlob, {
    model: modelQuality,
    output: {
      format: 'image/png',
      quality: 1,
    },
    progress: (key: string, current: number, total: number) => {
      const pct =
        total > 0 ? Math.max(0, Math.min(100, Math.round((current / total) * 100))) : undefined;
      if (key.includes('fetch')) {
        onProgress?.({
          stage: 'ai_download',
          label:
            pct !== undefined
              ? `Baixando modelo IA (cacheado após 1ª vez): ${pct}%`
              : 'Baixando modelo IA...',
          percent: pct,
        });
      } else {
        onProgress?.({
          stage: 'ai_segment',
          label:
            pct !== undefined
              ? `Recortando produto com precisão IA: ${pct}%`
              : 'Recortando produto com precisão IA...',
          percent: pct,
        });
      }
    },
  });

  const { image: cutoutImg, width, height } = await decodeImageBlob(
    cutoutBlob,
    'recorte-ia.png'
  );

  const resultCanvas = document.createElement('canvas');
  resultCanvas.width = width;
  resultCanvas.height = height;
  const ctx = resultCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Contexto gráfico indisponível para o recorte IA.');
  }
  ctx.drawImage(cutoutImg, 0, 0, width, height);
  return resultCanvas;
}

/**
 * Studio alpha-channel refinement for AI cutouts:
 * - Removes faint background dust (alpha <= 10 -> 0) without harsh S-curve stair-stepping
 * - Removes isolated tiny floating noise islands outside the main subject
 * - Solidifies deep enclosed interior cavities (e.g. white coconut flesh / light bottles)
 *   while staying 2px inset from outer silhouette edges so borders remain silky anti-aliased
 */
function refineAiCutoutCanvas(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const { width, height } = canvas;
  if (width < 6 || height < 6) return;

  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  const total = width * height;

  // 1. Clean faint background haze while preserving smooth native neural anti-aliasing
  for (let p = 0; p < total; p++) {
    const aIdx = p * 4 + 3;
    const a = data[aIdx];
    if (a <= 10) {
      data[aIdx] = 0;
    } else if (a >= 248) {
      data[aIdx] = 255;
    }
  }

  // 2. Remove tiny isolated stray islands (< 0.12% of image area)
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  const minIslandPixels = Math.max(24, Math.round(total * 0.0012));

  for (let start = 0; start < total; start++) {
    if (visited[start] || data[start * 4 + 3] < 24) continue;

    let head = 0;
    let tail = 0;
    visited[start] = 1;
    queue[tail++] = start;

    while (head < tail) {
      const curr = queue[head++];
      const cx = curr % width;
      const cy = (curr - cx) / width;

      const tryVisit = (n: number) => {
        if (!visited[n] && data[n * 4 + 3] >= 24) {
          visited[n] = 1;
          queue[tail++] = n;
        }
      };

      if (cx > 0) tryVisit(curr - 1);
      if (cx < width - 1) tryVisit(curr + 1);
      if (cy > 0) tryVisit(curr - width);
      if (cy < height - 1) tryVisit(curr + width);
    }

    if (tail < minIslandPixels) {
      for (let i = 0; i < tail; i++) {
        data[queue[i] * 4 + 3] = 0;
      }
    }
  }

  // 3. Mark exterior transparent space via border flood-fill
  const exterior = new Uint8Array(total);
  let extHead = 0;
  let extTail = 0;

  const seedExterior = (p: number) => {
    if (exterior[p] === 0 && data[p * 4 + 3] < 115) {
      exterior[p] = 1;
      queue[extTail++] = p;
    }
  };

  for (let x = 0; x < width; x++) {
    seedExterior(x);
    seedExterior((height - 1) * width + x);
  }
  for (let y = 1; y < height - 1; y++) {
    seedExterior(y * width);
    seedExterior(y * width + (width - 1));
  }

  while (extHead < extTail) {
    const curr = queue[extHead++];
    const cx = curr % width;
    const cy = (curr - cx) / width;
    if (cx > 0) seedExterior(curr - 1);
    if (cx < width - 1) seedExterior(curr + 1);
    if (cy > 0) seedExterior(curr - width);
    if (cy < height - 1) seedExterior(curr + width);
  }

  // Dilate exterior mask by 2px so interior solidification NEVER hardens the outer anti-aliased edge
  const nearExterior = new Uint8Array(exterior);
  for (let pass = 0; pass < 2; pass++) {
    const prev = new Uint8Array(nearExterior);
    for (let y = 1; y < height - 1; y++) {
      const row = y * width;
      for (let x = 1; x < width - 1; x++) {
        const p = row + x;
        if (
          prev[p] ||
          prev[p - 1] ||
          prev[p + 1] ||
          prev[p - width] ||
          prev[p + width]
        ) {
          nearExterior[p] = 1;
        }
      }
    }
  }

  // Solidify deep enclosed interior cavities (e.g. white coconut hollow, white labels) while keeping outer edges silky
  for (let p = 0; p < total; p++) {
    if (nearExterior[p] === 0) {
      const a = data[p * 4 + 3];
      if (a >= 45 && a < 255) {
        data[p * 4 + 3] = 255;
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);
}

/**
 * Final-resolution studio edge matting pass (applied to the transparent cutout layer at target px):
 * 1) Separable 5-tap Gaussian alpha smoothing strictly on the silhouette boundary band -> zero pixel stair-steps
 * 2) Foreground color-bleed defringe -> replaces background tint trapped in semi-transparent border pixels
 *    with true nearby foreground colors (Photoshop Defringe technique)
 */
function polishFinalCutoutLayer(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const { width, height } = canvas;
  if (width < 8 || height < 8) return;

  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  const total = width * height;

  // Snapshot original alpha
  const origAlpha = new Uint8ClampedArray(total);
  for (let p = 0; p < total; p++) {
    origAlpha[p] = data[p * 4 + 3];
  }

  // Identify boundary band (pixels within 2px of an alpha transition between transparent and opaque)
  const isEdgeBand = new Uint8Array(total);
  for (let y = 2; y < height - 2; y++) {
    const row = y * width;
    for (let x = 2; x < width - 2; x++) {
      const p = row + x;
      const a = origAlpha[p];
      if (a > 0 && a < 255) {
        isEdgeBand[p] = 1;
        isEdgeBand[p - 1] = 1;
        isEdgeBand[p + 1] = 1;
        isEdgeBand[p - width] = 1;
        isEdgeBand[p + width] = 1;
      } else if (a === 255) {
        if (
          origAlpha[p - 1] < 240 ||
          origAlpha[p + 1] < 240 ||
          origAlpha[p - width] < 240 ||
          origAlpha[p + width] < 240
        ) {
          isEdgeBand[p] = 1;
        }
      }
    }
  }

  // 1. Separable 5-tap Gaussian blur [1, 4, 6, 4, 1] / 16 strictly on alpha along the silhouette band
  const horizAlpha = new Float32Array(total);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const p = row + x;
      if (!isEdgeBand[p] || x < 2 || x >= width - 2) {
        horizAlpha[p] = origAlpha[p];
      } else {
        horizAlpha[p] =
          (origAlpha[p - 2] +
            4 * origAlpha[p - 1] +
            6 * origAlpha[p] +
            4 * origAlpha[p + 1] +
            origAlpha[p + 2]) /
          16;
      }
    }
  }

  const smoothAlpha = new Uint8ClampedArray(total);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const p = row + x;
      if (!isEdgeBand[p] || y < 2 || y >= height - 2) {
        smoothAlpha[p] = origAlpha[p];
      } else {
        const blurred =
          (horizAlpha[p - 2 * width] +
            4 * horizAlpha[p - width] +
            6 * horizAlpha[p] +
            4 * horizAlpha[p + width] +
            horizAlpha[p + 2 * width]) /
          16;
        // Gentle sub-pixel anti-aliasing remap: trims outer micro-fuzz while keeping curves silky
        const norm = blurred / 255;
        const lo = 0.08;
        const hi = 0.94;
        if (norm <= lo) {
          smoothAlpha[p] = 0;
        } else if (norm >= hi) {
          smoothAlpha[p] = 255;
        } else {
          const t = (norm - lo) / (hi - lo);
          smoothAlpha[p] = Math.round(t * 255);
        }
      }
    }
  }

  // 2. Foreground color-bleed defringe for semi-transparent edge pixels
  // Replaces residual background tint on border pixels with nearby solidly opaque foreground color
  const srcCopy = new Uint8ClampedArray(data);
  for (let y = 3; y < height - 3; y++) {
    const row = y * width;
    for (let x = 3; x < width - 3; x++) {
      const p = row + x;
      const newA = smoothAlpha[p];
      data[p * 4 + 3] = newA;

      if (newA > 0 && newA < 238) {
        let sumR = 0;
        let sumG = 0;
        let sumB = 0;
        let sumW = 0;

        for (let dy = -3; dy <= 3; dy++) {
          const nRow = (y + dy) * width;
          for (let dx = -3; dx <= 3; dx++) {
            const np = nRow + (x + dx);
            const na = origAlpha[np];
            if (na >= 230) {
              const distSq = dx * dx + dy * dy;
              const w = na / (1 + distSq);
              const ni = np * 4;
              sumR += srcCopy[ni] * w;
              sumG += srcCopy[ni + 1] * w;
              sumB += srcCopy[ni + 2] * w;
              sumW += w;
            }
          }
        }

        if (sumW > 0) {
          const blend = 1 - newA / 238; // stronger defringe closer to outer transparent rim
          const i = p * 4;
          const fgR = sumR / sumW;
          const fgG = sumG / sumW;
          const fgB = sumB / sumW;
          data[i] = Math.round(srcCopy[i] * (1 - blend) + fgR * blend);
          data[i + 1] = Math.round(srcCopy[i + 1] * (1 - blend) + fgG * blend);
          data[i + 2] = Math.round(srcCopy[i + 2] * (1 - blend) + fgB * blend);
        }
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);
}

// ============================================================================
// FAST EDGE-AWARE STUDIO BACKGROUND REMOVAL (SOLID / WHITE BACKGROUNDS)
// ============================================================================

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
  }
  for (let y = 0; y < height; y += stepY) {
    samplePixel(0, y, 1);
    samplePixel(width - 1, y, 1);
  }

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
 * Computes a Sobel gradient magnitude map so solid-background flood-fill
 * respects crisp object boundaries (preventing leaks into light-colored bottles).
 */
function computeEdgeGradientMap(
  data: Uint8ClampedArray,
  width: number,
  height: number
): Uint8Array {
  const total = width * height;
  const lum = new Uint8Array(total);
  for (let p = 0; p < total; p++) {
    const i = p * 4;
    lum[p] = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
  }

  const grad = new Uint8Array(total);
  for (let y = 1; y < height - 1; y++) {
    const row = y * width;
    for (let x = 1; x < width - 1; x++) {
      const p = row + x;
      const gx =
        -lum[p - width - 1] +
        lum[p - width + 1] -
        2 * lum[p - 1] +
        2 * lum[p + 1] -
        lum[p + width - 1] +
        lum[p + width + 1];
      const gy =
        -lum[p - width - 1] -
        2 * lum[p - width] -
        lum[p - width + 1] +
        lum[p + width - 1] +
        2 * lum[p + width] +
        lum[p + width + 1];
      grad[p] = Math.min(255, Math.round(Math.sqrt(gx * gx + gy * gy) * 0.25));
    }
  }
  return grad;
}

function removeSolidBackgroundFromCanvas(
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
  if (sampled.opaqueBorderRatio < 0.08) {
    return { detectedHex: null };
  }

  const bgR = mode === 'white' ? 255 : sampled.r;
  const bgG = mode === 'white' ? 255 : sampled.g;
  const bgB = mode === 'white' ? 255 : sampled.b;

  const gradMap = computeEdgeGradientMap(data, width, height);

  const primaryThreshold = Math.max(8, Math.min(95, tolerance * 1.15));
  const softOuterThreshold = primaryThreshold + (feather ? 20 : 6);
  const neighborStepThreshold = Math.max(8, primaryThreshold * 0.34);
  const edgeBarrier = Math.max(18, 42 - tolerance * 0.22);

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
      const chroma = Math.max(r, g, b) - Math.min(r, g, b);
      const dist = colorDistance(r, g, b, 255, 255, 255);
      return dist <= threshold && chroma <= Math.max(18, threshold * 0.65);
    }

    return colorDistance(r, g, b, bgR, bgG, bgB) <= threshold;
  };

  const tryEnqueueBorder = (x: number, y: number) => {
    const pIdx = y * width + x;
    if (state[pIdx] !== 0) return;
    if (matchesBackground(pIdx, primaryThreshold)) {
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

  while (qHead < qTail) {
    const curr = queue[qHead++];
    const cx = curr % width;
    const cy = (curr - cx) / width;
    const ci = curr * 4;
    const cr = data[ci];
    const cg = data[ci + 1];
    const cb = data[ci + 2];

    const checkNeighbor = (nx: number, ny: number) => {
      const nIdx = ny * width + nx;
      if (state[nIdx] !== 0) return;

      const ni = nIdx * 4;
      if (data[ni + 3] < 18) {
        state[nIdx] = 1;
        queue[qTail++] = nIdx;
        return;
      }

      // Stop flood fill at sharp object edges
      if (gradMap[nIdx] >= edgeBarrier) {
        state[nIdx] = 2;
        return;
      }

      const nr = data[ni];
      const ng = data[ni + 1];
      const nb = data[ni + 2];
      const distBg = colorDistance(nr, ng, nb, bgR, bgG, bgB);
      const distStep = colorDistance(nr, ng, nb, cr, cg, cb);

      const ok =
        mode === 'white'
          ? matchesBackground(nIdx, primaryThreshold) &&
            distStep <= neighborStepThreshold * 1.4
          : distBg <= primaryThreshold && distStep <= neighborStepThreshold * 1.4;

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

  for (let p = 0; p < totalPixels; p++) {
    if (state[p] === 1) {
      data[p * 4 + 3] = 0;
    }
  }

  if (feather) {
    const boundaryPixels: number[] = [];
    for (let y = 1; y < height - 1; y++) {
      const rowOffset = y * width;
      for (let x = 1; x < width - 1; x++) {
        const p = rowOffset + x;
        if (state[p] === 1) continue;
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
      const dist = colorDistance(data[i], data[i + 1], data[i + 2], bgR, bgG, bgB);
      if (dist < softOuterThreshold) {
        const factor = Math.max(
          0,
          Math.min(1, (dist - primaryThreshold * 0.65) / span)
        );
        const smoothAlpha = factor * factor * (3 - 2 * factor);
        data[i + 3] = Math.round(a * smoothAlpha);
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return { detectedHex: rgbToHex(bgR, bgG, bgB) };
}

// ============================================================================
// BOUNDING BOX, CRISP MULTI-STEP SCALING & STUDIO SHARPENING
// ============================================================================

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
      // Ignore faint < 11% alpha dust when computing tight subject frame
      if (data[(row + x) * 4 + 3] >= 28) {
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

  // Halve progressively while > 1.85x target size for crisp labels & anti-aliased silhouettes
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

/**
 * Applies a delicate studio Unsharp Mask exclusively on opaque interior pixels
 * so product typography and packaging details stay crisp without creating edge halos.
 */
function applyGentleSharpen(canvas: HTMLCanvasElement, amount = 0.24): void {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const { width, height } = canvas;
  if (width < 4 || height < 4) return;

  const imgData = ctx.getImageData(0, 0, width, height);
  const src = new Uint8ClampedArray(imgData.data);
  const dst = imgData.data;

  for (let y = 1; y < height - 1; y++) {
    const row = y * width;
    for (let x = 1; x < width - 1; x++) {
      const p = row + x;
      const i = p * 4;

      // Only sharpen solidly opaque pixels surrounded by opaque neighbors (avoids transparent edge halo)
      if (
        src[i + 3] < 240 ||
        src[(p - 1) * 4 + 3] < 240 ||
        src[(p + 1) * 4 + 3] < 240 ||
        src[(p - width) * 4 + 3] < 240 ||
        src[(p + width) * 4 + 3] < 240
      ) {
        continue;
      }

      for (let c = 0; c < 3; c++) {
        const center = src[i + c];
        const blur =
          (center * 4 +
            src[(p - 1) * 4 + c] +
            src[(p + 1) * 4 + c] +
            src[(p - width) * 4 + c] +
            src[(p + width) * 4 + c]) /
          8;
        const sharpened = center + (center - blur) * amount;
        dst[i + c] = Math.max(0, Math.min(255, Math.round(sharpened)));
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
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
  settings: ImageConverterSettings,
  onProgress?: (info: ConversionProgressInfo) => void
): Promise<ConvertedImageResult> {
  const startedAt = performance.now();
  onProgress?.({
    stage: 'decoding',
    label: 'Lendo imagem original...',
  });

  const { image, width: origW, height: origH } = await decodeImageFile(file);

  const safeTargetW = Math.max(32, Math.min(4096, Math.round(settings.width || 800)));
  const safeTargetH = Math.max(32, Math.min(4096, Math.round(settings.height || 800)));

  // Keep generous working resolution for high-precision edges.
  // For smaller source photos using AI segmentation, lift to native matte resolution (up to 1024px)
  // BEFORE ISNet runs so the neural mask stays velvety smooth instead of upscaling a coarse low-res mask.
  const maxWorkDim = settings.removeBackground
    ? Math.max(1400, Math.min(2048, Math.max(safeTargetW, safeTargetH) * 1.5))
    : Math.max(origW, origH);

  let workW = origW;
  let workH = origH;
  if (Math.max(workW, workH) > maxWorkDim) {
    const scale = maxWorkDim / Math.max(workW, workH);
    workW = Math.max(1, Math.round(workW * scale));
    workH = Math.max(1, Math.round(workH * scale));
  } else if (
    settings.removeBackground &&
    settings.bgEngine === 'ai_precision' &&
    settings.resizeMode !== 'original'
  ) {
    const desiredAiDim = Math.min(1024, Math.max(safeTargetW, safeTargetH));
    if (Math.max(workW, workH) < desiredAiDim) {
      const upScale = Math.min(2.2, desiredAiDim / Math.max(workW, workH));
      workW = Math.max(1, Math.round(workW * upScale));
      workH = Math.max(1, Math.round(workH * upScale));
    }
  }

  let workCanvas = document.createElement('canvas');
  workCanvas.width = workW;
  workCanvas.height = workH;
  const workCtx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!workCtx) {
    throw new Error('Contexto gráfico indisponível no navegador.');
  }
  workCtx.imageSmoothingEnabled = true;
  workCtx.imageSmoothingQuality = 'high';
  workCtx.drawImage(image, 0, 0, workW, workH);

  const effectiveRemoveBg = settings.removeBackground;
  let usedAiEngine = false;
  let detectedBgHex: string | null = null;

  if (effectiveRemoveBg) {
    if (settings.bgEngine === 'ai_precision') {
      workCanvas = await removeBackgroundWithAi(
        workCanvas,
        settings.aiModelQuality,
        onProgress
      );
      workW = workCanvas.width;
      workH = workCanvas.height;
      onProgress?.({
        stage: 'refining',
        label: 'Refinando contornos e removendo serrilhado...',
      });
      refineAiCutoutCanvas(workCanvas);
      usedAiEngine = true;
    } else {
      onProgress?.({
        stage: 'refining',
        label: 'Removendo fundo liso pelas bordas...',
      });
      const bgResult = removeSolidBackgroundFromCanvas(
        workCanvas,
        settings.bgDetectionMode,
        settings.bgTolerance,
        settings.bgFeather
      );
      detectedBgHex = bgResult.detectedHex;
    }
  }

  // Optional gentle auto-centering: preserves natural framing by default;
  // when enabled, adds safe breathing buffer and caps zoom boost so it never over-crops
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
    if (bbox && bbox.sw > 8 && bbox.sh > 8) {
      // Expand tight bbox slightly so edges never feel cramped, and cap zoom boost to <= 1.25x
      const padX = Math.round(bbox.sw * 0.04);
      const padY = Math.round(bbox.sh * 0.04);
      const bx = Math.max(0, bbox.sx - padX);
      const by = Math.max(0, bbox.sy - padY);
      const bw = Math.min(workW - bx, bbox.sw + padX * 2);
      const bh = Math.min(workH - by, bbox.sh + padY * 2);

      // Keep at least 78% of the original frame span so centering never causes excessive zoom
      const minCropW = Math.round(workW * 0.78);
      const minCropH = Math.round(workH * 0.78);
      const finalCropW = Math.min(workW, Math.max(bw, minCropW));
      const finalCropH = Math.min(workH, Math.max(bh, minCropH));
      const centerX = bx + bw * 0.5;
      const centerY = by + bh * 0.5;

      srcX = Math.max(0, Math.min(workW - finalCropW, Math.round(centerX - finalCropW * 0.5)));
      srcY = Math.max(0, Math.min(workH - finalCropH, Math.round(centerY - finalCropH * 0.5)));
      srcW = finalCropW;
      srcH = finalCropH;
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
    // 'contain' — exact W x H canvas with generous balanced breathing margin
    outW = safeTargetW;
    outH = safeTargetH;
    const padRatio = Math.max(0, Math.min(0.28, (settings.paddingPercent || 0) / 100));
    const usableW = outW * (1 - padRatio * 2);
    const usableH = outH * (1 - padRatio * 2);
    const scale = Math.min(usableW / srcW, usableH / srcH);
    dstW = Math.max(1, Math.round(srcW * scale));
    dstH = Math.max(1, Math.round(srcH * scale));
    dstX = Math.round((outW - dstW) * 0.5);
    dstY = Math.round((outH - dstH) * 0.5);
  }

  onProgress?.({
    stage: 'encoding',
    label: `Aplicando acabamento final em ${settings.outputFormat.toUpperCase()}...`,
  });

  // Render scaled subject onto a dedicated transparent layer first so edge anti-aliasing & defringe
  // always run on true alpha at the exact final pixel resolution
  const subjectLayer = document.createElement('canvas');
  subjectLayer.width = outW;
  subjectLayer.height = outH;
  const subjectCtx = subjectLayer.getContext('2d', { willReadFrequently: true });
  if (!subjectCtx) {
    throw new Error('Falha ao criar camada de exportação da imagem.');
  }

  drawCrispScaled(
    workCanvas,
    srcX,
    srcY,
    srcW,
    srcH,
    subjectCtx,
    dstX,
    dstY,
    dstW,
    dstH
  );

  // Run Photoshop-grade Gaussian edge anti-aliasing + color-bleed defringe at final resolution
  if (effectiveRemoveBg && settings.bgFeather) {
    polishFinalCutoutLayer(subjectLayer);
  }

  // Apply delicate interior-only sharpening so packaging typography stays crisp without touching edges
  if (settings.sharpen && (dstW < srcW || dstH < srcH || effectiveRemoveBg)) {
    applyGentleSharpen(subjectLayer, 0.18);
  }

  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;
  const outCtx = outCanvas.getContext('2d', { willReadFrequently: true });
  if (!outCtx) {
    throw new Error('Falha ao criar camada final da imagem.');
  }

  const wantsTransparentCanvas =
    settings.outputFormat !== 'jpeg' &&
    ((effectiveRemoveBg && settings.cutoutBackdrop === 'transparent') ||
      (!effectiveRemoveBg &&
        (file.type === 'image/png' ||
          file.type === 'image/webp' ||
          file.type === 'image/svg+xml' ||
          file.name.toLowerCase().endsWith('.png') ||
          file.name.toLowerCase().endsWith('.webp') ||
          file.name.toLowerCase().endsWith('.svg'))));

  if (!wantsTransparentCanvas) {
    outCtx.fillStyle = settings.opaqueFillColor || '#FFFFFF';
    outCtx.fillRect(0, 0, outW, outH);
  }

  outCtx.drawImage(subjectLayer, 0, 0);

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
    usedAiEngine,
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
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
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
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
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
