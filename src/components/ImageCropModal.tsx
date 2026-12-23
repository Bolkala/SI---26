import { Check, Crop, RotateCw, X, ZoomIn } from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';

interface CropPreset {
  label: string;
  aspect: number | null; // width / height
}

const CROP_PRESETS: CropPreset[] = [
  { label: 'Free', aspect: null },
  { label: '1:1', aspect: 1 },
  { label: '3:4', aspect: 3 / 4 },
  { label: '4:3', aspect: 4 / 3 },
  { label: 'ID Card', aspect: 1.586 },
  { label: '16:9', aspect: 16 / 9 },
];

export function ImageCropModal({
  src,
  title = 'Crop & Edit Image',
  defaultAspectLabel = '3:4',
  onApply,
  onClose,
}: {
  src: string;
  title?: string;
  defaultAspectLabel?: string;
  onApply: (croppedDataUrl: string) => void;
  onClose: () => void;
}) {
  const [preset, setPreset] = useState<CropPreset>(
    () => CROP_PRESETS.find((p) => p.label === defaultAspectLabel) ?? CROP_PRESETS[2],
  );
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [imgSize, setImgSize] = useState<{ w: number; h: number } | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const img = new Image();
    if (/^https?:\/\//i.test(src)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      imgRef.current = img;
      setImgSize({ w: img.naturalWidth, h: img.naturalHeight });
    };
    img.src = src;
  }, [src]);

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onEsc);
    return () => document.removeEventListener('keydown', onEsc);
  }, [onClose]);

  const effectiveAspect = preset.aspect ?? (imgSize ? imgSize.w / imgSize.h : 4 / 3);
  const frameWidth = effectiveAspect >= 1 ? Math.min(380, 320 * effectiveAspect) : 260;
  const frameHeight = Math.round(frameWidth / effectiveAspect);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragging || !dragStartRef.current) return;
    setOffset({
      x: dragStartRef.current.ox + (e.clientX - dragStartRef.current.x),
      y: dragStartRef.current.oy + (e.clientY - dragStartRef.current.y),
    });
  };

  const handlePointerUp = () => {
    setDragging(false);
    dragStartRef.current = null;
  };

  const handleApply = () => {
    const img = imgRef.current;
    if (!img) {
      onApply(src);
      return;
    }

    const maxOut = 720;
    const outW =
      effectiveAspect >= 1 ? maxOut : Math.round(maxOut * effectiveAspect);
    const outH =
      effectiveAspect >= 1 ? Math.round(maxOut / effectiveAspect) : maxOut;

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      onApply(src);
      return;
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, outW, outH);

    // Compute displayed scale of rotated image matching CSS "object-cover" baseline
    const rad = (rotation * Math.PI) / 180;
    const isQuarterTurn = rotation % 180 !== 0;
    const natW = isQuarterTurn ? img.naturalHeight : img.naturalWidth;
    const natH = isQuarterTurn ? img.naturalWidth : img.naturalHeight;

    const baseScale = Math.max(frameWidth / natW, frameHeight / natH);
    const scaleRatio = outW / frameWidth;

    ctx.save();
    ctx.translate(
      outW / 2 + offset.x * scaleRatio,
      outH / 2 + offset.y * scaleRatio,
    );
    ctx.rotate(rad);
    const drawScale = baseScale * zoom * scaleRatio;
    ctx.drawImage(
      img,
      (-img.naturalWidth * drawScale) / 2,
      (-img.naturalHeight * drawScale) / 2,
      img.naturalWidth * drawScale,
      img.naturalHeight * drawScale,
    );
    ctx.restore();

    try {
      onApply(canvas.toDataURL('image/jpeg', 0.78));
    } catch {
      onApply(src);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="crop-modal-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="card-3d-surface w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Crop className="h-4.5 w-4.5 text-blue-600 dark:text-blue-400" />
            <h2
              id="crop-modal-title"
              className="text-sm font-bold text-slate-900 dark:text-white"
            >
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cropper"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Crop Canvas Area */}
        <div className="flex items-center justify-center bg-slate-950/90 p-5 select-none">
          <div
            ref={stageRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{ width: `${frameWidth}px`, height: `${Math.min(frameHeight, 360)}px` }}
            className={`relative overflow-hidden rounded-lg border-2 border-white/90 shadow-2xl ${
              dragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
          >
            <img
              src={src}
              alt="Crop target"
              draggable={false}
              style={{
                transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px)) rotate(${rotation}deg) scale(${zoom})`,
                width: '100%',
                height: '100%',
                objectFit: 'cover',
              }}
              className="pointer-events-none absolute top-1/2 left-1/2 max-w-none"
            />
            {/* Rule-of-thirds overlay */}
            <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3 opacity-35">
              <div className="border-r border-b border-white/70" />
              <div className="border-r border-b border-white/70" />
              <div className="border-b border-white/70" />
              <div className="border-r border-b border-white/70" />
              <div className="border-r border-b border-white/70" />
              <div className="border-b border-white/70" />
              <div className="border-r border-white/70" />
              <div className="border-r border-white/70" />
              <div />
            </div>
          </div>
        </div>

        {/* Controls */}
        <div className="space-y-3.5 px-5 py-4">
          {/* Aspect ratio presets */}
          <div className="flex flex-wrap items-center gap-1.5">
            {CROP_PRESETS.map((item) => {
              const active = preset.label === item.label;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => {
                    setPreset(item);
                    setOffset({ x: 0, y: 0 });
                  }}
                  className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Zoom & Rotate */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-1 items-center gap-2.5">
              <ZoomIn className="h-4 w-4 shrink-0 text-slate-400" />
              <input
                type="range"
                min={1}
                max={3}
                step={0.05}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                aria-label="Zoom"
                className="w-full accent-blue-600"
              />
              <span className="w-10 text-right text-xs font-semibold text-slate-500 tabular-nums dark:text-slate-400">
                {zoom.toFixed(1)}×
              </span>
            </div>

            <button
              type="button"
              onClick={() => setRotation((r) => (r + 90) % 360)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <RotateCw className="h-3.5 w-3.5" />
              Rotate
            </button>
          </div>

          <p className="text-[11px] text-slate-400 dark:text-slate-500">
            Drag image to reposition inside the frame.
          </p>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="header-btn-3d inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-500"
            >
              <Check className="h-3.5 w-3.5" />
              Apply Crop
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
