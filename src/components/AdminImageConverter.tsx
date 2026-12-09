import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Archive,
  ArrowRight,
  Check,
  CheckCircle2,
  Download,
  Eraser,
  Eye,
  FileImage,
  ImagePlus,
  Link2,
  Loader2,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Unlink,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  AiModelQuality,
  BackgroundDetectionMode,
  BackgroundRemovalEngine,
  ConversionProgressInfo,
  ConvertedImageResult,
  CutoutBackdropMode,
  DEFAULT_IMAGE_CONVERTER_SETTINGS,
  DIMENSION_PRESETS,
  ImageConverterSettings,
  ImageOutputFormat,
  ImageResizeMode,
  convertImageFile,
  createZipBlob,
  decodeImageFile,
  formatFileSize,
  triggerBlobDownload,
} from '../utils/imageConverter';

type QueueItemStatus = 'pending' | 'converting' | 'done' | 'error';

interface QueueImageItem {
  id: string;
  file: File;
  originalPreviewUrl: string;
  originalWidth: number | null;
  originalHeight: number | null;
  status: QueueItemStatus;
  progressLabel: string | null;
  result: ConvertedImageResult | null;
  errorMessage: string | null;
  settingsSignature: string | null;
}

type InspectorBackdrop = 'checker' | 'white' | 'dark';

function serializeSettings(settings: ImageConverterSettings): string {
  return JSON.stringify(settings);
}

const ACCEPTED_IMAGE_EXTENSIONS = [
  'JPG',
  'JPEG',
  'PNG',
  'WEBP',
  'GIF',
  'BMP',
  'AVIF',
  'SVG',
];

function isSupportedImageFile(file: File): boolean {
  if (file.type && file.type.startsWith('image/')) return true;
  const ext = file.name.split('.').pop()?.toUpperCase() || '';
  return ACCEPTED_IMAGE_EXTENSIONS.includes(ext);
}

export const AdminImageConverter: React.FC = () => {
  const [settings, setSettings] = useState<ImageConverterSettings>(
    DEFAULT_IMAGE_CONVERTER_SETTINGS
  );
  const [items, setItems] = useState<QueueImageItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isBatchProcessing, setIsBatchProcessing] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{
    current: number;
    total: number;
    stageLabel: string;
  }>({ current: 0, total: 0, stageLabel: '' });
  const [feedbackNotice, setFeedbackNotice] = useState<{
    tone: 'neutral' | 'success' | 'warning';
    text: string;
  } | null>(null);
  const [inspectorItemId, setInspectorItemId] = useState<string | null>(null);
  const [inspectorBackdrop, setInspectorBackdrop] =
    useState<InspectorBackdrop>('checker');
  const [inspectorView, setInspectorView] = useState<
    'split' | 'converted' | 'original'
  >('split');
  const [inspectorZoom, setInspectorZoom] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const itemsRef = useRef<QueueImageItem[]>([]);
  itemsRef.current = items;
  const lockedAspectRatioRef = useRef<number>(
    DEFAULT_IMAGE_CONVERTER_SETTINGS.width /
      DEFAULT_IMAGE_CONVERTER_SETTINGS.height
  );

  const currentSignature = useMemo(
    () => serializeSettings(settings),
    [settings]
  );

  useEffect(() => {
    return () => {
      for (const item of itemsRef.current) {
        URL.revokeObjectURL(item.originalPreviewUrl);
        if (item.result?.objectUrl) {
          URL.revokeObjectURL(item.result.objectUrl);
        }
      }
    };
  }, []);

  useEffect(() => {
    if (!feedbackNotice) return;
    const timer = window.setTimeout(() => setFeedbackNotice(null), 5500);
    return () => window.clearTimeout(timer);
  }, [feedbackNotice]);

  useEffect(() => {
    if (!inspectorItemId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setInspectorItemId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inspectorItemId]);

  const activePresetId = useMemo(() => {
    if (settings.resizeMode === 'original') return 'original';
    const match = DIMENSION_PRESETS.find(
      (p) =>
        p.resizeMode !== 'original' &&
        p.width === settings.width &&
        p.height === settings.height
    );
    return match ? match.id : 'custom';
  }, [settings.resizeMode, settings.width, settings.height]);

  const handleAddFiles = useCallback(async (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    const validFiles = incoming.filter(isSupportedImageFile);
    const skippedCount = incoming.length - validFiles.length;

    if (validFiles.length === 0) {
      setFeedbackNotice({
        tone: 'warning',
        text: 'Nenhum arquivo de imagem suportado encontrado. Envie JPG, PNG, WebP, GIF, BMP, AVIF ou SVG.',
      });
      return;
    }

    const newEntries: QueueImageItem[] = validFiles.map((file) => ({
      id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      file,
      originalPreviewUrl: URL.createObjectURL(file),
      originalWidth: null,
      originalHeight: null,
      status: 'pending',
      progressLabel: null,
      result: null,
      errorMessage: null,
      settingsSignature: null,
    }));

    setItems((prev) => [...prev, ...newEntries]);

    if (skippedCount > 0) {
      setFeedbackNotice({
        tone: 'warning',
        text: `${validFiles.length} imagem(ns) adicionada(s). ${skippedCount} arquivo(s) ignorado(s) por não serem imagens.`,
      });
    } else {
      setFeedbackNotice({
        tone: 'neutral',
        text: `${validFiles.length} imagem(ns) na fila. Ajuste as opções à esquerda e clique em Converter.`,
      });
    }

    for (const entry of newEntries) {
      try {
        const meta = await decodeImageFile(entry.file);
        setItems((prev) =>
          prev.map((item) =>
            item.id === entry.id
              ? {
                  ...item,
                  originalWidth: meta.width,
                  originalHeight: meta.height,
                }
              : item
          )
        );
      } catch {
        // Surfaced if conversion runs
      }
    }
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);
      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        void handleAddFiles(e.dataTransfer.files);
      }
    },
    [handleAddFiles]
  );

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleConvertSingle = useCallback(
    async (itemId: string) => {
      const target = itemsRef.current.find((i) => i.id === itemId);
      if (!target) return;

      const snapshotSettings = { ...settings };
      const snapshotSig = serializeSettings(snapshotSettings);

      setItems((prev) =>
        prev.map((item) =>
          item.id === itemId
            ? {
                ...item,
                status: 'converting',
                progressLabel: 'Iniciando...',
                errorMessage: null,
              }
            : item
        )
      );

      try {
        const result = await convertImageFile(
          target.file,
          snapshotSettings,
          (info: ConversionProgressInfo) => {
            setItems((prev) =>
              prev.map((item) =>
                item.id === itemId
                  ? { ...item, progressLabel: info.label }
                  : item
              )
            );
          }
        );

        setItems((prev) =>
          prev.map((item) => {
            if (item.id !== itemId) return item;
            if (item.result?.objectUrl) {
              URL.revokeObjectURL(item.result.objectUrl);
            }
            return {
              ...item,
              status: 'done',
              progressLabel: null,
              originalWidth: result.originalWidth,
              originalHeight: result.originalHeight,
              result,
              errorMessage: null,
              settingsSignature: snapshotSig,
            };
          })
        );
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Erro inesperado ao converter imagem.';
        setItems((prev) =>
          prev.map((item) =>
            item.id === itemId
              ? {
                  ...item,
                  status: 'error',
                  progressLabel: null,
                  errorMessage: message,
                }
              : item
          )
        );
      }
    },
    [settings]
  );

  const handleConvertBatch = useCallback(
    async (onlyPendingOrOutdated = false) => {
      const currentList = itemsRef.current;
      if (currentList.length === 0 || isBatchProcessing) return;

      const snapshotSettings = { ...settings };
      const snapshotSig = serializeSettings(snapshotSettings);

      const targets = onlyPendingOrOutdated
        ? currentList.filter(
            (item) =>
              item.status !== 'done' || item.settingsSignature !== snapshotSig
          )
        : currentList;

      if (targets.length === 0) {
        setFeedbackNotice({
          tone: 'success',
          text: 'Todas as imagens já estão convertidas com as configurações atuais.',
        });
        return;
      }

      setIsBatchProcessing(true);
      setBatchProgress({
        current: 0,
        total: targets.length,
        stageLabel: 'Preparando fila...',
      });

      let successCount = 0;
      let failCount = 0;

      for (let i = 0; i < targets.length; i++) {
        const target = targets[i];
        if (!itemsRef.current.some((it) => it.id === target.id)) {
          continue;
        }

        setItems((prev) =>
          prev.map((item) =>
            item.id === target.id
              ? {
                  ...item,
                  status: 'converting',
                  progressLabel: 'Iniciando...',
                  errorMessage: null,
                }
              : item
          )
        );

        try {
          const result = await convertImageFile(
            target.file,
            snapshotSettings,
            (info: ConversionProgressInfo) => {
              setBatchProgress((prev) => ({
                ...prev,
                stageLabel: info.label,
              }));
              setItems((prev) =>
                prev.map((item) =>
                  item.id === target.id
                    ? { ...item, progressLabel: info.label }
                    : item
                )
              );
            }
          );
          successCount++;
          setItems((prev) =>
            prev.map((item) => {
              if (item.id !== target.id) return item;
              if (item.result?.objectUrl) {
                URL.revokeObjectURL(item.result.objectUrl);
              }
              return {
                ...item,
                status: 'done',
                progressLabel: null,
                originalWidth: result.originalWidth,
                originalHeight: result.originalHeight,
                result,
                errorMessage: null,
                settingsSignature: snapshotSig,
              };
            })
          );
        } catch (err) {
          failCount++;
          const message =
            err instanceof Error
              ? err.message
              : 'Erro ao processar arquivo de imagem.';
          setItems((prev) =>
            prev.map((item) =>
              item.id === target.id
                ? {
                    ...item,
                    status: 'error',
                    progressLabel: null,
                    errorMessage: message,
                  }
                : item
            )
          );
        }

        setBatchProgress((prev) => ({
          ...prev,
          current: i + 1,
          total: targets.length,
        }));
        await new Promise((r) => window.setTimeout(r, 16));
      }

      setIsBatchProcessing(false);
      setFeedbackNotice({
        tone: failCount > 0 ? 'warning' : 'success',
        text:
          failCount > 0
            ? `${successCount} convertida(s) com sucesso e ${failCount} com erro.`
            : `${successCount} imagem(ns) convertida(s) e refinada(s) em ${snapshotSettings.outputFormat.toUpperCase()}.`,
      });
    },
    [isBatchProcessing, settings]
  );

  const handleRemoveItem = (itemId: string) => {
    setItems((prev) => {
      const target = prev.find((i) => i.id === itemId);
      if (target) {
        URL.revokeObjectURL(target.originalPreviewUrl);
        if (target.result?.objectUrl) {
          URL.revokeObjectURL(target.result.objectUrl);
        }
      }
      return prev.filter((i) => i.id !== itemId);
    });
    if (inspectorItemId === itemId) {
      setInspectorItemId(null);
    }
  };

  const handleClearQueue = () => {
    for (const item of items) {
      URL.revokeObjectURL(item.originalPreviewUrl);
      if (item.result?.objectUrl) {
        URL.revokeObjectURL(item.result.objectUrl);
      }
    }
    setItems([]);
    setInspectorItemId(null);
    setBatchProgress({ current: 0, total: 0, stageLabel: '' });
  };

  const handleDownloadSingle = (item: QueueImageItem) => {
    if (!item.result) return;
    triggerBlobDownload(item.result.blob, item.result.fileName);
  };

  const handleDownloadAllZip = async () => {
    const readyItems = items.filter(
      (i): i is QueueImageItem & { result: ConvertedImageResult } =>
        i.status === 'done' && i.result !== null
    );
    if (readyItems.length === 0 || isZipping) return;

    if (readyItems.length === 1) {
      triggerBlobDownload(readyItems[0].result.blob, readyItems[0].result.fileName);
      return;
    }

    setIsZipping(true);
    try {
      const zipBlob = await createZipBlob(
        readyItems.map((it) => ({
          name: it.result.fileName,
          blob: it.result.blob,
        }))
      );
      const dateTag = new Date().toISOString().slice(0, 10);
      const formatTag = settings.outputFormat;
      triggerBlobDownload(
        zipBlob,
        `limper-imagens-${formatTag}-${dateTag}.zip`
      );
      setFeedbackNotice({
        tone: 'success',
        text: `Pacote ZIP com ${readyItems.length} imagens baixado com sucesso.`,
      });
    } catch {
      setFeedbackNotice({
        tone: 'warning',
        text: 'Não foi possível gerar o arquivo ZIP. Você pode baixar cada imagem individualmente.',
      });
    } finally {
      setIsZipping(false);
    }
  };

  const handleWidthChange = (raw: string) => {
    const parsed = Math.max(
      0,
      Math.min(4096, Number.parseInt(raw || '0', 10) || 0)
    );
    setSettings((prev) => {
      if (prev.lockAspect && parsed > 0) {
        const ratio = lockedAspectRatioRef.current || 1;
        return {
          ...prev,
          resizeMode: prev.resizeMode === 'original' ? 'contain' : prev.resizeMode,
          width: parsed,
          height: Math.max(1, Math.min(4096, Math.round(parsed / ratio))),
        };
      }
      return {
        ...prev,
        resizeMode: prev.resizeMode === 'original' ? 'contain' : prev.resizeMode,
        width: parsed,
      };
    });
  };

  const handleHeightChange = (raw: string) => {
    const parsed = Math.max(
      0,
      Math.min(4096, Number.parseInt(raw || '0', 10) || 0)
    );
    setSettings((prev) => {
      if (prev.lockAspect && parsed > 0) {
        const ratio = lockedAspectRatioRef.current || 1;
        return {
          ...prev,
          resizeMode: prev.resizeMode === 'original' ? 'contain' : prev.resizeMode,
          height: parsed,
          width: Math.max(1, Math.min(4096, Math.round(parsed * ratio))),
        };
      }
      return {
        ...prev,
        resizeMode: prev.resizeMode === 'original' ? 'contain' : prev.resizeMode,
        height: parsed,
      };
    });
  };

  const handleDimensionBlur = () => {
    setSettings((prev) => {
      const safeW = Math.max(32, Math.min(4096, prev.width || 800));
      const safeH = Math.max(32, Math.min(4096, prev.height || 800));
      if (safeW === prev.width && safeH === prev.height) return prev;
      return { ...prev, width: safeW, height: safeH };
    });
  };

  const handleFormatChange = (fmt: ImageOutputFormat) => {
    setSettings((prev) => ({
      ...prev,
      outputFormat: fmt,
      cutoutBackdrop:
        fmt === 'jpeg' && prev.removeBackground
          ? 'studio_white'
          : prev.cutoutBackdrop,
    }));
  };

  const handleToggleRemoveBackground = (checked: boolean) => {
    const needsWebpSwitch =
      checked &&
      settings.outputFormat === 'jpeg' &&
      settings.cutoutBackdrop === 'transparent';

    if (needsWebpSwitch) {
      setFeedbackNotice({
        tone: 'neutral',
        text: 'Formato ajustado para WebP para exportar com fundo transparente.',
      });
    }

    setSettings((prev) => ({
      ...prev,
      outputFormat:
        checked && prev.outputFormat === 'jpeg' && prev.cutoutBackdrop === 'transparent'
          ? 'webp'
          : prev.outputFormat,
      removeBackground: checked,
    }));
  };

  const handleCutoutBackdropChange = (backdrop: CutoutBackdropMode) => {
    const needsWebpSwitch =
      backdrop === 'transparent' && settings.outputFormat === 'jpeg';

    if (needsWebpSwitch) {
      setFeedbackNotice({
        tone: 'neutral',
        text: 'Formato ajustado para WebP para suportar fundo transparente.',
      });
    }

    setSettings((prev) => ({
      ...prev,
      outputFormat:
        backdrop === 'transparent' && prev.outputFormat === 'jpeg'
          ? 'webp'
          : prev.outputFormat,
      cutoutBackdrop: backdrop,
    }));
  };

  const stats = useMemo(() => {
    const total = items.length;
    const ready = items.filter((i) => i.status === 'done' && i.result !== null);
    const outdated = ready.filter(
      (i) => i.settingsSignature !== currentSignature
    );
    const origBytes = ready.reduce(
      (sum, i) => sum + (i.result?.originalBytes || 0),
      0
    );
    const convBytes = ready.reduce(
      (sum, i) => sum + (i.result?.convertedBytes || 0),
      0
    );
    const savingsPct =
      origBytes > 0 ? Math.round(((origBytes - convBytes) / origBytes) * 100) : 0;

    return {
      total,
      readyCount: ready.length,
      outdatedCount: outdated.length,
      origBytes,
      convBytes,
      savingsPct,
    };
  }, [items, currentSignature]);

  const inspectedItem = useMemo(
    () => items.find((i) => i.id === inspectorItemId) || null,
    [items, inspectorItemId]
  );

  const qualityLabel =
    settings.quality >= 92
      ? 'Alta fidelidade'
      : settings.quality >= 82
        ? 'Equilibrado (recomendado)'
        : 'Compressão máxima';

  const checkerBgClass =
    'bg-[conic-gradient(#e4e4e7_90deg,#ffffff_90deg_180deg,#e4e4e7_180deg_270deg,#ffffff_270deg)] bg-[length:14px_14px]';

  return (
    <div className="space-y-6">
      {/* Top Action Header */}
      <div className="bg-white rounded-2xl border border-zinc-200 px-5 py-4 sm:px-6 sm:py-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-zinc-950 tracking-tight">
              Conversor de Imagens
            </h2>
            <span className="text-[11px] font-mono font-semibold text-zinc-500">
              WebP · Recorte IA · Lote
            </span>
          </div>
          <p className="text-xs sm:text-sm text-zinc-500 max-w-2xl">
            Converta fotos individuais ou em lote para WebP nítido, defina o tamanho exato em pixels e remova qualquer fundo com recorte profissional de alta precisão.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          {items.length > 0 && (
            <button
              type="button"
              onClick={handleClearQueue}
              disabled={isBatchProcessing}
              className="h-10 px-3.5 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Limpar Fila
            </button>
          )}

          {stats.readyCount > 0 && (
            <button
              type="button"
              onClick={handleDownloadAllZip}
              disabled={isBatchProcessing || isZipping}
              className="h-10 px-4 rounded-xl border border-zinc-900 bg-white hover:bg-zinc-50 text-zinc-950 text-xs font-extrabold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              {isZipping ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : stats.readyCount > 1 ? (
                <Archive className="w-3.5 h-3.5" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              {stats.readyCount > 1
                ? `Baixar Todas (${stats.readyCount}) .ZIP`
                : 'Baixar Imagem'}
            </button>
          )}

          <button
            type="button"
            id="btn-convert-batch"
            onClick={() => void handleConvertBatch(false)}
            disabled={items.length === 0 || isBatchProcessing}
            className="h-10 px-4 sm:px-5 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-[#FFBE00] text-xs font-extrabold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {isBatchProcessing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Processando {batchProgress.current}/{batchProgress.total}...
              </>
            ) : (
              <>
                <RefreshCw className="w-3.5 h-3.5" />
                {items.length > 1
                  ? `Converter Lote (${items.length})`
                  : 'Converter Imagem'}
              </>
            )}
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedbackNotice && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-xs font-semibold flex items-center justify-between gap-3 ${
            feedbackNotice.tone === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : feedbackNotice.tone === 'warning'
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-zinc-100 border-zinc-200 text-zinc-800'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {feedbackNotice.tone === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            )}
            <span>{feedbackNotice.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackNotice(null)}
            aria-label="Fechar aviso"
            className="text-current opacity-60 hover:opacity-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main 2-Column Workbench */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Settings Controls */}
        <aside className="lg:col-span-4 bg-white rounded-2xl border border-zinc-200 divide-y divide-zinc-100 lg:sticky lg:top-20">
          {/* Panel Header */}
          <div className="px-5 py-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-zinc-700" />
              <h3 className="font-display text-sm font-extrabold text-zinc-950">
                Configurações de Saída
              </h3>
            </div>
            <button
              type="button"
              onClick={() => {
                lockedAspectRatioRef.current =
                  DEFAULT_IMAGE_CONVERTER_SETTINGS.width /
                  DEFAULT_IMAGE_CONVERTER_SETTINGS.height;
                setSettings(DEFAULT_IMAGE_CONVERTER_SETTINGS);
              }}
              className="text-[11px] font-bold text-zinc-500 hover:text-zinc-950 inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Padrão
            </button>
          </div>

          {/* 1. Output Format */}
          <div className="p-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-extrabold uppercase tracking-wider text-zinc-600">
                Formato Final
              </label>
              <span className="text-[11px] font-mono text-zinc-400">
                Otimizado p/ web
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5 bg-zinc-100 p-1 rounded-xl">
              {(
                [
                  { id: 'webp', label: 'WebP', hint: 'Recomendado' },
                  { id: 'png', label: 'PNG', hint: 'Sem perda' },
                  { id: 'jpeg', label: 'JPG', hint: 'Fundo sólido' },
                ] as const
              ).map((fmt) => {
                const active = settings.outputFormat === fmt.id;
                return (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => handleFormatChange(fmt.id)}
                    className={`py-2 px-2 rounded-lg text-center transition-colors cursor-pointer ${
                      active
                        ? 'bg-zinc-950 text-white shadow-xs'
                        : 'text-zinc-600 hover:text-zinc-950'
                    }`}
                  >
                    <div
                      className={`text-xs font-extrabold ${
                        active ? 'text-[#FFBE00]' : 'text-zinc-900'
                      }`}
                    >
                      {fmt.label}
                    </div>
                    <div
                      className={`text-[10px] ${
                        active ? 'text-zinc-300' : 'text-zinc-500'
                      }`}
                    >
                      {fmt.hint}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Target Dimensions & Presets */}
          <div className="p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-extrabold uppercase tracking-wider text-zinc-600">
                Tamanho da Imagem (px)
              </label>
              <span className="text-[11px] font-mono font-bold text-zinc-500 tabular-nums">
                {settings.resizeMode === 'original'
                  ? 'Original'
                  : `${settings.width} × ${settings.height}`}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {DIMENSION_PRESETS.map((preset) => {
                const isSelected = activePresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      if (preset.resizeMode !== 'original' && preset.height > 0) {
                        lockedAspectRatioRef.current = preset.width / preset.height;
                      }
                      setSettings((prev) => ({
                        ...prev,
                        resizeMode: preset.resizeMode,
                        width:
                          preset.resizeMode === 'original'
                            ? prev.width
                            : preset.width,
                        height:
                          preset.resizeMode === 'original'
                            ? prev.height
                            : preset.height,
                      }));
                    }}
                    className={`text-left px-3 py-2 rounded-xl border transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-zinc-950 bg-zinc-950 text-white'
                        : 'border-zinc-200 bg-[#FAFAFA] hover:border-zinc-300 text-zinc-800'
                    }`}
                  >
                    <div className="text-[11px] font-extrabold leading-tight">
                      {preset.label}
                    </div>
                    <div
                      className={`text-[10px] font-mono tabular-nums mt-0.5 ${
                        isSelected ? 'text-[#FFBE00]' : 'text-zinc-500'
                      }`}
                    >
                      {preset.dimensionsLabel}
                    </div>
                  </button>
                );
              })}
            </div>

            {settings.resizeMode !== 'original' && (
              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
                  <div>
                    <label
                      htmlFor="converter-width-input"
                      className="block text-[11px] font-bold text-zinc-500 mb-1"
                    >
                      Largura (px)
                    </label>
                    <input
                      id="converter-width-input"
                      type="number"
                      min={32}
                      max={4096}
                      step={10}
                      value={settings.width || ''}
                      onChange={(e) => handleWidthChange(e.target.value)}
                      onBlur={handleDimensionBlur}
                      className="w-full h-10 px-3 rounded-xl border border-zinc-300 bg-white font-mono text-sm font-bold text-zinc-950 tabular-nums focus:outline-none focus:border-zinc-950"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setSettings((prev) => {
                        const nextLocked = !prev.lockAspect;
                        if (nextLocked && prev.width > 0 && prev.height > 0) {
                          lockedAspectRatioRef.current = prev.width / prev.height;
                        }
                        return {
                          ...prev,
                          lockAspect: nextLocked,
                        };
                      })
                    }
                    title={
                      settings.lockAspect
                        ? 'Proporção travada (clique para editar largura e altura separadamente)'
                        : 'Proporção livre (clique para travar proporção)'
                    }
                    aria-label="Alternar trava de proporção"
                    className={`h-10 w-10 rounded-xl border flex items-center justify-center cursor-pointer transition-colors ${
                      settings.lockAspect
                        ? 'border-zinc-950 bg-zinc-950 text-[#FFBE00]'
                        : 'border-zinc-200 bg-zinc-50 text-zinc-500 hover:text-zinc-900'
                    }`}
                  >
                    {settings.lockAspect ? (
                      <Link2 className="w-4 h-4" />
                    ) : (
                      <Unlink className="w-4 h-4" />
                    )}
                  </button>

                  <div>
                    <label
                      htmlFor="converter-height-input"
                      className="block text-[11px] font-bold text-zinc-500 mb-1"
                    >
                      Altura (px)
                    </label>
                    <input
                      id="converter-height-input"
                      type="number"
                      min={32}
                      max={4096}
                      step={10}
                      value={settings.height || ''}
                      onChange={(e) => handleHeightChange(e.target.value)}
                      onBlur={handleDimensionBlur}
                      className="w-full h-10 px-3 rounded-xl border border-zinc-300 bg-white font-mono text-sm font-bold text-zinc-950 tabular-nums focus:outline-none focus:border-zinc-950"
                    />
                  </div>
                </div>

                {/* Fit / Enquadramento */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold text-zinc-500">
                    Enquadramento
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'contain', label: 'Conter' },
                        { id: 'cover', label: 'Recortar' },
                        { id: 'fit_max', label: 'Proporcional' },
                      ] as { id: ImageResizeMode; label: string }[]
                    ).map((mode) => (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() =>
                          setSettings((prev) => ({
                            ...prev,
                            resizeMode: mode.id,
                          }))
                        }
                        className={`h-8 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                          settings.resizeMode === mode.id
                            ? 'border-zinc-950 bg-zinc-950 text-white'
                            : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
                        }`}
                      >
                        {mode.label}
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-zinc-400">
                    {settings.resizeMode === 'contain'
                      ? 'Centraliza o produto inteiro dentro do quadro sem cortar nada.'
                      : settings.resizeMode === 'cover'
                        ? 'Preenche todo o quadro recortando sobras (ideal para banners).'
                        : 'Reduz proporcionalmente sem adicionar margens extras.'}
                  </p>
                </div>

                {settings.resizeMode === 'contain' && (
                  <div className="space-y-3 pt-1">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-zinc-500">
                          Escala do produto
                        </span>
                        <div className="flex items-center gap-2">
                          {settings.subjectScalePercent !== 100 && (
                            <button
                              type="button"
                              onClick={() =>
                                setSettings((prev) => ({
                                  ...prev,
                                  subjectScalePercent: 100,
                                }))
                              }
                              className="text-[10px] font-bold text-zinc-500 hover:text-zinc-950 underline cursor-pointer"
                            >
                              Original
                            </button>
                          )}
                          <span className="font-mono font-bold text-zinc-900 tabular-nums">
                            {settings.subjectScalePercent}%
                          </span>
                        </div>
                      </div>
                      <input
                        id="converter-scale-slider"
                        type="range"
                        min={65}
                        max={120}
                        step={5}
                        value={settings.subjectScalePercent}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            subjectScalePercent: Number(e.target.value),
                          }))
                        }
                        className="w-full accent-zinc-950 cursor-pointer"
                      />
                      <p className="text-[11px] text-zinc-400">
                        Em 100% mantém exatamente o enquadramento original da foto, sem cortar nem dar zoom automático.
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-zinc-500">
                          Margem extra nas laterais
                        </span>
                        <span className="font-mono font-bold text-zinc-800 tabular-nums">
                          {settings.paddingPercent}%
                        </span>
                      </div>
                      <input
                        id="converter-padding-slider"
                        type="range"
                        min={0}
                        max={24}
                        step={1}
                        value={settings.paddingPercent}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            paddingPercent: Number(e.target.value),
                          }))
                        }
                        className="w-full accent-zinc-950 cursor-pointer"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 3. Studio Background Removal ("Deixar sem fundo") */}
          <div className="p-5 space-y-3.5">
            <label
              htmlFor="converter-remove-bg-checkbox"
              className={`flex items-start justify-between gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                settings.removeBackground
                  ? 'border-zinc-950 bg-amber-50/70'
                  : 'border-zinc-200 bg-[#FAFAFA] hover:border-zinc-300'
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <span
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                    settings.removeBackground
                      ? 'bg-zinc-950 text-[#FFBE00]'
                      : 'bg-white border border-zinc-200 text-zinc-600'
                  }`}
                >
                  <Eraser className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-zinc-950">
                    Deixar sem fundo
                  </div>
                  <div className="text-[11px] text-zinc-500 leading-snug mt-0.5">
                    Recorte neural de precisão para fotos de produtos em ambientes reais (cozinha, mesa, prateleira) ou estúdio.
                  </div>
                </div>
              </div>
              <input
                id="converter-remove-bg-checkbox"
                type="checkbox"
                checked={settings.removeBackground}
                onChange={(e) => handleToggleRemoveBackground(e.target.checked)}
                className="mt-1 h-4 w-4 rounded accent-zinc-950 shrink-0 cursor-pointer"
              />
            </label>

            {settings.removeBackground && (
              <div className="space-y-3.5 pt-1">
                {/* Engine Mode */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold text-zinc-500">
                    Motor de recorte
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        {
                          id: 'ai_precision',
                          label: 'Recorte IA',
                          sub: 'Qualquer cenário',
                        },
                        {
                          id: 'studio_solid',
                          label: 'Fundo Liso',
                          sub: 'Só fundo branco',
                        },
                      ] as {
                        id: BackgroundRemovalEngine;
                        label: string;
                        sub: string;
                      }[]
                    ).map((eng) => {
                      const active = settings.bgEngine === eng.id;
                      return (
                        <button
                          key={eng.id}
                          type="button"
                          onClick={() =>
                            setSettings((prev) => ({
                              ...prev,
                              bgEngine: eng.id,
                            }))
                          }
                          className={`px-2.5 py-2 rounded-xl text-left border cursor-pointer transition-colors ${
                            active
                              ? 'border-zinc-950 bg-zinc-950 text-white'
                              : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                          }`}
                        >
                          <div
                            className={`text-[11px] font-extrabold flex items-center gap-1 ${
                              active ? 'text-[#FFBE00]' : 'text-zinc-900'
                            }`}
                          >
                            {eng.id === 'ai_precision' && (
                              <Sparkles className="w-3 h-3 shrink-0" />
                            )}
                            {eng.label}
                          </div>
                          <div
                            className={`text-[10px] mt-0.5 ${
                              active ? 'text-zinc-300' : 'text-zinc-500'
                            }`}
                          >
                            {eng.sub}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* AI Precision vs Fast profile */}
                {settings.bgEngine === 'ai_precision' ? (
                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-bold text-zinc-500">
                      Nível de precisão do recorte IA
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          { id: 'isnet_quint8', label: 'Padrão Rápido' },
                          { id: 'isnet_fp16', label: 'Máxima Precisão' },
                        ] as { id: AiModelQuality; label: string }[]
                      ).map((q) => (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() =>
                            setSettings((prev) => ({
                              ...prev,
                              aiModelQuality: q.id,
                            }))
                          }
                          className={`h-8 px-2 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                            settings.aiModelQuality === q.id
                              ? 'border-zinc-950 bg-zinc-950 text-white'
                              : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
                          }`}
                        >
                          {q.label}
                        </button>
                      ))}
                    </div>
                    <p className="text-[11px] text-zinc-400 leading-snug">
                      Processamento 100% local no navegador. Na 1ª foto baixa o modelo IA (fica em cache para as próximas).
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="space-y-1.5">
                      <label className="block text-[11px] font-bold text-zinc-500">
                        Cor do fundo liso
                      </label>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(
                          [
                            { id: 'auto', label: 'Automático (bordas)' },
                            { id: 'white', label: 'Fundo branco' },
                          ] as { id: BackgroundDetectionMode; label: string }[]
                        ).map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() =>
                              setSettings((prev) => ({
                                ...prev,
                                bgDetectionMode: m.id,
                              }))
                            }
                            className={`h-8 px-2 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                              settings.bgDetectionMode === m.id
                                ? 'border-zinc-950 bg-zinc-950 text-white'
                                : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-zinc-500">
                          Sensibilidade do recorte
                        </span>
                        <span className="font-mono font-bold text-zinc-900 tabular-nums">
                          {settings.bgTolerance}%
                        </span>
                      </div>
                      <input
                        id="converter-bg-tolerance"
                        type="range"
                        min={8}
                        max={70}
                        step={2}
                        value={settings.bgTolerance}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            bgTolerance: Number(e.target.value),
                          }))
                        }
                        className="w-full accent-zinc-950 cursor-pointer"
                      />
                    </div>
                  </>
                )}

                {/* Result backdrop: Transparent vs Pure Studio White */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold text-zinc-500">
                    Fundo final do recorte
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: 'transparent', label: 'Transparente' },
                        { id: 'studio_white', label: 'Branco Estúdio' },
                      ] as { id: CutoutBackdropMode; label: string }[]
                    ).map((bg) => (
                      <button
                        key={bg.id}
                        type="button"
                        onClick={() => handleCutoutBackdropChange(bg.id)}
                        className={`h-8 px-2 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                          settings.cutoutBackdrop === bg.id
                            ? 'border-zinc-950 bg-zinc-950 text-white'
                            : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
                        }`}
                      >
                        {bg.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Refinement checkboxes */}
                <div className="flex flex-col gap-2 pt-0.5">
                  <label className="flex items-center gap-2 text-xs text-zinc-700 font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.bgFeather}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          bgFeather: e.target.checked,
                        }))
                      }
                      className="h-3.5 w-3.5 rounded accent-zinc-950 cursor-pointer"
                    />
                    Acabamento premium nas bordas (anti-serrilhado)
                  </label>
                  <label className="flex items-center gap-2 text-xs text-zinc-700 font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.autoCenterCutout}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          autoCenterCutout: e.target.checked,
                        }))
                      }
                      className="h-3.5 w-3.5 rounded accent-zinc-950 cursor-pointer"
                    />
                    Centralizar produto no quadro (sem dar zoom)
                  </label>
                </div>
              </div>
            )}
          </div>

          {/* 4. Quality & Sharpness */}
          <div className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <label
                htmlFor="converter-quality-slider"
                className="text-xs font-extrabold uppercase tracking-wider text-zinc-600"
              >
                Qualidade & Nitidez
              </label>
              <span className="font-mono text-xs font-extrabold text-zinc-950 tabular-nums">
                {settings.outputFormat === 'png'
                  ? '100% (PNG)'
                  : `${settings.quality}%`}
              </span>
            </div>

            {settings.outputFormat === 'png' ? (
              <p className="text-[11px] text-zinc-500">
                PNG utiliza compressão sem perda. Para arquivos muito mais leves com a mesma nitidez na vitrine, prefira WebP.
              </p>
            ) : (
              <>
                <input
                  id="converter-quality-slider"
                  type="range"
                  min={55}
                  max={100}
                  step={1}
                  value={settings.quality}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      quality: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-zinc-950 cursor-pointer"
                />
                <div className="flex items-center justify-between text-[11px] text-zinc-500">
                  <span>Mais leve</span>
                  <span className="font-semibold text-zinc-700">
                    {qualityLabel}
                  </span>
                  <span>Máxima</span>
                </div>
              </>
            )}

            <label className="flex items-center gap-2 text-xs text-zinc-700 font-medium pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.sharpen}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    sharpen: e.target.checked,
                  }))
                }
                className="h-3.5 w-3.5 rounded accent-zinc-950 cursor-pointer"
              />
              Nitidez inteligente (preserva textos de rótulos)
            </label>
          </div>
        </aside>

        {/* RIGHT COLUMN: Upload Dropzone & Queue */}
        <section className="lg:col-span-8 space-y-4">
          {/* Upload Dropzone */}
          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`rounded-2xl border-2 border-dashed transition-colors cursor-pointer select-none ${
              isDragging
                ? 'border-zinc-950 bg-amber-50'
                : 'border-zinc-300 bg-white hover:border-zinc-950 hover:bg-zinc-50/70'
            } ${items.length > 0 ? 'px-5 py-4' : 'px-6 py-12'}`}
          >
            <input
              ref={fileInputRef}
              id="converter-file-input"
              type="file"
              accept="image/*,.jpg,.jpeg,.png,.webp,.gif,.bmp,.avif,.svg"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  void handleAddFiles(e.target.files);
                  e.target.value = '';
                }
              }}
            />

            {items.length === 0 ? (
              <div className="text-center max-w-md mx-auto space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-zinc-950 text-[#FFBE00] flex items-center justify-center mx-auto">
                  <ImagePlus className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <div className="font-display text-base font-extrabold text-zinc-950">
                    Arraste suas imagens aqui ou clique para selecionar
                  </div>
                  <p className="text-xs text-zinc-500">
                    Envie 1 foto ou um lote inteiro para converter para{' '}
                    <span className="font-bold text-zinc-800">
                      {settings.outputFormat.toUpperCase()}
                    </span>{' '}
                    no tamanho{' '}
                    <span className="font-mono font-bold text-zinc-800 tabular-nums">
                      {settings.resizeMode === 'original'
                        ? 'original'
                        : `${settings.width}×${settings.height}px`}
                    </span>
                    .
                  </p>
                </div>
                <div className="pt-1 flex items-center justify-center gap-1.5 flex-wrap">
                  {['JPG', 'PNG', 'WEBP', 'GIF', 'BMP', 'AVIF', 'SVG'].map(
                    (ext) => (
                      <span
                        key={ext}
                        className="px-2 py-0.5 rounded bg-zinc-100 border border-zinc-200 font-mono text-[10px] font-bold text-zinc-600"
                      >
                        {ext}
                      </span>
                    )
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-xl bg-zinc-100 border border-zinc-200 text-zinc-800 flex items-center justify-center shrink-0">
                    <ImagePlus className="w-5 h-5" />
                  </span>
                  <div>
                    <div className="text-xs sm:text-sm font-extrabold text-zinc-950">
                      Adicionar mais imagens à fila
                    </div>
                    <div className="text-[11px] text-zinc-500">
                      Solte arquivos aqui ou clique para enviar em lote (JPG, PNG, WebP, GIF, AVIF, SVG)
                    </div>
                  </div>
                </div>
                <span className="h-8 px-3 rounded-lg bg-zinc-950 text-[#FFBE00] text-[11px] font-extrabold inline-flex items-center justify-center whitespace-nowrap shrink-0">
                  Selecionar Arquivos
                </span>
              </div>
            )}
          </div>

          {/* Batch KPIs & Live Progress */}
          {items.length > 0 && (
            <div className="bg-white rounded-2xl border border-zinc-200 overflow-hidden">
              <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-zinc-100">
                <div className="px-4 py-3.5">
                  <div className="text-[11px] font-bold text-zinc-500">
                    Fila de Imagens
                  </div>
                  <div className="font-mono text-base font-extrabold text-zinc-950 tabular-nums mt-0.5">
                    {stats.readyCount}/{stats.total}{' '}
                    <span className="font-sans text-[11px] font-semibold text-zinc-400">
                      prontas
                    </span>
                  </div>
                </div>

                <div className="px-4 py-3.5">
                  <div className="text-[11px] font-bold text-zinc-500">
                    Peso Original
                  </div>
                  <div className="font-mono text-base font-extrabold text-zinc-900 tabular-nums mt-0.5">
                    {stats.readyCount > 0
                      ? formatFileSize(stats.origBytes)
                      : formatFileSize(
                          items.reduce((sum, i) => sum + i.file.size, 0)
                        )}
                  </div>
                </div>

                <div className="px-4 py-3.5">
                  <div className="text-[11px] font-bold text-zinc-500">
                    Peso Otimizado
                  </div>
                  <div className="font-mono text-base font-extrabold text-zinc-950 tabular-nums mt-0.5">
                    {stats.readyCount > 0 ? formatFileSize(stats.convBytes) : '—'}
                  </div>
                </div>

                <div className="px-4 py-3.5">
                  <div className="text-[11px] font-bold text-zinc-500">
                    Economia Total
                  </div>
                  <div
                    className={`font-mono text-base font-extrabold tabular-nums mt-0.5 ${
                      stats.readyCount > 0 && stats.savingsPct > 0
                        ? 'text-emerald-600'
                        : 'text-zinc-900'
                    }`}
                  >
                    {stats.readyCount > 0
                      ? stats.savingsPct >= 0
                        ? `-${stats.savingsPct}%`
                        : `+${Math.abs(stats.savingsPct)}%`
                      : '—'}
                  </div>
                </div>
              </div>

              {isBatchProcessing && batchProgress.total > 0 && (
                <div className="px-4 py-3 bg-zinc-50 border-t border-zinc-100 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-zinc-700">
                    <span className="truncate">
                      {batchProgress.stageLabel ||
                        'Processando imagens localmente...'}
                    </span>
                    <span className="font-mono tabular-nums shrink-0">
                      {batchProgress.current}/{batchProgress.total}
                    </span>
                  </div>
                  <progress
                    value={batchProgress.current}
                    max={batchProgress.total}
                    className="w-full h-1.5 rounded-full overflow-hidden appearance-none [&::-webkit-progress-bar]:bg-zinc-200 [&::-webkit-progress-value]:bg-zinc-950 [&::-moz-progress-bar]:bg-zinc-950"
                  />
                </div>
              )}

              {!isBatchProcessing && stats.outdatedCount > 0 && (
                <div className="px-4 py-2.5 bg-amber-50 border-t border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-amber-950">
                    Ajustes alterados em {stats.outdatedCount} imagem(ns).
                    Reconverta para aplicar a nova configuração.
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleConvertBatch(true)}
                    className="h-8 px-3 rounded-lg bg-zinc-950 text-[#FFBE00] text-[11px] font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Reconverter Agora
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Queue Items List */}
          {items.length > 0 && (
            <div className="bg-white rounded-2xl border border-zinc-200 overflow-hidden divide-y divide-zinc-100">
              {items.map((item) => {
                const isDone = item.status === 'done' && item.result !== null;
                const isOutdated =
                  isDone && item.settingsSignature !== currentSignature;
                const previewSrc = isDone
                  ? item.result!.objectUrl
                  : item.originalPreviewUrl;

                return (
                  <div
                    key={item.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center gap-4 hover:bg-zinc-50/70 transition-colors"
                  >
                    {/* Thumbnail with checkerboard transparency backdrop */}
                    <button
                      type="button"
                      onClick={() => {
                        setInspectorView(isDone ? 'split' : 'original');
                        setInspectorItemId(item.id);
                      }}
                      title="Clique para inspecionar e comparar Antes / Depois"
                      className={`relative w-20 h-20 rounded-xl border border-zinc-200 overflow-hidden shrink-0 flex items-center justify-center cursor-pointer group ${checkerBgClass}`}
                    >
                      <img
                        src={previewSrc}
                        alt={item.file.name}
                        className="w-full h-full object-contain p-1"
                      />
                      <span className="absolute inset-0 bg-zinc-950/0 group-hover:bg-zinc-950/45 transition-colors flex items-center justify-center">
                        <Eye className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                      </span>
                    </button>

                    {/* File metadata */}
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs sm:text-sm font-extrabold text-zinc-950 truncate max-w-full">
                          {isDone ? item.result!.fileName : item.file.name}
                        </span>

                        {item.status === 'converting' && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-zinc-700">
                            <Loader2 className="w-3 h-3 animate-spin" />
                            {item.progressLabel || 'Convertendo...'}
                          </span>
                        )}

                        {isDone && !isOutdated && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                            <Check className="w-3.5 h-3.5" />
                            Pronta
                          </span>
                        )}

                        {isOutdated && (
                          <span className="text-[11px] font-bold text-amber-700">
                            Ajustes alterados
                          </span>
                        )}

                        {item.status === 'pending' && (
                          <span className="text-[11px] font-semibold text-zinc-400">
                            Aguardando conversão
                          </span>
                        )}

                        {item.status === 'error' && (
                          <span className="text-[11px] font-bold text-[#E3262E]">
                            Falha na conversão
                          </span>
                        )}
                      </div>

                      {/* Dimensions & Size comparison */}
                      <div className="flex items-center gap-x-3 gap-y-1 flex-wrap text-[11px] text-zinc-500 font-mono tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <FileImage className="w-3.5 h-3.5 text-zinc-400" />
                          {item.originalWidth && item.originalHeight
                            ? `${item.originalWidth}×${item.originalHeight}`
                            : 'Original'}{' '}
                          · {formatFileSize(item.file.size)}
                        </span>

                        {isDone && item.result && (
                          <>
                            <ArrowRight className="w-3 h-3 text-zinc-400 shrink-0" />
                            <span className="font-bold text-zinc-900">
                              {item.result.width}×{item.result.height} ·{' '}
                              {formatFileSize(item.result.convertedBytes)}
                            </span>
                            {item.result.savingsPercent > 0 && (
                              <span className="font-extrabold text-emerald-700">
                                -{item.result.savingsPercent}%
                              </span>
                            )}
                            {item.result.removedBackground && (
                              <span className="font-sans font-bold text-zinc-700 bg-zinc-100 border border-zinc-200 px-1.5 py-0.5 rounded">
                                {item.result.usedAiEngine
                                  ? 'Recorte IA'
                                  : 'Sem fundo'}
                              </span>
                            )}
                          </>
                        )}
                      </div>

                      {item.result?.fallbackNotice && (
                        <p className="text-[11px] text-amber-700 font-medium">
                          {item.result.fallbackNotice}
                        </p>
                      )}

                      {item.errorMessage && (
                        <p className="text-xs text-[#E3262E] font-medium">
                          {item.errorMessage}
                        </p>
                      )}
                    </div>

                    {/* Row Actions */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isDone && (
                        <button
                          type="button"
                          onClick={() => {
                            setInspectorView('split');
                            setInspectorItemId(item.id);
                          }}
                          title="Comparar Antes e Depois"
                          className="h-9 px-2.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-100 text-zinc-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span className="hidden xl:inline">Comparar</span>
                        </button>
                      )}

                      {(!isDone || isOutdated) && (
                        <button
                          type="button"
                          onClick={() => void handleConvertSingle(item.id)}
                          disabled={
                            item.status === 'converting' || isBatchProcessing
                          }
                          className="h-9 px-3 rounded-lg border border-zinc-300 bg-white hover:border-zinc-950 text-zinc-900 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          {isOutdated ? 'Atualizar' : 'Converter'}
                        </button>
                      )}

                      {isDone && (
                        <button
                          type="button"
                          onClick={() => handleDownloadSingle(item)}
                          className="h-9 px-3.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-[#FFBE00] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Baixar
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleRemoveItem(item.id)}
                        disabled={item.status === 'converting'}
                        aria-label={`Remover ${item.file.name}`}
                        className="h-9 w-9 rounded-lg border border-zinc-200 bg-white hover:bg-red-50 hover:border-red-200 hover:text-[#E3262E] text-zinc-400 flex items-center justify-center cursor-pointer disabled:opacity-40"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Compact Tip Strip when empty */}
          {items.length === 0 && (
            <div className="bg-white rounded-2xl border border-zinc-200 p-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1">
                <div className="text-xs font-extrabold text-zinc-950">
                  1. Recorte IA de Precisão
                </div>
                <p className="text-[11px] text-zinc-500 leading-relaxed">
                  Separa frascos, rótulos e embalagens mesmo em fotos com cozinha, plantas ou cenários complexos no fundo.
                </p>
              </div>
              <div className="space-y-1">
                <div className="text-xs font-extrabold text-zinc-950">
                  2. Tamanho Sob Medida
                </div>
                <p className="text-[11px] text-zinc-500 leading-relaxed">
                  Escolha 800×800, 1000×1000 ou digite qualquer medida com enquadramento automático e nitidez preservada.
                </p>
              </div>
              <div className="space-y-1">
                <div className="text-xs font-extrabold text-zinc-950">
                  3. WebP Leve ou Pacote ZIP
                </div>
                <p className="text-[11px] text-zinc-500 leading-relaxed">
                  Exporte com fundo transparente ou branco estúdio, inspecione o antes e depois e baixe tudo em um clique.
                </p>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* BEFORE / AFTER INSPECTOR MODAL */}
      {inspectedItem && (
        <div
          className="fixed inset-0 z-50 bg-zinc-950/70 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Inspecionar imagem convertida"
          onClick={() => setInspectorItemId(null)}
        >
          <div
            className="w-full max-w-4xl bg-white rounded-2xl border border-zinc-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-5 py-3.5 border-b border-zinc-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-zinc-950 truncate">
                  {inspectedItem.result
                    ? inspectedItem.result.fileName
                    : inspectedItem.file.name}
                </div>
                <div className="text-[11px] font-mono text-zinc-500 tabular-nums">
                  {inspectedItem.result
                    ? `${inspectedItem.result.originalWidth}×${inspectedItem.result.originalHeight} (${formatFileSize(inspectedItem.result.originalBytes)}) → ${inspectedItem.result.width}×${inspectedItem.result.height} (${formatFileSize(inspectedItem.result.convertedBytes)})`
                    : `${formatFileSize(inspectedItem.file.size)} · Ainda não convertida`}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectorItemId(null)}
                aria-label="Fechar pré-visualização"
                className="w-8 h-8 rounded-lg hover:bg-zinc-100 text-zinc-500 hover:text-zinc-950 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Preview Toolbar */}
            <div className="px-5 py-2.5 bg-[#FAFAFA] border-b border-zinc-200 flex flex-wrap items-center justify-between gap-3">
              {inspectedItem.result ? (
                <div className="inline-flex rounded-lg border border-zinc-200 bg-white p-0.5">
                  {(
                    [
                      { id: 'split', label: 'Lado a Lado' },
                      { id: 'converted', label: 'Convertida' },
                      { id: 'original', label: 'Original' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setInspectorView(tab.id)}
                      className={`px-3 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                        inspectorView === tab.id
                          ? 'bg-zinc-950 text-white'
                          : 'text-zinc-600 hover:text-zinc-950'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              ) : (
                <span className="text-xs font-bold text-zinc-500">
                  Visualizando imagem original
                </span>
              )}

              <div className="flex items-center gap-1.5 text-[11px] flex-wrap">
                <button
                  type="button"
                  onClick={() => setInspectorZoom((prev) => !prev)}
                  className={`px-2.5 py-1 rounded-md font-bold border inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                    inspectorZoom
                      ? 'border-zinc-950 bg-zinc-950 text-[#FFBE00]'
                      : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
                  }`}
                >
                  {inspectorZoom ? (
                    <ZoomOut className="w-3.5 h-3.5" />
                  ) : (
                    <ZoomIn className="w-3.5 h-3.5" />
                  )}
                  {inspectorZoom ? 'Zoom 1×' : 'Zoom 2× Bordas'}
                </button>
                <span className="text-zinc-500 font-semibold ml-1 mr-0.5">
                  Fundo:
                </span>
                {(
                  [
                    { id: 'checker', label: 'Transparente' },
                    { id: 'white', label: 'Branco' },
                    { id: 'dark', label: 'Escuro' },
                  ] as { id: InspectorBackdrop; label: string }[]
                ).map((bg) => (
                  <button
                    key={bg.id}
                    type="button"
                    onClick={() => setInspectorBackdrop(bg.id)}
                    className={`px-2.5 py-1 rounded-md font-bold border whitespace-nowrap shrink-0 cursor-pointer ${
                      inspectorBackdrop === bg.id
                        ? 'border-zinc-950 bg-zinc-950 text-[#FFBE00]'
                        : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
                    }`}
                  >
                    {bg.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Image Stage */}
            <div className="p-5 overflow-y-auto flex-1">
              {inspectedItem.result && inspectorView === 'split' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-bold text-zinc-500">
                      <span>ORIGINAL</span>
                      <span className="font-mono tabular-nums">
                        {formatFileSize(inspectedItem.result.originalBytes)}
                      </span>
                    </div>
                    <div
                      className={`aspect-square rounded-xl border border-zinc-200 flex items-center justify-center p-4 overflow-hidden ${
                        inspectorBackdrop === 'checker'
                          ? checkerBgClass
                          : inspectorBackdrop === 'dark'
                            ? 'bg-zinc-900'
                            : 'bg-white'
                      }`}
                    >
                      <img
                        src={inspectedItem.originalPreviewUrl}
                        alt="Imagem original"
                        className={`max-w-full max-h-full object-contain transition-transform duration-200 ${
                          inspectorZoom ? 'scale-[2]' : 'scale-100'
                        }`}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-bold text-zinc-900">
                      <span>
                        CONVERTIDA ({settings.outputFormat.toUpperCase()})
                      </span>
                      <span className="font-mono text-emerald-700 tabular-nums">
                        {formatFileSize(inspectedItem.result.convertedBytes)}{' '}
                        {inspectedItem.result.savingsPercent > 0
                          ? `(-${inspectedItem.result.savingsPercent}%)`
                          : ''}
                      </span>
                    </div>
                    <div
                      className={`aspect-square rounded-xl border border-zinc-200 flex items-center justify-center p-4 overflow-hidden ${
                        inspectorBackdrop === 'checker'
                          ? checkerBgClass
                          : inspectorBackdrop === 'dark'
                            ? 'bg-zinc-900'
                            : 'bg-white'
                      }`}
                    >
                      <img
                        src={inspectedItem.result.objectUrl}
                        alt="Imagem convertida"
                        className={`max-w-full max-h-full object-contain transition-transform duration-200 ${
                          inspectorZoom ? 'scale-[2]' : 'scale-100'
                        }`}
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  className={`min-h-[340px] max-h-[58vh] rounded-xl border border-zinc-200 flex items-center justify-center p-6 overflow-hidden ${
                    inspectorBackdrop === 'checker'
                      ? checkerBgClass
                      : inspectorBackdrop === 'dark'
                        ? 'bg-zinc-900'
                        : 'bg-white'
                  }`}
                >
                  <img
                    src={
                      inspectedItem.result && inspectorView === 'converted'
                        ? inspectedItem.result.objectUrl
                        : inspectedItem.originalPreviewUrl
                    }
                    alt={inspectedItem.file.name}
                    className={`max-w-full max-h-[52vh] object-contain transition-transform duration-200 ${
                      inspectorZoom ? 'scale-[2]' : 'scale-100'
                    }`}
                  />
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-3.5 bg-[#FAFAFA] border-t border-zinc-200 flex items-center justify-between gap-3">
              <div className="text-[11px] text-zinc-500">
                {inspectedItem.result?.removedBackground
                  ? 'Alterne o fundo de teste acima (Branco / Escuro / Transparente) para conferir a precisão do recorte.'
                  : 'Pronta para cadastrar nos produtos ou banners da loja.'}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setInspectorItemId(null)}
                  className="h-9 px-3.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-100 text-zinc-700 text-xs font-bold cursor-pointer"
                >
                  Fechar
                </button>
                {inspectedItem.result && (
                  <button
                    type="button"
                    onClick={() => handleDownloadSingle(inspectedItem)}
                    className="h-9 px-4 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-[#FFBE00] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Baixar{' '}
                    {inspectedItem.result.fileName.split('.').pop()?.toUpperCase()}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
