import {
  Camera,
  CheckCircle2,
  Crop,
  FileCheck2,
  Sparkles,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  consumeNextDraftDocument,
  type DocumentSlotKey,
} from '../assets/draftPipelineImages';
import { ImageCropModal } from '../components/ImageCropModal';
import {
  EMPTY_DOCUMENTS,
  normalizeDocuments,
  usePipeline,
  type PipelineDocuments,
} from '../context/PipelineContext';
import { deleteDraftItemOnDrive } from '../services/gasApi';
import { compressImageFileSafe } from '../utils/safeImage';

const DOCS_DRAFT_KEY = 'si26_docs_draft_v1';

function readDocsDraft(): { itemId: string; docs: PipelineDocuments } | null {
  try {
    const raw = localStorage.getItem(DOCS_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { itemId?: string; docs?: unknown };
    if (!parsed.itemId || !parsed.docs) return null;
    return { itemId: parsed.itemId, docs: normalizeDocuments(parsed.docs) };
  } catch {
    return null;
  }
}

function writeDocsDraft(itemId: string, docs: PipelineDocuments): void {
  try {
    if (!itemId) {
      localStorage.removeItem(DOCS_DRAFT_KEY);
      return;
    }
    localStorage.setItem(DOCS_DRAFT_KEY, JSON.stringify({ itemId, docs }));
  } catch {
    // ignore quota errors
  }
}

interface DocSlotConfig {
  key: DocumentSlotKey;
  label: string;
  defaultAspect: string;
}

const DOC_SLOTS: DocSlotConfig[] = [
  { key: 'aadhar', label: 'Aadhar', defaultAspect: 'ID Card' },
  { key: 'marksheet', label: 'Marksheet', defaultAspect: '3:4' },
  { key: 'pan', label: 'PAN', defaultAspect: 'ID Card' },
  { key: 'schoolCert', label: 'School Certificate', defaultAspect: '3:4' },
];

export function DocumentsPage() {
  const { items, passFromDocuments, returnToCamera } = usePipeline();

  const queue = useMemo(
    () =>
      [...items]
        .filter((item) => item.stage === 'pending_docs' || item.stage === 'returned_docs')
        .sort((a, b) => {
          if (a.stage === 'returned_docs' && b.stage !== 'returned_docs') return -1;
          if (b.stage === 'returned_docs' && a.stage !== 'returned_docs') return 1;
          return a.createdAt.localeCompare(b.createdAt);
        }),
    [items],
  );

  const [selectedId, setSelectedId] = useState<string>(() => readDocsDraft()?.itemId ?? '');
  const [docs, setDocs] = useState<PipelineDocuments>(
    () => readDocsDraft()?.docs ?? { aadhar: [], marksheet: [], pan: [], schoolCert: [] },
  );
  const [returnReason, setReturnReason] = useState('');
  const [cropTarget, setCropTarget] = useState<{ slot: DocSlotConfig; index: number } | null>(
    null,
  );
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null,
  );

  const cameraRefs = useRef<Record<DocumentSlotKey, HTMLInputElement | null>>({
    aadhar: null,
    marksheet: null,
    pan: null,
    schoolCert: null,
  });

  const inputRefs = useRef<Record<DocumentSlotKey, HTMLInputElement | null>>({
    aadhar: null,
    marksheet: null,
    pan: null,
    schoolCert: null,
  });

  const activeItem = useMemo(() => {
    if (!queue.length) return null;
    return queue.find((item) => item.id === selectedId) ?? queue[0];
  }, [queue, selectedId]);

  useEffect(() => {
    if (!activeItem) {
      setSelectedId('');
      setDocs({ aadhar: [], marksheet: [], pan: [], schoolCert: [] });
      setReturnReason('');
      writeDocsDraft('', EMPTY_DOCUMENTS);
      return;
    }
    if (activeItem.id !== selectedId) {
      setSelectedId(activeItem.id);
    }
    const draft = readDocsDraft();
    if (draft && draft.itemId === activeItem.id) {
      setDocs(normalizeDocuments(draft.docs));
    } else {
      setDocs(normalizeDocuments(activeItem.documents));
    }
    setReturnReason('');
  }, [activeItem?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (activeItem?.id) {
      writeDocsDraft(activeItem.id, docs);
    }
  }, [activeItem?.id, docs]);

  const completedCount = DOC_SLOTS.filter((slot) => (docs[slot.key]?.length ?? 0) > 0).length;

  const appendImageToSlot = (slot: DocumentSlotKey, url: string) => {
    setDocs((prev) => {
      const current = prev[slot] ?? [];
      if (current.length >= 2) return prev;
      return { ...prev, [slot]: [...current, url] };
    });
  };

  const removeImageFromSlot = (slot: DocumentSlotKey, index: number) => {
    setDocs((prev) => ({
      ...prev,
      [slot]: (prev[slot] ?? []).filter((_, idx) => idx !== index),
    }));
  };

  const handleUploadSlot = async (slot: DocumentSlotKey, e: ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      input.value = '';
      setFeedback({ kind: 'error', text: 'Select an image file.' });
      return;
    }
    try {
      const compressed = await compressImageFileSafe(file);
      appendImageToSlot(slot, compressed);
      setFeedback(null);
    } catch {
      setFeedback({ kind: 'error', text: 'Could not load image.' });
    } finally {
      input.value = '';
    }
  };

  const handleAutoFillSlot = (slot: DocumentSlotKey) => {
    const current = docs[slot] ?? [];
    if (current.length >= 2) return;
    const next = consumeNextDraftDocument(slot);
    if (next.exhausted || !next.url) {
      setFeedback({
        kind: 'error',
        text: `No ${slot} drafts left. Refill in Admin → SI-26 Drive Storage.`,
      });
      return;
    }
    appendImageToSlot(slot, next.url);
    setFeedback({ kind: 'success', text: `Loaded from draft (${next.remaining} left).` });
    void deleteDraftItemOnDrive({
      draftKey: next.draftKey,
      category: 'document',
      fileName: next.fileName,
    });
  };

  const handleAutoFillAll = () => {
    const nextDocs: PipelineDocuments = {
      aadhar: [...(docs.aadhar ?? [])],
      marksheet: [...(docs.marksheet ?? [])],
      pan: [...(docs.pan ?? [])],
      schoolCert: [...(docs.schoolCert ?? [])],
    };
    let filled = 0;
    for (const slot of DOC_SLOTS) {
      if (nextDocs[slot.key].length === 0) {
        const next = consumeNextDraftDocument(slot.key);
        if (!next.exhausted && next.url) {
          nextDocs[slot.key] = [next.url];
          filled += 1;
          void deleteDraftItemOnDrive({
            draftKey: next.draftKey,
            category: 'document',
            fileName: next.fileName,
          });
        }
      }
    }
    setDocs(nextDocs);
    if (filled === 0) {
      setFeedback({
        kind: 'error',
        text: 'Draft documents are empty. Refill them in Admin → SI-26 Drive Storage.',
      });
    } else {
      setFeedback({ kind: 'success', text: `Loaded ${filled} document(s) from draft.` });
    }
  };

  const handlePassAndNext = () => {
    if (!activeItem) return;
    // Allow passing even with 0 documents uploaded
    passFromDocuments(activeItem.id, docs);
    writeDocsDraft('', EMPTY_DOCUMENTS);
    setFeedback({
      kind: 'success',
      text: `Passed #${activeItem.serialNo}`,
    });
    const nextItem = queue.find((item) => item.id !== activeItem.id);
    setSelectedId(nextItem?.id ?? '');
  };

  const handleReturnToCamera = () => {
    if (!activeItem) return;
    returnToCamera(
      activeItem.id,
      returnReason.trim() || 'Camera image needs re-upload or clearer framing.',
    );
    writeDocsDraft('', EMPTY_DOCUMENTS);
    setFeedback({
      kind: 'success',
      text: `Returned #${activeItem.serialNo}`,
    });
    const nextItem = queue.find((item) => item.id !== activeItem.id);
    setSelectedId(nextItem?.id ?? '');
    setReturnReason('');
  };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-5 sm:px-6">
      {/* Header & Queue Strip */}
      <section className="card-3d-surface rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="plinth-3d flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white [--tile-glow:rgba(16,185,129,0.35)]">
              <FileCheck2 className="h-5 w-5" />
            </div>
            <h1 className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
              Documents ({queue.length})
            </h1>
          </div>

          {activeItem && (
            <button
              type="button"
              onClick={handleAutoFillAll}
              className="header-btn-3d inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Auto Fill All
            </button>
          )}
        </div>

        {queue.length > 0 && (
          <div className="thin-scroll mt-3.5 flex gap-2.5 overflow-x-auto pb-1">
            {queue.map((item) => {
              const isActive = activeItem?.id === item.id;
              const isReturned = item.stage === 'returned_docs';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(item.id);
                    setFeedback(null);
                  }}
                  className={`flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border px-2 py-1.5 text-left transition-all ${
                    isActive
                      ? 'border-blue-600 bg-blue-50 ring-2 ring-blue-500/25 dark:border-blue-500 dark:bg-blue-950/50'
                      : isReturned
                        ? 'border-amber-300 bg-amber-50/70 dark:border-amber-700 dark:bg-amber-950/40'
                        : 'border-slate-200 bg-slate-50 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800/70'
                  }`}
                >
                  <img
                    src={item.cameraPhotoUrl}
                    alt={`Serial ${item.serialNo}`}
                    className="h-9 w-7 rounded object-cover object-top"
                  />
                  <div>
                    <p className="font-mono text-xs font-black tracking-wider text-slate-900 dark:text-white">
                      #{item.serialNo}
                    </p>
                    <p
                      className={`text-[10px] font-semibold ${
                        isReturned
                          ? 'text-amber-700 dark:text-amber-300'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {isReturned ? 'Returned' : 'Pending'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2 text-xs font-semibold ${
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
            aria-label="Dismiss"
            className="cursor-pointer opacity-70 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {!activeItem ? (
        <section className="card-3d-surface rounded-2xl border border-dashed border-slate-300 bg-white/80 py-10 text-center dark:border-slate-700 dark:bg-slate-900/60">
          <FileCheck2 className="mx-auto mb-2 h-8 w-8 text-slate-300 dark:text-slate-600" />
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            No pending items
          </p>
        </section>
      ) : (
        <div className="space-y-4">
          {activeItem.stage === 'returned_docs' && activeItem.returnReason && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              <Undo2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <p className="font-semibold">{activeItem.returnReason}</p>
            </div>
          )}

          {/* Read-only Camera Image Preview */}
          <section className="card-3d-surface flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900/90">
            <div className="w-22 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-950">
              <div className="aspect-[3/4]">
                <img
                  src={activeItem.cameraPhotoUrl}
                  alt={`Serial ${activeItem.serialNo}`}
                  className="h-full w-full object-cover object-top"
                />
              </div>
              <div className="bg-slate-900 py-0.5 text-center font-mono text-[10px] font-black tracking-[0.16em] text-white">
                #{activeItem.serialNo}
              </div>
            </div>

            <div className="flex-1 space-y-2">
              <h2 className="font-mono text-lg font-black tracking-wider text-slate-900 dark:text-white">
                #{activeItem.serialNo}
              </h2>
              <div className="h-2 w-full max-w-[200px] overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${(completedCount / DOC_SLOTS.length) * 100}%` }}
                />
              </div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {completedCount} / {DOC_SLOTS.length}
              </p>
            </div>
          </section>

          {/* Full-width Stacked Document Sections (Front + Back support) */}
          <section className="space-y-3">
            {DOC_SLOTS.map((slot) => {
              const images = docs[slot.key] ?? [];
              const canAddMore = images.length < 2;

              return (
                <div
                  key={slot.key}
                  className="card-3d-surface w-full overflow-hidden rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900/90"
                >
                  {/* Section Header */}
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        {slot.label}
                      </h3>
                      {images.length > 0 && (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={!canAddMore}
                      onClick={() => handleAutoFillSlot(slot.key)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
                    >
                      <Sparkles className="h-3 w-3" />
                      Auto Fill
                    </button>
                  </div>

                  {/* Hidden inputs for Camera & Device Upload */}
                  <input
                    ref={(el) => {
                      cameraRefs.current[slot.key] = el;
                    }}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={(e) => handleUploadSlot(slot.key, e)}
                    className="hidden"
                  />
                  <input
                    ref={(el) => {
                      inputRefs.current[slot.key] = el;
                    }}
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleUploadSlot(slot.key, e)}
                    className="hidden"
                  />

                  <div className="space-y-2.5 p-3.5">
                    {/* Uploaded Previews (1 image, or 2 stacked one above the next) */}
                    {images.length > 0 && (
                      <div className="space-y-2.5">
                        {images.map((url, idx) => (
                          <div
                            key={`${slot.key}-${idx}`}
                            className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-950"
                          >
                            <div className="aspect-[16/10] max-h-64 w-full overflow-hidden">
                              <img
                                src={url}
                                alt={`${slot.label} ${idx + 1}`}
                                className="h-full w-full object-contain bg-slate-100 dark:bg-slate-950"
                              />
                            </div>
                            <div className="absolute top-2 right-2 flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setCropTarget({ slot, index: idx })}
                                title={`Crop ${slot.label}`}
                                aria-label={`Crop ${slot.label} ${idx + 1}`}
                                className="header-btn-3d inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-slate-900/85 text-white backdrop-blur-sm hover:bg-blue-600"
                              >
                                <Crop className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => removeImageFromSlot(slot.key, idx)}
                                title={`Remove ${slot.label}`}
                                aria-label={`Remove ${slot.label} ${idx + 1}`}
                                className="header-btn-3d inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-rose-600/90 text-white backdrop-blur-sm hover:bg-rose-500"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Single compact icon-only box for uploading first or second side */}
                    {canAddMore && (
                      <div className="flex h-16 w-full items-center justify-center gap-5 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 dark:border-slate-700 dark:bg-slate-950/50">
                        <button
                          type="button"
                          onClick={() => cameraRefs.current[slot.key]?.click()}
                          title={`Click ${slot.label}`}
                          aria-label={`Click ${slot.label}`}
                          className="header-btn-3d inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl bg-blue-100 text-blue-600 transition-transform hover:scale-105 hover:bg-blue-200 dark:bg-blue-950/80 dark:text-blue-400"
                        >
                          <Camera className="h-5 w-5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => inputRefs.current[slot.key]?.click()}
                          title={`Upload ${slot.label}`}
                          aria-label={`Upload ${slot.label}`}
                          className="header-btn-3d inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 transition-transform hover:scale-105 hover:bg-indigo-200 dark:bg-indigo-950/80 dark:text-indigo-400"
                        >
                          <Upload className="h-5 w-5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </section>

          {/* Bottom Action Bar */}
          <section className="card-3d-surface rounded-2xl border border-slate-200/80 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900/90">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <input
                type="text"
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
                placeholder="Return note"
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleReturnToCamera}
                  className="header-btn-3d inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  Return
                </button>

                <button
                  type="button"
                  onClick={handlePassAndNext}
                  className="header-btn-3d inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Pass &amp; Next
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {cropTarget && docs[cropTarget.slot.key]?.[cropTarget.index] && (
        <ImageCropModal
          src={docs[cropTarget.slot.key][cropTarget.index]}
          title={`Crop ${cropTarget.slot.label} — #${activeItem?.serialNo ?? ''}`}
          defaultAspectLabel={cropTarget.slot.defaultAspect}
          onApply={(cropped) => {
            setDocs((prev) => ({
              ...prev,
              [cropTarget.slot.key]: (prev[cropTarget.slot.key] ?? []).map((item, idx) =>
                idx === cropTarget.index ? cropped : item,
              ),
            }));
            setCropTarget(null);
          }}
          onClose={() => setCropTarget(null)}
        />
      )}
    </div>
  );
}
