import { Check, CheckSquare, FileText, Images, Search, Square, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type PointerEvent, type SyntheticEvent } from 'react';
import { AdmitCard } from '../components/AdmitCard';
import { useBackendData } from '../context/DataContext';
import { usePipeline, type PipelineItem } from '../context/PipelineContext';
import { deleteFilesFromDrive, toDriveImageUrl } from '../services/gasApi';

interface MediaAsset {
  urls: string[];
  label: string;
  isDocument: boolean;
}

interface PersonMediaGroup {
  id: string;
  personName: string;
  serialNo: string;
  employeeName: string;
  assets: MediaAsset[];
  pipelineItem?: PipelineItem;
  sourceKind: 'pipeline' | 'record' | 'institution' | 'project' | 'work';
  sourceId: string;
}

const DOC_META: { key: 'aadhar' | 'marksheet' | 'pan' | 'schoolCert'; label: string }[] = [
  { key: 'aadhar', label: 'Aadhar Card' },
  { key: 'marksheet', label: 'Marksheet' },
  { key: 'pan', label: 'PAN Card' },
  { key: 'schoolCert', label: 'School Certificate' },
];

export function MediaPage() {
  const {
    fieldRecords,
    institutionEntries,
    projects,
    workList,
    deleteMediaSources,
  } = useBackendData();
  const { items: pipelineItems, deletePipelineItems } = usePipeline();

  const [query, setQuery] = useState('');
  const [activeGroup, setActiveGroup] = useState<PersonMediaGroup | null>(null);
  const [selectedAdmit, setSelectedAdmit] = useState<PipelineItem | null>(null);

  // Selection mode (triggered by long press or floating delete button)
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [deleteNotice, setDeleteNotice] = useState<string | null>(null);

  const pressTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const longPressFiredRef = useRef(false);
  const pressStartRef = useRef<{ x: number; y: number } | null>(null);

  const groups = useMemo<PersonMediaGroup[]>(() => {
    const out: PersonMediaGroup[] = [];
    const pipelineSerials = new Set<string>();

    const sortedPipeline = [...pipelineItems].sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt),
    );

    const submittedBySerial = new Map<string, string>();
    for (const r of fieldRecords) {
      if (r.serialNo && r.createdByName) {
        submittedBySerial.set(r.serialNo, r.createdByName);
      }
    }

    for (const p of sortedPipeline) {
      const assets: MediaAsset[] = [];
      if (p.cameraPhotoUrl) {
        assets.push({ urls: [p.cameraPhotoUrl], label: 'Photo', isDocument: false });
      }
      for (const meta of DOC_META) {
        const list = (p.documents[meta.key] ?? []).filter(Boolean);
        if (list.length > 0) {
          assets.push({
            urls: list,
            label: meta.label,
            isDocument: true,
          });
        }
      }
      if (assets.length === 0) continue;
      if (p.serialNo) pipelineSerials.add(p.serialNo);
      out.push({
        id: `pipe-${p.id}`,
        personName: (p.formData?.fullName ?? '').trim() || `#${p.serialNo}`,
        serialNo: p.serialNo || '',
        employeeName: (
          p.submittedBy ||
          p.capturedBy ||
          submittedBySerial.get(p.serialNo) ||
          ''
        ).trim(),
        assets,
        pipelineItem: p.formData ? p : undefined,
        sourceKind: 'pipeline',
        sourceId: p.id,
      });
    }

    for (const r of fieldRecords) {
      if (r.serialNo && pipelineSerials.has(r.serialNo)) continue;
      if (!r.photoUrl) continue;
      out.push({
        id: `rec-${r.id}`,
        personName: r.title,
        serialNo: r.serialNo || '',
        employeeName: r.createdByName || '',
        assets: [
          {
            urls: [toDriveImageUrl(r.photoUrl)],
            label: 'Photo',
            isDocument: false,
          },
        ],
        sourceKind: 'record',
        sourceId: r.id,
      });
    }

    for (const inst of institutionEntries) {
      if (!inst.imageUrl) continue;
      out.push({
        id: `inst-${inst.id}`,
        personName: inst.title,
        serialNo: '',
        employeeName: 'Institution',
        assets: [{ urls: [toDriveImageUrl(inst.imageUrl)], label: inst.title, isDocument: false }],
        sourceKind: 'institution',
        sourceId: inst.id,
      });
    }

    for (const proj of projects) {
      if (proj.imageUrl && /^https?:\/\//i.test(proj.imageUrl)) {
        out.push({
          id: `proj-${proj.id}`,
          personName: proj.title,
          serialNo: '',
          employeeName: proj.work || '',
          assets: [{ urls: [toDriveImageUrl(proj.imageUrl)], label: proj.title, isDocument: false }],
          sourceKind: 'project',
          sourceId: proj.id,
        });
      }
    }

    for (const work of workList) {
      if (work.imageUrl && /^https?:\/\//i.test(work.imageUrl)) {
        out.push({
          id: `work-${work.id}`,
          personName: work.name,
          serialNo: '',
          employeeName: 'Work',
          assets: [{ urls: [toDriveImageUrl(work.imageUrl)], label: work.name, isDocument: false }],
          sourceKind: 'work',
          sourceId: work.id,
        });
      }
    }

    return out;
  }, [pipelineItems, fieldRecords, institutionEntries, projects, workList]);

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return groups;
    return groups.filter((g) =>
      `${g.personName} ${g.serialNo} ${g.employeeName}`.toLowerCase().includes(q),
    );
  }, [groups, query]);

  const selectedGroups = useMemo(
    () => groups.filter((g) => selectedIds.has(g.id)),
    [groups, selectedIds],
  );
  const selectedImageCount = useMemo(
    () =>
      selectedGroups.reduce(
        (sum, g) => sum + g.assets.reduce((aSum, asset) => aSum + asset.urls.length, 0),
        0,
      ),
    [selectedGroups],
  );

  const allSelected =
    filteredGroups.length > 0 && filteredGroups.every((g) => selectedIds.has(g.id));

  const showNotice = (message: string) => {
    setDeleteNotice(message);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setDeleteNotice(null);
      noticeTimerRef.current = null;
    }, 3600);
  };

  const exitSelectionMode = () => {
    setSelectionMode(false);
    setSelectedIds(new Set());
    setConfirmDeleteOpen(false);
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      if (next.size === 0) {
        setConfirmDeleteOpen(false);
      }
      return next;
    });
  };

  const handleToggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
      setConfirmDeleteOpen(false);
    } else {
      setSelectedIds(new Set(filteredGroups.map((g) => g.id)));
    }
  };

  const clearPressTimer = () => {
    if (pressTimerRef.current !== null) {
      window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
    pressStartRef.current = null;
  };

  const handleCardPointerDown = (groupId: string, e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    longPressFiredRef.current = false;
    pressStartRef.current = { x: e.clientX, y: e.clientY };
    clearPressTimer();
    pressStartRef.current = { x: e.clientX, y: e.clientY };
    pressTimerRef.current = window.setTimeout(() => {
      longPressFiredRef.current = true;
      setSelectionMode(true);
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.add(groupId);
        return next;
      });
    }, 420);
  };

  const handleCardPointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    if (!pressStartRef.current) return;
    const dx = Math.abs(e.clientX - pressStartRef.current.x);
    const dy = Math.abs(e.clientY - pressStartRef.current.y);
    if (dx > 10 || dy > 10) {
      clearPressTimer();
    }
  };

  const handleCardClick = (group: PersonMediaGroup) => {
    if (longPressFiredRef.current) {
      longPressFiredRef.current = false;
      return;
    }
    if (selectionMode) {
      toggleSelect(group.id);
      return;
    }
    setActiveGroup(group);
  };

  const handleDeleteSelected = async () => {
    if (selectedGroups.length === 0 || deletingBusy) return;
    setDeletingBusy(true);
    try {
      const pipelineIds = new Set<string>();
      const fieldRecordIds = new Set<string>();
      const institutionIds = new Set<string>();
      const projectIds = new Set<string>();
      const workIds = new Set<string>();
      const selectedSerials = new Set<string>();

      for (const t of selectedGroups) {
        if (t.serialNo) selectedSerials.add(t.serialNo);
        if (t.sourceKind === 'pipeline') {
          pipelineIds.add(t.sourceId);
        } else if (t.sourceKind === 'record') {
          fieldRecordIds.add(t.sourceId);
        } else if (t.sourceKind === 'institution') {
          institutionIds.add(t.sourceId);
        } else if (t.sourceKind === 'project') {
          projectIds.add(t.sourceId);
        } else if (t.sourceKind === 'work') {
          workIds.add(t.sourceId);
        }
      }

      // Also remove any linked pipeline items / field records sharing the same serial number
      // so no partial image cards ever reappear after deleting a complete grid.
      if (selectedSerials.size > 0) {
        for (const p of pipelineItems) {
          if (p.serialNo && selectedSerials.has(p.serialNo)) {
            pipelineIds.add(p.id);
          }
        }
        for (const r of fieldRecords) {
          if (r.serialNo && selectedSerials.has(r.serialNo)) {
            fieldRecordIds.add(r.id);
          }
        }
      }

      const gridCount = selectedGroups.length;
      const imageCount = selectedImageCount;

      if (pipelineIds.size > 0) {
        const pipeTargets = pipelineItems
          .filter((p) => pipelineIds.has(p.id))
          .flatMap((p) => [
            { fileUrl: p.cameraPhotoUrl, folder: 'images' as const },
            ...(p.driveImageUrls ?? []).map((fileUrl) => ({ fileUrl, folder: 'images' as const })),
            ...(p.driveImageFileNames ?? []).map((fileName) => ({
              fileName,
              folder: 'images' as const,
            })),
            {
              fileUrl: p.videoUrl,
              fileName: p.videoFileName,
              folder: 'videos' as const,
            },
            {
              fileUrl: p.draftReportUrl,
              fileName: p.draftReportFileName,
              folder: 'draft' as const,
            },
            {
              fileUrl: p.publishedReportUrl,
              fileName: p.publishedReportFileName,
              folder: 'app data' as const,
            },
          ]);
        deletePipelineItems(Array.from(pipelineIds));
        void deleteFilesFromDrive(pipeTargets);
      }

      let skippedProtected = 0;
      if (
        fieldRecordIds.size > 0 ||
        institutionIds.size > 0 ||
        projectIds.size > 0 ||
        workIds.size > 0
      ) {
        const res = await deleteMediaSources({
          fieldRecordIds: Array.from(fieldRecordIds),
          institutionIds: Array.from(institutionIds),
          projectIds: Array.from(projectIds),
          workIds: Array.from(workIds),
        });
        skippedProtected = res.skippedProtected;
      }

      exitSelectionMode();

      const gridLabel = gridCount === 1 ? '1 grid' : `${gridCount} grids`;
      const imgLabel = imageCount === 1 ? '1 image' : `${imageCount} images`;
      if (skippedProtected > 0) {
        showNotice(`Deleted ${gridLabel} (${imgLabel}). ${skippedProtected} protected item(s) kept.`);
      } else {
        showNotice(`Deleted ${gridLabel} (${imgLabel}) completely.`);
      }
    } finally {
      setDeletingBusy(false);
    }
  };

  useEffect(() => {
    return () => {
      clearPressTimer();
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!activeGroup && !selectionMode && !confirmDeleteOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmDeleteOpen) setConfirmDeleteOpen(false);
        else if (activeGroup) setActiveGroup(null);
        else if (selectionMode) exitSelectionMode();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeGroup, confirmDeleteOpen, selectionMode]);

  return (
    <section className="mx-auto w-full max-w-5xl px-3 pt-5 pb-24 sm:px-6 sm:pt-6">
      {/* Header & Search OR Selection Toolbar */}
      {selectionMode ? (
        <div className="mb-5 flex items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50/90 px-3 py-2.5 shadow-sm sm:px-4 dark:border-rose-500/30 dark:bg-rose-950/40">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={exitSelectionMode}
              aria-label="Cancel selection"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-700 hover:bg-white/70 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
            <span className="text-xs font-bold text-slate-900 tabular-nums sm:text-sm dark:text-white">
              {selectedGroups.length} {selectedGroups.length === 1 ? 'grid' : 'grids'}
              {selectedImageCount > 0 ? ` · ${selectedImageCount} ${selectedImageCount === 1 ? 'image' : 'images'}` : ''} selected
            </span>
          </div>

          <button
            type="button"
            onClick={handleToggleSelectAll}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            {allSelected ? (
              <>
                <CheckSquare className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
                Deselect All
              </>
            ) : (
              <>
                <Square className="h-3.5 w-3.5 text-slate-500" />
                Select All
              </>
            )}
          </button>
        </div>
      ) : (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="plinth-3d flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-slate-900 to-slate-700 text-white dark:from-amber-400 dark:to-amber-600 dark:text-slate-950"
              style={{ ['--tile-glow' as string]: 'rgba(15, 23, 42, 0.25)' }}
            >
              <Images className="h-5 w-5" />
            </div>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
              Media
            </h1>
          </div>

          <div className="relative w-full max-w-[220px]">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search..."
              className="w-full rounded-xl border border-slate-200/90 bg-white py-2 pr-3 pl-8 text-xs font-medium text-slate-900 placeholder-slate-400 shadow-xs focus:border-slate-400 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-white"
            />
          </div>
        </div>
      )}

      {/* 2-Column WhatsApp-Style Collage Grids */}
      {filteredGroups.length === 0 ? (
        <div className="card-3d-surface rounded-3xl border border-dashed border-slate-300 bg-white/70 px-6 py-16 text-center dark:border-slate-800 dark:bg-slate-900/50">
          <Images className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-700" />
          <p className="mt-3 text-sm font-semibold text-slate-600 dark:text-slate-400">
            No media yet
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-5">
          {filteredGroups.map((group) => {
            const isSelected = selectedIds.has(group.id);
            return (
              <button
                key={group.id}
                type="button"
                onPointerDown={(e) => handleCardPointerDown(group.id, e)}
                onPointerMove={handleCardPointerMove}
                onPointerUp={clearPressTimer}
                onPointerLeave={clearPressTimer}
                onPointerCancel={clearPressTimer}
                onContextMenu={(e) => e.preventDefault()}
                onClick={() => handleCardClick(group)}
                className={`group relative flex cursor-pointer flex-col overflow-hidden rounded-2xl border bg-white text-left shadow-[0_8px_24px_-12px_rgba(15,23,42,0.22)] transition-all duration-200 select-none focus:outline-none dark:bg-slate-900 ${
                  isSelected
                    ? 'scale-[0.98] border-rose-500 ring-2 ring-rose-500/40 dark:border-rose-400'
                    : 'border-slate-200/90 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[0_16px_34px_-14px_rgba(15,23,42,0.3)] dark:border-slate-800 dark:hover:border-slate-700'
                }`}
              >
                {/* Selection checkbox indicator */}
                {selectionMode && (
                  <span
                    className={`absolute top-2.5 right-2.5 z-10 inline-flex h-6 w-6 items-center justify-center rounded-full border-2 shadow-sm transition-colors ${
                      isSelected
                        ? 'border-white bg-rose-600 text-white'
                        : 'border-white/90 bg-slate-950/45 text-transparent backdrop-blur-xs'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                  </span>
                )}

                {/* WhatsApp-style Collage Frame */}
                <div className="relative aspect-[5/4] w-full overflow-hidden bg-slate-100 dark:bg-slate-950">
                  <WhatsAppCollage assets={group.assets} />
                  {isSelected && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-rose-600/22 ring-inset ring-2 ring-rose-500/80 transition-opacity"
                    />
                  )}
                </div>

                {/* Single Name Strip for the entire grid */}
                <div className="min-w-0 space-y-0.5 px-3 py-2.5 sm:px-3.5 sm:py-3">
                  <p className="truncate text-xs font-bold text-slate-900 sm:text-sm dark:text-white">
                    {group.personName}
                  </p>
                  {group.serialNo && (
                    <p className="font-mono text-[10px] font-semibold text-slate-500 tabular-nums dark:text-slate-400">
                      #{group.serialNo}
                    </p>
                  )}
                  {group.employeeName && (
                    <p className="truncate text-[10.5px] font-medium text-slate-600 sm:text-[11px] dark:text-slate-300">
                      {group.employeeName}
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Floating Bottom-Right Delete Button */}
      {filteredGroups.length > 0 && (
        <div className="fixed right-5 bottom-5 z-30 flex items-center gap-2">
          <button
            type="button"
            disabled={deletingBusy}
            onClick={() => {
              if (!selectionMode) {
                setSelectionMode(true);
                return;
              }
              if (selectedGroups.length === 0) {
                exitSelectionMode();
                return;
              }
              setConfirmDeleteOpen(true);
            }}
            aria-label={selectionMode && selectedGroups.length > 0 ? 'Delete selected' : 'Select to delete'}
            title={selectionMode && selectedGroups.length > 0 ? 'Delete selected' : 'Select to delete'}
            className={`relative inline-flex h-13 w-13 cursor-pointer items-center justify-center rounded-full shadow-[0_12px_28px_-6px_rgba(15,23,42,0.45)] transition-all duration-200 hover:scale-105 active:scale-95 disabled:opacity-60 ${
              selectionMode && selectedGroups.length > 0
                ? 'bg-rose-600 text-white hover:bg-rose-500'
                : 'bg-slate-900 text-white hover:bg-rose-600 dark:bg-rose-600 dark:hover:bg-rose-500'
            }`}
          >
            <Trash2 className="h-5 w-5" />
            {selectionMode && selectedGroups.length > 0 && (
              <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-slate-950 px-1 text-[10px] font-extrabold text-white tabular-nums dark:border-slate-900">
                {selectedGroups.length}
              </span>
            )}
          </button>
        </div>
      )}

      {/* Confirmation Popup Modal before deleting selected complete grid(s) */}
      {confirmDeleteOpen && selectedGroups.length > 0 && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => !deletingBusy && setConfirmDeleteOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400">
                <Trash2 className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Delete Selected {selectedGroups.length === 1 ? 'Grid' : 'Grids'}?
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  All {selectedImageCount} {selectedImageCount === 1 ? 'image' : 'images'} across{' '}
                  {selectedGroups.length} selected {selectedGroups.length === 1 ? 'grid' : 'grids'} will be permanently deleted.
                </p>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={deletingBusy}
                onClick={() => setConfirmDeleteOpen(false)}
                className="cursor-pointer rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingBusy}
                onClick={() => void handleDeleteSelected()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-rose-500 disabled:opacity-60"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {deletingBusy ? 'Deleting...' : `Delete All (${selectedImageCount})`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Immediate Deletion Confirmation Notification Popup */}
      {deleteNotice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-18 left-1/2 z-[60] flex max-w-[92vw] -translate-x-1/2 items-center gap-2.5 rounded-2xl border border-emerald-200 bg-white px-4 py-2.5 shadow-[0_14px_34px_-8px_rgba(15,23,42,0.35)] dark:border-emerald-500/40 dark:bg-slate-900"
        >
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
            <Check className="h-3.5 w-3.5 stroke-[3]" />
          </span>
          <span className="text-xs font-bold text-slate-900 dark:text-white">{deleteNotice}</span>
          <button
            type="button"
            onClick={() => setDeleteNotice(null)}
            aria-label="Dismiss notification"
            className="ml-1 inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Person Gallery Modal: All images & documents stacked one below the other */}
      {activeGroup && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/92 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          onClick={() => setActiveGroup(null)}
        >
          {/* Sticky Top Bar */}
          <div
            className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-white/10 bg-slate-950/85 px-4 py-3 backdrop-blur-md sm:px-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="min-w-0 space-y-0.5">
              <p className="truncate text-sm font-bold text-white sm:text-base">
                {activeGroup.personName}
              </p>
              {activeGroup.serialNo && (
                <p className="font-mono text-[11px] font-semibold text-slate-300 tabular-nums">
                  #{activeGroup.serialNo}
                </p>
              )}
              {activeGroup.employeeName && (
                <p className="truncate text-[11px] font-medium text-slate-300">
                  {activeGroup.employeeName}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2">
              {activeGroup.pipelineItem && (
                <button
                  type="button"
                  onClick={() => {
                    const target = activeGroup.pipelineItem ?? null;
                    setActiveGroup(null);
                    setSelectedAdmit(target);
                  }}
                  aria-label="Open PDF"
                  title="Open PDF"
                  className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-white/10 text-white transition-colors hover:bg-white/20"
                >
                  <FileText className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveGroup(null)}
                aria-label="Close"
                title="Close"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-white/10 text-white transition-colors hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Vertical Stack of All Images & Documents */}
          <div
            className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-6 sm:gap-6 sm:px-6"
            onClick={(e) => e.stopPropagation()}
          >
            {activeGroup.assets.map((asset, idx) => (
              <figure
                key={`${activeGroup.id}-${idx}`}
                className="overflow-hidden rounded-2xl bg-white shadow-2xl"
              >
                {asset.isDocument && (
                  <figcaption className="border-b border-slate-100 px-4 py-2 text-center text-xs font-extrabold tracking-wide text-slate-900 uppercase">
                    {asset.label}
                  </figcaption>
                )}
                <MergedDocumentView urls={asset.urls} label={asset.label} />
              </figure>
            ))}
          </div>
        </div>
      )}

      {/* Admit Card PDF Modal */}
      {selectedAdmit && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 p-4 backdrop-blur-sm sm:p-6 print:static print:overflow-visible print:bg-white print:p-0"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedAdmit(null)}
        >
          <div
            className="mx-auto max-w-[660px] rounded-2xl bg-slate-200/95 p-3 shadow-2xl sm:p-4 dark:bg-slate-900 print:max-w-none print:bg-white print:p-0 print:shadow-none"
            onClick={(e) => e.stopPropagation()}
          >
            <AdmitCard item={selectedAdmit} onClose={() => setSelectedAdmit(null)} />
          </div>
        </div>
      )}
    </section>
  );
}

function MergedDocumentView({ urls, label }: { urls: string[]; label: string }) {
  const [ratios, setRatios] = useState<Record<number, number>>({});

  const handleLoad = (idx: number, e: SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (!img.naturalWidth || !img.naturalHeight) return;
    const hOverW = img.naturalHeight / img.naturalWidth;
    setRatios((prev) => (prev[idx] === hOverW ? prev : { ...prev, [idx]: hOverW }));
  };

  if (urls.length === 1) {
    return (
      <div className="flex items-center justify-center bg-white p-2 sm:p-3">
        <img
          src={urls[0]}
          alt={label}
          referrerPolicy="no-referrer"
          className="max-h-[82vh] w-full rounded-lg object-contain"
        />
      </div>
    );
  }

  const loadedValues = Object.values(ratios);
  const avgHOverW =
    loadedValues.length > 0
      ? loadedValues.reduce((sum, val) => sum + val, 0) / loadedValues.length
      : 0.65;
  const splitWidthWise = avgHOverW > 1.0;

  return (
    <div
      className={`grid bg-white p-2 sm:p-3 ${
        splitWidthWise
          ? 'grid-cols-2 gap-2 sm:gap-3'
          : 'grid-cols-1 gap-2 sm:gap-3'
      }`}
    >
      {urls.map((url, idx) => (
        <div
          key={`${label}-${idx}`}
          className="flex min-w-0 items-center justify-center overflow-hidden rounded-lg bg-slate-50/60"
        >
          <img
            src={url}
            alt={label}
            referrerPolicy="no-referrer"
            onLoad={(e) => handleLoad(idx, e)}
            className={`w-full object-contain ${
              splitWidthWise ? 'max-h-[76vh]' : 'max-h-[44vh]'
            }`}
          />
        </div>
      ))}
    </div>
  );
}

function CollageAssetTile({
  asset,
  portrait = false,
}: {
  asset: MediaAsset;
  portrait?: boolean;
}) {
  const [ratios, setRatios] = useState<Record<number, number>>({});

  const handleLoad = (idx: number, e: SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (!img.naturalWidth || !img.naturalHeight) return;
    const hOverW = img.naturalHeight / img.naturalWidth;
    setRatios((prev) => (prev[idx] === hOverW ? prev : { ...prev, [idx]: hOverW }));
  };

  if (asset.urls.length === 1) {
    return (
      <img
        src={asset.urls[0]}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        className={`h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] ${
          portrait ? 'object-top' : ''
        }`}
      />
    );
  }

  const loadedValues = Object.values(ratios);
  const avgHOverW =
    loadedValues.length > 0
      ? loadedValues.reduce((sum, val) => sum + val, 0) / loadedValues.length
      : 0.65;
  const splitWidthWise = avgHOverW > 1.0;

  return (
    <div
      className={`grid h-full w-full gap-[1px] bg-white dark:bg-slate-950 ${
        splitWidthWise ? 'grid-cols-2 grid-rows-1' : 'grid-cols-1 grid-rows-2'
      }`}
    >
      {asset.urls.slice(0, 2).map((url, idx) => (
        <div key={idx} className="h-full w-full overflow-hidden bg-slate-100 dark:bg-slate-900">
          <img
            src={url}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            onLoad={(e) => handleLoad(idx, e)}
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
          />
        </div>
      ))}
    </div>
  );
}

function WhatsAppCollage({ assets }: { assets: MediaAsset[] }) {
  const count = assets.length;

  if (count === 1) {
    return <CollageAssetTile asset={assets[0]} portrait />;
  }

  if (count === 2) {
    return (
      <div className="grid h-full w-full grid-cols-2 gap-[2px] bg-white dark:bg-slate-950">
        {assets.map((asset, idx) => (
          <div key={idx} className="h-full w-full overflow-hidden">
            <CollageAssetTile asset={asset} portrait={idx === 0} />
          </div>
        ))}
      </div>
    );
  }

  const remaining = count - 3;

  return (
    <div className="grid h-full w-full grid-cols-2 grid-rows-2 gap-[2px] bg-white dark:bg-slate-950">
      <div className="row-span-2 h-full w-full overflow-hidden">
        <CollageAssetTile asset={assets[0]} portrait />
      </div>

      <div className="h-full w-full overflow-hidden">
        <CollageAssetTile asset={assets[1]} />
      </div>

      <div className="relative h-full w-full overflow-hidden">
        <CollageAssetTile asset={assets[2]} />
        {remaining > 0 && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/60 backdrop-blur-[1px]">
            <span className="text-lg font-extrabold tracking-tight text-white sm:text-2xl">
              +{remaining}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
