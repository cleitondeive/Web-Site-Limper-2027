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
  subjectScalePercent: number; // 65..120 (100 = tamanho original da foto)
  paddingPercent: number; // 0..24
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
  aiModelQuality: 'isnet_quint8',
  cutoutBackdrop: 'transparent',
  bgDetectionMode: 'auto',
  bgTolerance: 24,
  bgFeather: true,
  autoCenterCutout: false,
  subjectScalePercent: 100,
  paddingPercent: 0,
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
  fallbackNotice: string | null;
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

const IMGLY_CDN_PUBLIC_PATH =
  'https://staticimgly.com/@imgly/background-removal-data/1.7.0/dist/';

let preferredAiPublicPath: string | null = null;

function getSameOriginAiPublicPath(): string | null {
  if (typeof window === 'undefined' || !window.location?.origin) return null;
  if (!window.location.origin.startsWith('http')) return null;
  return `${window.location.origin}/api/bg-removal-assets/`;
}

/**
 * Runs client-side ISNet neural foreground segmentation with automatic resilience:
 * - Resizes neural input to <= 1024px (ISNet's native resolution) to prevent browser WASM OOM crashes,
 *   then transfers the high-precision alpha mask back onto the crisp full-resolution canvas
 * - Forces device='cpu' and proxyToWorker=false to avoid WebGPU driver and iframe worker crashes
 * - Automatically retries via same-origin server proxy (/api/bg-removal-assets/) and lighter
 *   isnet_quint8 model if direct CDN fetch is blocked by CORS/ad-blocker or runs out of memory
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

  // Cap neural input at 1024px (ISNet's native tensor resolution) to keep WASM memory low & fast
  const maxAiDim = 1024;
  let aiInputCanvas = sourceCanvas;
  if (Math.max(sourceCanvas.width, sourceCanvas.height) > maxAiDim) {
    const scale = maxAiDim / Math.max(sourceCanvas.width, sourceCanvas.height);
    aiInputCanvas = document.createElement('canvas');
    aiInputCanvas.width = Math.max(1, Math.round(sourceCanvas.width * scale));
    aiInputCanvas.height = Math.max(1, Math.round(sourceCanvas.height * scale));
    const aiCtx = aiInputCanvas.getContext('2d');
    if (aiCtx) {
      aiCtx.imageSmoothingEnabled = true;
      aiCtx.imageSmoothingQuality = 'high';
      aiCtx.drawImage(sourceCanvas, 0, 0, aiInputCanvas.width, aiInputCanvas.height);
    }
  }

  // Pass a clean PNG blob of the working canvas so any input format (SVG, AVIF, WebP, JPG) works seamlessly
  const inputBlob = await canvasToBlob(aiInputCanvas, 'image/png', 1);

  const sameOriginPath = getSameOriginAiPublicPath();
  const primaryPath = preferredAiPublicPath || IMGLY_CDN_PUBLIC_PATH;
  const attempts: { publicPath: string; model: AiModelQuality; labelPrefix: string }[] = [
    {
      publicPath: primaryPath,
      model: modelQuality,
      labelPrefix: 'Baixando modelo IA (cacheado após 1ª vez)',
    },
  ];

  // Add automatic recovery path (same-origin server proxy + lighter uint8 model if fp16 failed)
  if (sameOriginPath && primaryPath !== sameOriginPath) {
    attempts.push({
      publicPath: sameOriginPath,
      model: 'isnet_quint8',
      labelPrefix: 'Reconectando modelo IA via servidor seguro',
    });
  } else if (modelQuality !== 'isnet_quint8') {
    attempts.push({
      publicPath: primaryPath,
      model: 'isnet_quint8',
      labelPrefix: 'Ajustando para modelo IA otimizado',
    });
  }

  let cutoutBlob: Blob | null = null;
  let lastError: unknown = null;

  for (let idx = 0; idx < attempts.length; idx++) {
    const attempt = attempts[idx];
    try {
      if (idx > 0) {
        onProgress?.({
          stage: 'ai_download',
          label: `${attempt.labelPrefix}...`,
        });
      }

      cutoutBlob = await removeBackground(inputBlob, {
        publicPath: attempt.publicPath,
        device: 'cpu',
        proxyToWorker: false,
        model: attempt.model,
        output: {
          format: 'image/png',
          quality: 1,
        },
        progress: (key: string, current: number, total: number) => {
          const pct =
            total > 0
              ? Math.max(0, Math.min(100, Math.round((current / total) * 100)))
              : undefined;
          if (key.includes('fetch')) {
            onProgress?.({
              stage: 'ai_download',
              label:
                pct !== undefined
                  ? `${attempt.labelPrefix}: ${pct}%`
                  : `${attempt.labelPrefix}...`,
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

      preferredAiPublicPath = attempt.publicPath;
      break;
    } catch (err) {
      lastError = err;
      console.warn(
        `[ImageConverter] Tentativa IA ${idx + 1}/${attempts.length} (${attempt.model}) falhou:`,
        err
      );
    }
  }

  if (!cutoutBlob) {
    throw lastError instanceof Error
      ? lastError
      : new Error('Motor IA indisponível no navegador.');
  }

  const { image: cutoutImg, width, height } = await decodeImageBlob(
    cutoutBlob,
    'recorte-ia.png'
  );

  // If AI ran at native 1024px while sourceCanvas is higher res, apply the smooth neural alpha mask
  // onto the crisp full-resolution sourceCanvas so packaging text stays razor-sharp
  if (
    aiInputCanvas !== sourceCanvas &&
    (sourceCanvas.width !== width || sourceCanvas.height !== height)
  ) {
    const fullCanvas = document.createElement('canvas');
    fullCanvas.width = sourceCanvas.width;
    fullCanvas.height = sourceCanvas.height;
    const fullCtx = fullCanvas.getContext('2d', { willReadFrequently: true });
    if (fullCtx) {
      fullCtx.imageSmoothingEnabled = true;
      fullCtx.imageSmoothingQuality = 'high';
      fullCtx.drawImage(sourceCanvas, 0, 0);
      fullCtx.globalCompositeOperation = 'destination-in';
      fullCtx.drawImage(cutoutImg, 0, 0, fullCanvas.width, fullCanvas.height);
      fullCtx.globalCompositeOperation = 'source-over';
      return fullCanvas;
    }
  }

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
 * 1) 3x3 Median filter on the silhouette band -> vaporizes single-pixel & JPEG stair-step jaggies
 * 2) Separable 5-tap Gaussian alpha smoothing + gentle smoothstep micro-contraction -> trims residual halo
 * 3) Final 3-tap sub-pixel anti-aliasing polish -> velvety continuous curves with zero pixelation
 * 4) Deep-interior core foreground color decontamination -> samples strictly from >=2px interior pixels
 *    (never sampling white halo rims!) so semi-transparent borders carry 100% pure product color
 */
function polishFinalCutoutLayer(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const { width, height } = canvas;
  if (width < 10 || height < 10) return;

  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  const total = width * height;

  // Snapshot original alpha
  const origAlpha = new Uint8ClampedArray(total);
  for (let p = 0; p < total; p++) {
    origAlpha[p] = data[p * 4 + 3];
  }

  // Identify 3px silhouette boundary band (pixels near any transparent/opaque transition)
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
        isEdgeBand[p - width - 1] = 1;
        isEdgeBand[p - width + 1] = 1;
        isEdgeBand[p + width - 1] = 1;
        isEdgeBand[p + width + 1] = 1;
      } else if (a === 255) {
        if (
          origAlpha[p - 1] < 245 ||
          origAlpha[p + 1] < 245 ||
          origAlpha[p - width] < 245 ||
          origAlpha[p + width] < 245
        ) {
          isEdgeBand[p] = 1;
          isEdgeBand[p - 1] = 1;
          isEdgeBand[p + 1] = 1;
          isEdgeBand[p - width] = 1;
          isEdgeBand[p + width] = 1;
        }
      }
    }
  }

  // 1. 3x3 Median filter strictly along the silhouette band (eliminates jagged stair-steps & JPEG notches)
  const medianAlpha = new Float32Array(total);
  const win = new Uint8Array(9);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const p = row + x;
      if (!isEdgeBand[p] || x < 1 || x >= width - 1 || y < 1 || y >= height - 1) {
        medianAlpha[p] = origAlpha[p];
        continue;
      }
      win[0] = origAlpha[p - width - 1];
      win[1] = origAlpha[p - width];
      win[2] = origAlpha[p - width + 1];
      win[3] = origAlpha[p - 1];
      win[4] = origAlpha[p];
      win[5] = origAlpha[p + 1];
      win[6] = origAlpha[p + width - 1];
      win[7] = origAlpha[p + width];
      win[8] = origAlpha[p + width + 1];
      // Fast inline insertion sort for 9 elements
      for (let i = 1; i < 9; i++) {
        const key = win[i];
        let j = i - 1;
        while (j >= 0 && win[j] > key) {
          win[j + 1] = win[j];
          j--;
        }
        win[j + 1] = key;
      }
      medianAlpha[p] = win[4] * 0.72 + origAlpha[p] * 0.28;
    }
  }

  // 2. Separable 5-tap Gaussian blur [1, 4, 6, 4, 1] / 16 strictly on alpha along the silhouette band
  const horizAlpha = new Float32Array(total);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const p = row + x;
      if (!isEdgeBand[p] || x < 2 || x >= width - 2) {
        horizAlpha[p] = medianAlpha[p];
      } else {
        horizAlpha[p] =
          (medianAlpha[p - 2] +
            4 * medianAlpha[p - 1] +
            6 * medianAlpha[p] +
            4 * medianAlpha[p + 1] +
            medianAlpha[p + 2]) /
          16;
      }
    }
  }

  const contractedAlpha = new Float32Array(total);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const p = row + x;
      if (!isEdgeBand[p] || y < 2 || y >= height - 2) {
        contractedAlpha[p] = origAlpha[p];
      } else {
        const blurred =
          (horizAlpha[p - 2 * width] +
            4 * horizAlpha[p - width] +
            6 * horizAlpha[p] +
            4 * horizAlpha[p + width] +
            horizAlpha[p + 2 * width]) /
          16;
        // Gentle sub-pixel smoothstep micro-contraction (trims ~0.4px outer white halo while keeping smooth edges)
        const norm = blurred / 255;
        const lo = 0.2;
        const hi = 0.88;
        if (norm <= lo) {
          contractedAlpha[p] = 0;
        } else if (norm >= hi) {
          contractedAlpha[p] = 255;
        } else {
          const t = (norm - lo) / (hi - lo);
          const s = t * t * (3 - 2 * t);
          contractedAlpha[p] = s * 255;
        }
      }
    }
  }

  // 3. Final lightweight 3-tap separable AA polish [1, 3, 1] / 5 on transition contour for silky curves
  const aaHoriz = new Float32Array(total);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const p = row + x;
      if (!isEdgeBand[p] || x < 1 || x >= width - 1) {
        aaHoriz[p] = contractedAlpha[p];
      } else {
        aaHoriz[p] =
          (contractedAlpha[p - 1] + 3 * contractedAlpha[p] + contractedAlpha[p + 1]) /
          5;
      }
    }
  }

  const smoothAlpha = new Uint8ClampedArray(total);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const p = row + x;
      if (!isEdgeBand[p] || y < 1 || y >= height - 1) {
        smoothAlpha[p] = Math.round(contractedAlpha[p]);
      } else {
        const val =
          (aaHoriz[p - width] + 3 * aaHoriz[p] + aaHoriz[p + width]) / 5;
        smoothAlpha[p] = val <= 4 ? 0 : val >= 252 ? 255 : Math.round(val);
      }
    }
  }

  // 4. Deep-interior foreground core mask (strictly >=2px inside solid silhouette so we NEVER sample white halo rims)
  const isDeepCore = new Uint8Array(total);
  for (let y = 2; y < height - 2; y++) {
    const row = y * width;
    for (let x = 2; x < width - 2; x++) {
      const p = row + x;
      if (
        smoothAlpha[p] >= 250 &&
        origAlpha[p - 2] >= 240 &&
        origAlpha[p + 2] >= 240 &&
        origAlpha[p - 2 * width] >= 240 &&
        origAlpha[p + 2 * width] >= 240 &&
        origAlpha[p - width - 1] >= 240 &&
        origAlpha[p - width + 1] >= 240 &&
        origAlpha[p + width - 1] >= 240 &&
        origAlpha[p + width + 1] >= 240
      ) {
        isDeepCore[p] = 1;
      }
    }
  }

  // 5. Foreground color-bleed decontamination (Photoshop Decontaminate Colors)
  // Replaces residual white/background tint on semi-transparent border pixels & outermost 1px rim
  // with pure interior product color
  const srcCopy = new Uint8ClampedArray(data);
  for (let y = 4; y < height - 4; y++) {
    const row = y * width;
    for (let x = 4; x < width - 4; x++) {
      const p = row + x;
      const newA = smoothAlpha[p];
      data[p * 4 + 3] = newA;

      if (newA === 0) continue;

      const isOuterSolidRim =
        newA >= 252 &&
        (smoothAlpha[p - 1] < 215 ||
          smoothAlpha[p + 1] < 215 ||
          smoothAlpha[p - width] < 215 ||
          smoothAlpha[p + width] < 215);

      if (newA < 252 || isOuterSolidRim) {
        let sumR = 0;
        let sumG = 0;
        let sumB = 0;
        let sumW = 0;

        // First prefer strictly deep-interior core pixels (radius 4px)
        for (let dy = -4; dy <= 4; dy++) {
          const nRow = (y + dy) * width;
          for (let dx = -4; dx <= 4; dx++) {
            const np = nRow + (x + dx);
            if (isDeepCore[np]) {
              const distSq = dx * dx + dy * dy;
              const w = 1 / (0.8 + distSq);
              const ni = np * 4;
              sumR += srcCopy[ni] * w;
              sumG += srcCopy[ni + 1] * w;
              sumB += srcCopy[ni + 2] * w;
              sumW += w;
            }
          }
        }

        // Fallback for ultra-thin features (< 4px wide like thin fibers/stems)
        if (sumW === 0) {
          for (let dy = -3; dy <= 3; dy++) {
            const nRow = (y + dy) * width;
            for (let dx = -3; dx <= 3; dx++) {
              const np = nRow + (x + dx);
              if (smoothAlpha[np] >= 242) {
                const distSq = dx * dx + dy * dy;
                const w = 1 / (1 + distSq);
                const ni = np * 4;
                sumR += srcCopy[ni] * w;
                sumG += srcCopy[ni + 1] * w;
                sumB += srcCopy[ni + 2] * w;
                sumW += w;
              }
            }
          }
        }

        if (sumW > 0) {
          const i = p * 4;
          const fgR = sumR / sumW;
          const fgG = sumG / sumW;
          const fgB = sumB / sumW;
          const blend = isOuterSolidRim
            ? 0.42
            : Math.min(1, (1 - newA / 252) * 1.25 + 0.28);
          data[i] = Math.round(srcCopy[i] * (1 - blend) + fgR * blend);
          data[i + 1] = Math.round(srcCopy[i + 1] * (1 - blend) + fgG * blend);
          data[i + 2] = Math.round(srcCopy[i + 2] * (1 - blend) + fgB * blend);
        }
      }
    }
  }

  // Ensure border 4px margin also receives updated smooth alpha
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      if (y < 4 || y >= height - 4 || x < 4 || x >= width - 4) {
        data[(row + x) * 4 + 3] = smoothAlpha[row + x];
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
    // Fallback for padded PNG/WebP images whose outer canvas margin is already transparent:
    // scan the opaque bounding box perimeter to detect an inner solid background (e.g. white box)
    let minX = width;
    let minY = height;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < height; y += 2) {
      const row = y * width;
      for (let x = 0; x < width; x += 2) {
        if (data[(row + x) * 4 + 3] >= 20) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX > minX + 4 && maxY > minY + 4) {
      const innerStepX = Math.max(1, Math.floor((maxX - minX) / 60));
      const innerStepY = Math.max(1, Math.floor((maxY - minY) / 60));
      for (let x = minX; x <= maxX; x += innerStepX) {
        samplePixel(x, minY, 1);
        samplePixel(x, maxY, 1);
      }
      for (let y = minY; y <= maxY; y += innerStepY) {
        samplePixel(minX, y, 1);
        samplePixel(maxX, y, 1);
      }
      for (const bucket of buckets.values()) {
        if (bucket.count > best.count) {
          best = bucket;
        }
      }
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
 * Computes a JPEG-denoised Sobel gradient magnitude map so solid-background flood-fill
 * respects true crisp object boundaries without stopping on 8x8 JPEG mosquito artifacts
 * or transparent-margin-to-background borders.
 */
function computeEdgeGradientMap(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  bgLum: number
): Uint8Array {
  const total = width * height;
  const rawLum = new Uint8Array(total);
  for (let p = 0; p < total; p++) {
    const i = p * 4;
    rawLum[p] =
      data[i + 3] < 20
        ? bgLum
        : (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
  }

  // 3x3 Gaussian pre-denoise suppresses 8x8 JPEG block ringing in flat studio backgrounds
  // Initialize from rawLum so the 1px outer image border keeps true luminance (no false Sobel wall)
  const lum = new Uint8Array(rawLum);
  for (let y = 1; y < height - 1; y++) {
    const row = y * width;
    for (let x = 1; x < width - 1; x++) {
      const p = row + x;
      lum[p] =
        (rawLum[p - width - 1] +
          2 * rawLum[p - width] +
          rawLum[p - width + 1] +
          2 * rawLum[p - 1] +
          4 * rawLum[p] +
          2 * rawLum[p + 1] +
          rawLum[p + width - 1] +
          2 * rawLum[p + width] +
          rawLum[p + width + 1]) >>
        4;
    }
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
  if (sampled.opaqueBorderRatio === 0 && mode !== 'white') {
    return { detectedHex: null };
  }

  const bgR = mode === 'white' ? 255 : sampled.r;
  const bgG = mode === 'white' ? 255 : sampled.g;
  const bgB = mode === 'white' ? 255 : sampled.b;
  const bgLum = (bgR * 77 + bgG * 150 + bgB * 29) >> 8;

  const gradMap = computeEdgeGradientMap(data, width, height, bgLum);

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
    const isCurrTransparent = data[ci + 3] < 18;
    const cr = isCurrTransparent ? bgR : data[ci];
    const cg = isCurrTransparent ? bgG : data[ci + 1];
    const cb = isCurrTransparent ? bgB : data[ci + 2];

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
    // 2-ring soft transition cleanup around the silhouette to dissolve white JPEG compression halos
    const softSpan = Math.max(12, softOuterThreshold + 10 - primaryThreshold * 0.55);
    const ring1 = new Uint8Array(totalPixels);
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
          ring1[p] = 1;
        }
      }
    }

    for (let y = 1; y < height - 1; y++) {
      const rowOffset = y * width;
      for (let x = 1; x < width - 1; x++) {
        const p = rowOffset + x;
        if (state[p] === 1) continue;
        const isRing1 = ring1[p] === 1;
        const isRing2 =
          !isRing1 &&
          (ring1[p - 1] === 1 ||
            ring1[p + 1] === 1 ||
            ring1[p - width] === 1 ||
            ring1[p + width] === 1);
        if (!isRing1 && !isRing2) continue;

        const i = p * 4;
        const a = data[i + 3];
        if (a === 0) continue;
        const dist = colorDistance(data[i], data[i + 1], data[i + 2], bgR, bgG, bgB);
        const outerLimit = isRing1 ? softOuterThreshold + 10 : softOuterThreshold;
        if (dist < outerLimit) {
          const factor = Math.max(
            0,
            Math.min(1, (dist - primaryThreshold * 0.55) / softSpan)
          );
          const smoothAlpha = factor * factor * (3 - 2 * factor);
          data[i + 3] = Math.round(a * (isRing1 ? smoothAlpha : Math.max(smoothAlpha, 0.35)));
        }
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
 * Smooth progressive upscale for small source photos so both AI and Studio Solid
 * segmentation run on a clean high-resolution grid with zero magnified pixel blocks.
 */
function drawSmoothUpscaled(
  source: CanvasImageSource,
  origW: number,
  origH: number,
  targetW: number,
  targetH: number
): HTMLCanvasElement {
  let currCanvas = document.createElement('canvas');
  currCanvas.width = origW;
  currCanvas.height = origH;
  const initCtx = currCanvas.getContext('2d', { willReadFrequently: true });
  if (!initCtx) return currCanvas;
  initCtx.imageSmoothingEnabled = true;
  initCtx.imageSmoothingQuality = 'high';
  initCtx.drawImage(source, 0, 0, origW, origH);

  // Step up gradually (max 1.55x per pass) when enlarging small thumbnails for smoother curves
  while (currCanvas.width < targetW || currCanvas.height < targetH) {
    const nextW = Math.min(targetW, Math.max(currCanvas.width + 1, Math.round(currCanvas.width * 1.55)));
    const nextH = Math.min(targetH, Math.max(currCanvas.height + 1, Math.round(currCanvas.height * 1.55)));
    const nextCanvas = document.createElement('canvas');
    nextCanvas.width = nextW;
    nextCanvas.height = nextH;
    const nextCtx = nextCanvas.getContext('2d', { willReadFrequently: true });
    if (!nextCtx) break;
    nextCtx.imageSmoothingEnabled = true;
    nextCtx.imageSmoothingQuality = 'high';
    nextCtx.drawImage(currCanvas, 0, 0, currCanvas.width, currCanvas.height, 0, 0, nextW, nextH);
    currCanvas = nextCanvas;
  }

  return currCanvas;
}

/**
 * Applies a delicate studio Unsharp Mask exclusively on deep interior opaque pixels
 * (>= 2px away from any transparent border) so typography stays crisp without haloing edges.
 */
function applyGentleSharpen(canvas: HTMLCanvasElement, amount = 0.2): void {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const { width, height } = canvas;
  if (width < 6 || height < 6) return;

  const imgData = ctx.getImageData(0, 0, width, height);
  const src = new Uint8ClampedArray(imgData.data);
  const dst = imgData.data;

  for (let y = 2; y < height - 2; y++) {
    const row = y * width;
    for (let x = 2; x < width - 2; x++) {
      const p = row + x;
      const i = p * 4;

      // Require a 2px opaque buffer around the pixel so silhouette borders are never sharpened
      if (
        src[i + 3] < 248 ||
        src[(p - 1) * 4 + 3] < 248 ||
        src[(p + 1) * 4 + 3] < 248 ||
        src[(p - width) * 4 + 3] < 248 ||
        src[(p + width) * 4 + 3] < 248 ||
        src[(p - 2) * 4 + 3] < 240 ||
        src[(p + 2) * 4 + 3] < 240 ||
        src[(p - 2 * width) * 4 + 3] < 240 ||
        src[(p + 2 * width) * 4 + 3] < 240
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

  // Keep high working resolution for crisp, zero-pixelation edges in BOTH AI and Studio Solid modes.
  // For small web thumbnails (e.g. 225x225 -> 800x800), smoothly pre-upscale BEFORE segmentation
  // so masks are computed at full target density instead of stretching coarse low-res pixel blocks.
  const maxWorkDim = settings.removeBackground
    ? Math.max(1400, Math.min(2048, Math.max(safeTargetW, safeTargetH) * 1.5))
    : Math.max(origW, origH);

  let workW = origW;
  let workH = origH;
  let needsPreUpscale = false;

  if (Math.max(workW, workH) > maxWorkDim) {
    const scale = maxWorkDim / Math.max(workW, workH);
    workW = Math.max(1, Math.round(workW * scale));
    workH = Math.max(1, Math.round(workH * scale));
  } else if (settings.removeBackground && settings.resizeMode !== 'original') {
    const desiredWorkDim = Math.min(1200, Math.max(safeTargetW, safeTargetH));
    if (Math.max(workW, workH) < desiredWorkDim) {
      const upScale = Math.min(4.0, desiredWorkDim / Math.max(workW, workH));
      workW = Math.max(1, Math.round(workW * upScale));
      workH = Math.max(1, Math.round(workH * upScale));
      needsPreUpscale = true;
    }
  }

  let workCanvas: HTMLCanvasElement;
  if (needsPreUpscale) {
    workCanvas = drawSmoothUpscaled(image, origW, origH, workW, workH);
  } else {
    workCanvas = document.createElement('canvas');
    workCanvas.width = workW;
    workCanvas.height = workH;
    const workCtx = workCanvas.getContext('2d', { willReadFrequently: true });
    if (!workCtx) {
      throw new Error('Contexto gráfico indisponível no navegador.');
    }
    workCtx.imageSmoothingEnabled = true;
    workCtx.imageSmoothingQuality = 'high';
    workCtx.drawImage(image, 0, 0, workW, workH);
  }

  const effectiveRemoveBg = settings.removeBackground;
  let usedAiEngine = false;
  let fallbackNotice: string | null = null;
  let detectedBgHex: string | null = null;

  if (effectiveRemoveBg) {
    if (settings.bgEngine === 'ai_precision') {
      try {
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
      } catch (aiErr) {
        // Automatic zero-crash fallback: seamlessly finish cutout locally using Edge-Aware Studio Engine
        console.warn('[ImageConverter] Recorte IA indisponível; usando motor local de bordas:', aiErr);
        onProgress?.({
          stage: 'refining',
          label: 'Aplicando recorte local automático de alta precisão...',
        });
        const bgResult = removeSolidBackgroundFromCanvas(
          workCanvas,
          settings.bgDetectionMode,
          settings.bgTolerance,
          settings.bgFeather
        );
        detectedBgHex = bgResult.detectedHex;
        fallbackNotice =
          'Recorte local automático aplicado (motor IA indisponível nesta rede/navegador).';
      }
    } else {
      onProgress?.({
        stage: 'refining',
        label: 'Removendo fundo liso com proteção de bordas...',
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

  // Exact framing & ZERO unintended zoom:
  // By default (subjectScalePercent = 100, paddingPercent = 0, autoCenterCutout = false),
  // removing the background preserves 100% identical framing and scale vs the original photo.
  let srcX = 0;
  let srcY = 0;
  let srcW = workW;
  let srcH = workH;

  const subjectBbox =
    effectiveRemoveBg && settings.resizeMode !== 'original'
      ? findOpaqueBoundingBox(workCanvas)
      : null;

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
    // 'contain' — preserves exact original framing at 100% scale & 0% margin,
    // with explicit user control over Scale (65%..120%), Margin (0%..24%), and pure zero-zoom centering.
    outW = safeTargetW;
    outH = safeTargetH;
    const padRatio = Math.max(0, Math.min(0.28, (settings.paddingPercent || 0) / 100));
    const usableW = outW * (1 - padRatio * 2);
    const usableH = outH * (1 - padRatio * 2);
    const baseFitScale = Math.min(usableW / srcW, usableH / srcH);

    const requestedScaleMult = Math.max(
      0.5,
      Math.min(1.35, (settings.subjectScalePercent || 100) / 100)
    );
    let finalScale = baseFitScale * requestedScaleMult;

    // If user zooms in (>100%) on a cutout, prevent the opaque product itself from clipping outside the canvas
    if (subjectBbox && subjectBbox.sw > 8 && subjectBbox.sh > 8 && requestedScaleMult > 1) {
      const safeMarginRatio = Math.max(0.03, padRatio);
      const maxSubjectW = outW * (1 - safeMarginRatio * 2);
      const maxSubjectH = outH * (1 - safeMarginRatio * 2);
      const maxAllowedScale = Math.min(
        maxSubjectW / subjectBbox.sw,
        maxSubjectH / subjectBbox.sh
      );
      finalScale = Math.min(finalScale, Math.max(baseFitScale, maxAllowedScale));
    }

    dstW = Math.max(1, Math.round(srcW * finalScale));
    dstH = Math.max(1, Math.round(srcH * finalScale));
    dstX = Math.round((outW - dstW) * 0.5);
    dstY = Math.round((outH - dstH) * 0.5);

    // Pure zero-zoom centering: shifts the subject's visual center to dead-center of the frame
    // WITHOUT cropping or zooming in at all.
    if (settings.autoCenterCutout && subjectBbox && subjectBbox.sw > 8 && subjectBbox.sh > 8) {
      const subjectCenterInDstX = (subjectBbox.sx + subjectBbox.sw * 0.5) * finalScale;
      const subjectCenterInDstY = (subjectBbox.sy + subjectBbox.sh * 0.5) * finalScale;
      const desiredDstX = Math.round(outW * 0.5 - subjectCenterInDstX);
      const desiredDstY = Math.round(outH * 0.5 - subjectCenterInDstY);

      // Clamp shift so opaque product stays comfortably inside the canvas frame
      const subjW = subjectBbox.sw * finalScale;
      const subjH = subjectBbox.sh * finalScale;
      const minX = Math.round(outW * 0.02 - subjectBbox.sx * finalScale);
      const maxX = Math.round(outW * 0.98 - (subjectBbox.sx * finalScale + subjW));
      const minY = Math.round(outH * 0.02 - subjectBbox.sy * finalScale);
      const maxY = Math.round(outH * 0.98 - (subjectBbox.sy * finalScale + subjH));

      dstX = minX <= maxX ? Math.max(minX, Math.min(maxX, desiredDstX)) : desiredDstX;
      dstY = minY <= maxY ? Math.max(minY, Math.min(maxY, desiredDstY)) : desiredDstY;
    }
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

  // Run Photoshop-grade median anti-jaggie + Gaussian AA + deep-core color decontamination at final resolution
  if (effectiveRemoveBg && settings.bgFeather) {
    polishFinalCutoutLayer(subjectLayer);
  }

  // Apply delicate interior-only sharpening when not heavily upscaling (avoids amplifying JPEG blocks)
  const isHeavilyUpscaled = dstW > origW * 1.15 || dstH > origH * 1.15;
  if (settings.sharpen && !isHeavilyUpscaled && (dstW <= origW || dstH <= origH || effectiveRemoveBg)) {
    applyGentleSharpen(subjectLayer, 0.16);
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
    fallbackNotice,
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
