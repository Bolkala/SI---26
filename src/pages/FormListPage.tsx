import { Check, FileText, List, Search, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { AdmitCard } from '../components/AdmitCard';
import { useBackendData } from '../context/DataContext';
import { usePipeline, type PipelineItem } from '../context/PipelineContext';
import { deleteFilesFromDrive } from '../services/gasApi';

export function FormListPage() {
  const { fieldRecords, deleteFieldRecord } = useBackendData();
  const { items, deletePipelineItem } = usePipeline();
  const [query, setQuery] = useState('');
  const [selectedAdmit, setSelectedAdmit] = useState<PipelineItem | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const submittedBySerial = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of fieldRecords) {
      if (r.serialNo && r.createdByName) {
        map.set(r.serialNo, r.createdByName);
      }
    }
    return map;
  }, [fieldRecords]);

  const publishedCards = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = [...items]
      .filter((item) => item.stage === 'published' && item.formData)
      .sort((a, b) =>
        (b.publishedAt ?? b.submittedAt).localeCompare(a.publishedAt ?? a.submittedAt),
      );
    if (!q) return list;
    return list.filter((item) => {
      const emp = item.submittedBy || item.capturedBy || submittedBySerial.get(item.serialNo) || '';
      return [
        item.serialNo,
        item.formData?.fullName ?? '',
        emp,
        item.formData?.schoolName ?? '',
        item.formData?.city ?? '',
        item.formData?.state ?? '',
        item.formData?.phone ?? '',
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [items, query, submittedBySerial]);

  const handleConfirmDelete = async (target: PipelineItem) => {
    setConfirmDeleteId(null);
    if (selectedAdmit?.id === target.id) {
      setSelectedAdmit(null);
    }
    const driveTargets = [
      { fileUrl: target.cameraPhotoUrl, folder: 'images' as const },
      ...(target.driveImageUrls ?? []).map((fileUrl) => ({ fileUrl, folder: 'images' as const })),
      ...(target.driveImageFileNames ?? []).map((fileName) => ({
        fileName,
        folder: 'images' as const,
      })),
      {
        fileUrl: target.videoUrl,
        fileName: target.videoFileName,
        folder: 'videos' as const,
      },
      {
        fileUrl: target.draftReportUrl,
        fileName: target.draftReportFileName,
        folder: 'draft' as const,
      },
      {
        fileUrl: target.publishedReportUrl,
        fileName: target.publishedReportFileName,
        folder: 'app data' as const,
      },
    ];
    deletePipelineItem(target.id);
    void deleteFilesFromDrive(driveTargets);
    const matching = fieldRecords.find(
      (r) => r.kind === 'form' && r.serialNo === target.serialNo,
    );
    if (matching) {
      try {
        await deleteFieldRecord(matching.id);
      } catch {
        // Local removal already succeeded
      }
    }
  };

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className="plinth-3d flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-600 to-blue-600 text-white"
            style={{ ['--tile-glow' as string]: 'rgba(14, 165, 233, 0.35)' }}
          >
            <List className="h-5 w-5" />
          </div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
            Form List
          </h1>
        </div>

        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>
      </div>

      {/* Published Admit Cards (clickable anywhere -> A4 PDF view) */}
      <div className="card-3d-surface overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex items-center gap-2">
          <FileText className="h-4 w-4 text-sky-600 dark:text-sky-400" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Published ({publishedCards.length})
          </h2>
        </div>

        {publishedCards.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-xs font-medium text-slate-400 dark:border-slate-800 dark:text-slate-500">
            No published survey reports
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {publishedCards.map((item) => {
              const employeeName = (
                item.submittedBy ||
                item.capturedBy ||
                submittedBySerial.get(item.serialNo) ||
                ''
              ).trim();
              const isConfirming = confirmDeleteId === item.id;

              return (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedAdmit(item)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedAdmit(item);
                    }
                  }}
                  className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-left transition-all hover:border-sky-400 hover:bg-sky-50/40 dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-sky-600"
                >
                  <img
                    src={item.cameraPhotoUrl}
                    alt={item.formData?.fullName ?? ''}
                    className="h-14 w-11 shrink-0 rounded-lg border border-slate-200 object-cover object-top dark:border-slate-700"
                  />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                      {item.formData?.fullName}
                    </p>
                    {item.serialNo && (
                      <p className="font-mono text-[10.5px] font-semibold text-slate-500 tabular-nums dark:text-slate-400">
                        #{item.serialNo}
                      </p>
                    )}
                    {employeeName && (
                      <p className="truncate text-[11px] font-medium text-slate-600 dark:text-slate-300">
                        {employeeName}
                      </p>
                    )}
                  </div>

                  {/* Per-form Delete Icon */}
                  <div
                    className="flex shrink-0 items-center gap-1"
                    onClick={(e) => e.stopPropagation()}
                    onKeyDown={(e) => e.stopPropagation()}
                  >
                    {isConfirming ? (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleConfirmDelete(item)}
                          aria-label="Confirm delete"
                          title="Confirm delete"
                          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-rose-600 text-white transition-colors hover:bg-rose-500"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          aria-label="Cancel delete"
                          title="Cancel"
                          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        aria-label="Delete form"
                        title="Delete"
                        className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:text-slate-500 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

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
