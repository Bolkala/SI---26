import {
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Crop,
  Pencil,
  RotateCcw,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { consumeNextDraftPortrait } from '../assets/draftPipelineImages';
import { ImageCropModal } from '../components/ImageCropModal';
import { useBackendData } from '../context/DataContext';
import { usePipeline, type PipelineItem } from '../context/PipelineContext';
import { deleteDraftItemOnDrive, deleteFilesFromDrive } from '../services/gasApi';
import { compressImageFileSafe } from '../utils/safeImage';

const CAMERA_DRAFT_KEY = 'si26_camera_draft_v1';

function readCameraDraft(): { previewUrl: string; reuploadId: string } {
  try {
    const raw = localStorage.getItem(CAMERA_DRAFT_KEY);
    if (!raw) return { previewUrl: '', reuploadId: '' };
    const parsed = JSON.parse(raw) as { previewUrl?: string; reuploadId?: string };
    return {
      previewUrl: typeof parsed.previewUrl === 'string' ? parsed.previewUrl : '',
      reuploadId: typeof parsed.reuploadId === 'string' ? parsed.reuploadId : '',
    };
  } catch {
    return { previewUrl: '', reuploadId: '' };
  }
}

function writeCameraDraft(previewUrl: string, reuploadId: string): void {
  try {
    if (!previewUrl && !reuploadId) {
      localStorage.removeItem(CAMERA_DRAFT_KEY);
      return;
    }
    localStorage.setItem(CAMERA_DRAFT_KEY, JSON.stringify({ previewUrl, reuploadId }));
  } catch {
    // ignore quota errors
  }
}



export function CameraPage() {
  const { currentUser } = useBackendData();
  const {
    items,
    nextSerialFormatted,
    passFromCamera,
    resetSerialCounter,
    setSerialCounter,
    deletePipelineItem,
  } = usePipeline();

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string>(() => readCameraDraft().previewUrl);
  const [activeReuploadId, setActiveReuploadId] = useState<string>(
    () => readCameraDraft().reuploadId,
  );
  const [cropOpen, setCropOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [editingSerial, setEditingSerial] = useState(false);
  const [serialDraft, setSerialDraft] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null,
  );

  const activeReupload = useMemo(
    () =>
      activeReuploadId
        ? items.find((item) => item.id === activeReuploadId && item.stage === 'returned_camera') ??
          null
        : null,
    [activeReuploadId, items],
  );

  useEffect(() => {
    writeCameraDraft(previewUrl, activeReupload?.id ?? '');
  }, [activeReupload?.id, previewUrl]);

  const returnedItems = useMemo(
    () => items.filter((item) => item.stage === 'returned_camera'),
    [items],
  );

  const pendingDocsItems = useMemo(
    () =>
      [...items]
        .filter((item) => item.stage === 'pending_docs')
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [items],
  );

  const displayedSerial = activeReupload ? activeReupload.serialNo : nextSerialFormatted;

  const showToast = (kind: 'success' | 'error', text: string) => {
    setFeedback({ kind, text });
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      input.value = '';
      showToast('error', 'Select an image file.');
      return;
    }
    try {
      const compressed = await compressImageFileSafe(file);
      setPreviewUrl(compressed);
      setFeedback(null);
    } catch {
      showToast('error', 'Could not load image.');
    } finally {
      input.value = '';
    }
  };

  const handleAutoFill = () => {
    const next = consumeNextDraftPortrait();
    if (next.exhausted || !next.url) {
      showToast('error', 'Draft portraits are empty. Refill them in Admin → SI-26 Drive Storage.');
      return;
    }
    setPreviewUrl(next.url);
    showToast('success', `Loaded from draft (${next.remaining} left).`);
    void deleteDraftItemOnDrive({
      draftKey: next.draftKey,
      category: 'portrait',
      fileName: next.fileName,
    });
  };

  const handleStartReupload = (item: PipelineItem) => {
    setActiveReuploadId(item.id);
    setPreviewUrl(item.cameraPhotoUrl);
    setFeedback(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancel = () => {
    setPreviewUrl('');
    setActiveReuploadId('');
    writeCameraDraft('', '');
    setFeedback(null);
  };

  const handlePassAndNext = () => {
    if (!previewUrl) {
      showToast('error', 'Add a photo first.');
      return;
    }
    const wasReupload = Boolean(activeReupload);
    const result = passFromCamera(previewUrl, activeReupload?.id, currentUser?.fullName ?? '');
    if (!result.ok) {
      showToast('error', 'Could not pass image.');
      return;
    }
    setPreviewUrl('');
    setActiveReuploadId('');
    writeCameraDraft('', '');
    showToast(
      'success',
      wasReupload ? `Re-uploaded #${result.serialNo}` : `Passed #${result.serialNo}`,
    );
  };

  const handleConfirmReset = () => {
    resetSerialCounter();
    setConfirmReset(false);
    setActiveReuploadId('');
    showToast('success', 'Reset to 0001');
  };

  const handleOpenSerialEdit = () => {
    setConfirmReset(false);
    setSerialDraft(nextSerialFormatted);
    setEditingSerial(true);
  };

  const handleSaveSerialEdit = () => {
    const digits = serialDraft.replace(/\D/g, '').slice(0, 4);
    const num = Number(digits);
    if (!digits || !Number.isFinite(num) || num < 1) {
      showToast('error', 'Enter 0001–9999');
      return;
    }
    setSerialCounter(num);
    setEditingSerial(false);
    setActiveReuploadId('');
    showToast('success', `Set to ${String(Math.min(9999, Math.floor(num))).padStart(4, '0')}`);
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-6">
      {/* Top Serial Number Bar */}
      <section className="card-3d-surface mx-auto w-full max-w-sm rounded-2xl border border-slate-200/80 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex items-center justify-between gap-3">
          {editingSerial ? (
            <div className="flex items-center gap-2">
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                autoFocus
                value={serialDraft}
                onChange={(e) => setSerialDraft(e.target.value.replace(/\D/g, '').slice(0, 4))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveSerialEdit();
                  if (e.key === 'Escape') setEditingSerial(false);
                }}
                aria-label="Enter 4-digit serial number"
                placeholder="0001"
                className="w-24 rounded-lg border border-blue-500 bg-slate-50 px-2.5 py-1 font-mono text-lg font-black tracking-[0.16em] text-slate-900 tabular-nums focus:outline-none dark:bg-slate-950 dark:text-white"
              />
              <button
                type="button"
                onClick={handleSaveSerialEdit}
                title="Save"
                aria-label="Save serial"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-blue-600 text-white hover:bg-blue-500"
              >
                <Check className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setEditingSerial(false)}
                title="Cancel"
                aria-label="Cancel edit"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div>
              <p className="text-[10px] font-bold tracking-[0.16em] text-slate-500 uppercase dark:text-slate-400">
                Serial
              </p>
              <span className="font-mono text-2xl leading-tight font-black tracking-[0.16em] text-slate-900 tabular-nums dark:text-white">
                {nextSerialFormatted}
              </span>
            </div>
          )}

          {!editingSerial && (
            <div className="flex items-center gap-1.5">
              {!confirmReset ? (
                <>
                  <button
                    type="button"
                    onClick={handleOpenSerialEdit}
                    title="Edit serial"
                    aria-label="Edit serial"
                    className="header-btn-3d inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    title="Reset to 0001"
                    aria-label="Reset to 0001"
                    className="header-btn-3d inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                </>
              ) : (
                <div className="flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-2 py-1 dark:border-rose-900/60 dark:bg-rose-950/50">
                  <span className="font-mono text-xs font-bold text-rose-700 dark:text-rose-300">
                    0001?
                  </span>
                  <button
                    type="button"
                    onClick={handleConfirmReset}
                    title="Confirm reset"
                    aria-label="Confirm reset"
                    className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-lg bg-rose-600 text-white hover:bg-rose-500"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    title="Cancel reset"
                    aria-label="Cancel reset"
                    className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Returned from Documents — Re-upload Section */}
      {returnedItems.length > 0 && (
        <section className="card-3d-surface rounded-2xl border border-amber-300/80 bg-amber-50/70 p-4 sm:p-5 dark:border-amber-800/70 dark:bg-amber-950/30">
          <div className="mb-3 flex items-center gap-2">
            <Undo2 className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            <h2 className="text-sm font-bold text-amber-900 dark:text-amber-200">
              Re-upload ({returnedItems.length})
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {returnedItems.map((item) => {
              const isSelected = activeReupload?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleStartReupload(item)}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border p-2.5 text-left transition-all ${
                    isSelected
                      ? 'border-blue-600 bg-white ring-2 ring-blue-500/30 dark:bg-slate-900'
                      : 'border-amber-200 bg-white/90 hover:border-amber-400 dark:border-amber-800/60 dark:bg-slate-900/80'
                  }`}
                >
                  <img
                    src={item.cameraPhotoUrl}
                    alt={`Returned serial ${item.serialNo}`}
                    className="h-14 w-12 shrink-0 rounded-lg border border-slate-200 object-cover object-top dark:border-slate-700"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-sm font-black tracking-wider text-slate-900 dark:text-white">
                        #{item.serialNo}
                      </span>
                      <span className="text-[10px] font-bold text-amber-700 uppercase dark:text-amber-400">
                        Re-upload
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-600 dark:text-slate-300">
                      {item.returnReason || 'Needs updated photo.'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            feedback.kind === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300'
          }`}
        >
          <span className="flex items-center gap-2">
            {feedback.kind === 'success' && <CheckCircle2 className="h-4 w-4 shrink-0" />}
            {feedback.text}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss message"
            className="cursor-pointer opacity-70 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Main Capture / Upload Grid */}
      <section className="card-3d-surface mx-auto w-full max-w-sm rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/90">
        {/* Serial Header Above Image Preview */}
        <div className="mb-3 flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5 dark:border-slate-800">
          <span
            className={`rounded-lg px-2.5 py-1 font-mono text-sm font-black tracking-[0.16em] tabular-nums ${
              activeReupload
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-900 text-white dark:bg-blue-600'
            }`}
          >
            #{displayedSerial}
          </span>

          <button
            type="button"
            onClick={handleAutoFill}
            className="header-btn-3d inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 transition-colors hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-900/70"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Auto Fill
          </button>
        </div>

        {/* Hidden inputs: camera capture & device upload */}
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileChange}
          className="hidden"
        />
        <input
          ref={uploadInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />

        {/* Compact Preview / Action Grid */}
        {previewUrl ? (
          <div className="space-y-2.5">
            <div className="relative mx-auto aspect-[3/4] max-w-[240px] overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-950">
              <img
                src={previewUrl}
                alt={`Serial ${displayedSerial}`}
                className="h-full w-full object-cover object-top"
              />
              <button
                type="button"
                onClick={() => setCropOpen(true)}
                title="Crop"
                aria-label="Crop photo"
                className="header-btn-3d absolute top-2.5 right-2.5 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-slate-900/85 text-white backdrop-blur-sm transition-transform hover:scale-105 hover:bg-blue-600"
              >
                <Crop className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Camera className="h-3.5 w-3.5" />
                Click
              </button>
              <button
                type="button"
                onClick={() => uploadInputRef.current?.click()}
                className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Upload className="h-3.5 w-3.5" />
                Upload
              </button>
            </div>
          </div>
        ) : (
          <div className="mx-auto flex h-32 max-w-[240px] items-center justify-center gap-5 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/80 dark:border-slate-700 dark:bg-slate-950/50">
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              title="Click image"
              aria-label="Click image"
              className="header-btn-3d inline-flex h-13 w-13 cursor-pointer items-center justify-center rounded-2xl bg-blue-100 text-blue-600 transition-transform hover:scale-105 hover:bg-blue-200 dark:bg-blue-950/80 dark:text-blue-400"
            >
              <Camera className="h-6 w-6" />
            </button>

            <button
              type="button"
              onClick={() => uploadInputRef.current?.click()}
              title="Upload image"
              aria-label="Upload image"
              className="header-btn-3d inline-flex h-13 w-13 cursor-pointer items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600 transition-transform hover:scale-105 hover:bg-indigo-200 dark:bg-indigo-950/80 dark:text-indigo-400"
            >
              <Upload className="h-6 w-6" />
            </button>
          </div>
        )}

        {/* Pass & Next / Cancel Action Bar */}
        <div className="mt-3.5 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleCancel}
            className="header-btn-3d inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <X className="h-3.5 w-3.5" />
            Cancel
          </button>

          <button
            type="button"
            onClick={handlePassAndNext}
            disabled={!previewUrl}
            className="header-btn-3d inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-blue-600 py-2 text-xs font-bold text-white transition-colors hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {activeReupload ? `Pass #${activeReupload.serialNo}` : 'Pass & Next'}
          </button>
        </div>
      </section>

      {/* Pending for Documents Approval List */}
      <section className="card-3d-surface rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mb-3 flex items-center gap-2">
          <Clock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Pending ({pendingDocsItems.length})
          </h2>
        </div>

        {pendingDocsItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 py-5 text-center text-xs font-medium text-slate-400 dark:border-slate-800 dark:text-slate-500">
            Empty
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-6">
            {pendingDocsItems.map((item) => (
              <div
                key={item.id}
                className="group relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div className="aspect-[3/4] overflow-hidden">
                  <img
                    src={item.cameraPhotoUrl}
                    alt={`Serial ${item.serialNo}`}
                    className="h-full w-full object-cover object-top"
                  />
                </div>
                <div className="flex items-center justify-between gap-1 px-2 py-1.5">
                  <p className="font-mono text-xs font-black tracking-wider text-slate-900 dark:text-white">
                    #{item.serialNo}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      const urlsToDelete = [
                        { fileUrl: item.cameraPhotoUrl, folder: 'images' as const },
                        ...(item.driveImageUrls ?? []).map((fileUrl) => ({
                          fileUrl,
                          folder: 'images' as const,
                        })),
                        ...(item.driveImageFileNames ?? []).map((fileName) => ({
                          fileName,
                          folder: 'images' as const,
                        })),
                        {
                          fileUrl: item.videoUrl,
                          fileName: item.videoFileName,
                          folder: 'videos' as const,
                        },
                      ];
                      deletePipelineItem(item.id);
                      void deleteFilesFromDrive(urlsToDelete);
                    }}
                    title={`Remove #${item.serialNo}`}
                    aria-label={`Remove serial ${item.serialNo}`}
                    className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {cropOpen && previewUrl && (
        <ImageCropModal
          src={previewUrl}
          title={`Crop Photo — Serial #${displayedSerial}`}
          defaultAspectLabel="3:4"
          onApply={(cropped) => {
            setPreviewUrl(cropped);
            setCropOpen(false);
          }}
          onClose={() => setCropOpen(false)}
        />
      )}
    </div>
  );
}
