import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Loader2,
  RefreshCw,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { AdmitCard } from '../components/AdmitCard';
import { useBackendData } from '../context/DataContext';
import { usePipeline, type PipelineItem } from '../context/PipelineContext';
import { deleteFileFromDrive, uploadSurveyReportPdf } from '../services/gasApi';
import { generateSurveyReportPdfBase64 } from '../utils/exportAdmitPdf';

export function ReviewPage() {
  const {
    fieldRecords,
    updateFieldRecord,
    saveFieldRecord,
    syncAllToCloud,
  } = useBackendData();
  const { items, publishItem, updatePipelineDriveMeta } = usePipeline();

  const reviewQueue = useMemo(
    () =>
      [...items]
        .filter((item) => item.stage === 'submitted_review' && item.formData)
        .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)),
    [items],
  );

  const [selectedAdmit, setSelectedAdmit] = useState<PipelineItem | null>(null);
  const [publishBusy, setPublishBusy] = useState(false);
  const [syncingAll, setSyncingAll] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null,
  );

  const handleSyncAll = async () => {
    setSyncingAll(true);
    setNotice(null);
    try {
      const result = await syncAllToCloud();
      setNotice({ kind: result.ok ? 'success' : 'error', text: result.message });
    } finally {
      setSyncingAll(false);
    }
  };

  const handlePublish = async (target: PipelineItem) => {
    setPublishBusy(true);
    try {
      const updated = publishItem(target.id);
      if (updated) {
        setSelectedAdmit(null);
        setNotice({ kind: 'success', text: `Published #${updated.serialNo} to Form List` });

        // Upload published Survey Report PDF to SI-26/app data & delete unpublished draft PDF
        void (async () => {
          try {
            const personName = updated.formData?.fullName ?? `Applicant_${updated.serialNo}`;
            const pdfPayload = await generateSurveyReportPdfBase64(updated);
            if (pdfPayload) {
              const publishedRes = await uploadSurveyReportPdf({
                base64: pdfPayload.base64,
                personName,
                serialNo: updated.serialNo,
                folder: 'app data',
              });
              updatePipelineDriveMeta(updated.id, {
                publishedReportUrl: publishedRes.url,
                publishedReportFileName: publishedRes.fileName ?? '',
              });
            }
            if (updated.draftReportUrl || updated.draftReportFileName) {
              await deleteFileFromDrive({
                fileUrl: updated.draftReportUrl,
                fileName: updated.draftReportFileName,
                folder: 'draft',
              });
              updatePipelineDriveMeta(updated.id, {
                draftReportUrl: '',
                draftReportFileName: '',
              });
            }
          } catch {
            // Non-blocking best-effort Drive sync
          }
        })();

        const existing = fieldRecords.find(
          (r) => r.kind === 'form' && r.serialNo === updated.serialNo,
        );
        if (existing) {
          await updateFieldRecord(existing.id, { status: 'Published' });
        } else if (updated.formData) {
          await saveFieldRecord({
            kind: 'form',
            serialNo: updated.serialNo,
            title: updated.formData.fullName,
            projectName: 'SI - 26',
            workName: 'Survey Report',
            status: 'Published',
            photoUrl: updated.cameraPhotoUrl.startsWith('data:') ? '' : updated.cameraPhotoUrl,
            docsUrl: '',
            videoUrl: '',
            redFlag: false,
            note: `${updated.formData.schoolName} • ${updated.formData.city}, ${updated.formData.state}`,
            formFields: {
              fullName: updated.formData.fullName,
              guardianName: updated.formData.guardianName,
              schoolName: updated.formData.schoolName,
              age: updated.formData.age,
              dob: updated.formData.dob,
              gender: updated.formData.gender,
              category: updated.formData.category,
              state: updated.formData.state,
              city: updated.formData.city,
              phone: updated.formData.phone,
              email: updated.formData.email,
              address: updated.formData.address,
              examCenter: updated.formData.examCenter,
              bloodGroup: updated.formData.bloodGroup ?? '',
              currentClass: updated.formData.currentClass ?? '',
              preferredLanguage: updated.formData.preferredLanguage ?? '',
              guardianPhone: updated.formData.guardianPhone ?? '',
              annualIncome: updated.formData.annualIncome ?? '',
              hasInternet: updated.formData.hasInternet ?? '',
              deviceAvailable: updated.formData.deviceAvailable ?? '',
              transportMode: updated.formData.transportMode ?? '',
              scholarshipStatus: updated.formData.scholarshipStatus ?? '',
              healthIssue: updated.formData.healthIssue ?? '',
              careerGoal: updated.formData.careerGoal ?? '',
              surveyRemarks: updated.formData.surveyRemarks ?? '',
            },
          });
        }
      }
    } finally {
      setPublishBusy(false);
    }
  };

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className="plinth-3d flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 to-pink-600 text-white"
            style={{ ['--tile-glow' as string]: 'rgba(244, 63, 94, 0.35)' }}
          >
            <ClipboardCheck className="h-5 w-5" />
          </div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
            Review
          </h1>
        </div>

        <button
          type="button"
          disabled={syncingAll}
          onClick={() => void handleSyncAll()}
          className="header-btn-3d inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        >
          {syncingAll ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5" />
          )}
          Sync All to Sheet
        </button>
      </div>

      {notice && (
        <div
          role="status"
          className={`mb-4 flex items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            notice.kind === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {notice.kind === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{notice.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="cursor-pointer p-0.5 opacity-70 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Submitted Admit Cards Queue (A4 PDF Review + Publish) */}
      <div className="card-3d-surface overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex items-center gap-2">
          <FileText className="h-4 w-4 text-rose-600 dark:text-rose-400" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Survey Reports ({reviewQueue.length})
          </h2>
        </div>

        {reviewQueue.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-xs font-medium text-slate-400 dark:border-slate-800 dark:text-slate-500">
            No pending survey reports
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {reviewQueue.map((item) => {
              const employeeName = (item.submittedBy || item.capturedBy || '').trim();
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedAdmit(item)}
                  className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-left transition-all hover:border-rose-400 hover:bg-rose-50/30 dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-rose-600"
                >
                  <img
                    src={item.cameraPhotoUrl}
                    alt={item.formData?.fullName ?? ''}
                    className="h-14 w-11 shrink-0 rounded-lg border border-slate-200 object-cover object-top dark:border-slate-700"
                  />
                  <div className="flex min-w-0 flex-1 flex-col justify-between self-stretch py-0.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                        {item.formData?.fullName}
                      </p>
                      {item.serialNo && (
                        <p className="font-mono text-[10.5px] font-semibold text-slate-500 tabular-nums dark:text-slate-400">
                          #{item.serialNo}
                        </p>
                      )}
                    </div>
                    <span className="self-end truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {employeeName}
                    </span>
                  </div>
                </button>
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
            <AdmitCard
              item={selectedAdmit}
              onClose={() => setSelectedAdmit(null)}
              onPublish={() => void handlePublish(selectedAdmit)}
              publishBusy={publishBusy}
            />
          </div>
        </div>
      )}
    </section>
  );
}
