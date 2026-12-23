import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { ApplicantFormData, DocumentSlotKey } from '../assets/draftPipelineImages';

export type PipelineStage =
  | 'pending_docs'
  | 'returned_camera'
  | 'pending_form'
  | 'returned_docs'
  | 'submitted_review'
  | 'published';

export type PipelineDocuments = Record<DocumentSlotKey, string[]>;

export function normalizeDocuments(raw: unknown): PipelineDocuments {
  const src = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const toArr = (val: unknown): string[] => {
    if (Array.isArray(val)) {
      return val.filter((v): v is string => typeof v === 'string' && v.length > 0).slice(0, 2);
    }
    if (typeof val === 'string' && val.length > 0) {
      return [val];
    }
    return [];
  };
  return {
    aadhar: toArr(src.aadhar),
    marksheet: toArr(src.marksheet),
    pan: toArr(src.pan),
    schoolCert: toArr(src.schoolCert),
  };
}

export interface PipelineItem {
  id: string;
  serialNo: string;
  stage: PipelineStage;
  cameraPhotoUrl: string;
  documents: PipelineDocuments;
  formData: ApplicantFormData | null;
  returnReason: string;
  capturedBy?: string;
  submittedBy?: string;
  createdAt: string;
  updatedAt: string;
  submittedAt: string;
  publishedAt?: string;
  draftReportUrl?: string;
  draftReportFileName?: string;
  publishedReportUrl?: string;
  publishedReportFileName?: string;
  driveImageUrls?: string[];
  driveImageFileNames?: string[];
  videoUrl?: string;
  videoFileName?: string;
}

const ITEMS_KEY = 'si26_pipeline_items_v1';
const COUNTER_KEY = 'si26_pipeline_counter_v1';

export function formatSerial4(num: number): string {
  const safe = Math.max(1, Math.floor(num));
  return String(safe).padStart(4, '0');
}

function readCounter(): number {
  try {
    const raw = localStorage.getItem(COUNTER_KEY);
    const parsed = raw ? Number(raw) : 1;
    return Number.isFinite(parsed) && parsed >= 1 ? Math.floor(parsed) : 1;
  } catch {
    return 1;
  }
}

function writeCounter(value: number): void {
  try {
    localStorage.setItem(COUNTER_KEY, String(Math.max(1, Math.floor(value))));
  } catch {
    // ignore storage errors
  }
}

function readItems(): PipelineItem[] {
  try {
    const raw = localStorage.getItem(ITEMS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((entry) => {
      const item = entry as PipelineItem;
      return {
        ...item,
        documents: normalizeDocuments(item.documents),
        capturedBy: typeof item.capturedBy === 'string' ? item.capturedBy : '',
        submittedBy: typeof item.submittedBy === 'string' ? item.submittedBy : '',
        publishedAt: typeof item.publishedAt === 'string' ? item.publishedAt : '',
      };
    });
  } catch {
    return [];
  }
}

function writeItems(items: PipelineItem[]): boolean {
  try {
    localStorage.setItem(ITEMS_KEY, JSON.stringify(items));
    return true;
  } catch {
    return false;
  }
}

export const EMPTY_DOCUMENTS: PipelineDocuments = {
  aadhar: [],
  marksheet: [],
  pan: [],
  schoolCert: [],
};

interface PipelineContextValue {
  items: PipelineItem[];
  nextCounter: number;
  nextSerialFormatted: string;
  passFromCamera: (
    photoUrl: string,
    reuploadId?: string,
    capturedBy?: string,
  ) => { ok: boolean; serialNo: string };
  resetSerialCounter: () => void;
  setSerialCounter: (value: number) => void;
  passFromDocuments: (id: string, docs: PipelineDocuments) => void;
  returnToCamera: (id: string, reason: string) => void;
  returnToDocuments: (id: string, reason: string) => void;
  submitForm: (
    id: string,
    formData: ApplicantFormData,
    submittedBy?: string,
  ) => PipelineItem | null;
  publishItem: (id: string) => PipelineItem | null;
  updatePipelineDriveMeta: (
    id: string,
    patch: Partial<
      Pick<
        PipelineItem,
        | 'draftReportUrl'
        | 'draftReportFileName'
        | 'publishedReportUrl'
        | 'publishedReportFileName'
        | 'driveImageUrls'
        | 'driveImageFileNames'
        | 'videoUrl'
        | 'videoFileName'
      >
    >,
  ) => void;
  deletePipelineItem: (id: string) => void;
  deletePipelineItems: (ids: string[]) => void;
}

const PipelineContext = createContext<PipelineContextValue | null>(null);

export function PipelineProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<PipelineItem[]>(() => readItems());
  const [nextCounter, setNextCounter] = useState<number>(() => readCounter());

  const persistItems = useCallback((next: PipelineItem[]) => {
    setItems(next);
    writeItems(next);
  }, []);

  const persistCounter = useCallback((value: number) => {
    const safe = Math.max(1, Math.floor(value));
    setNextCounter(safe);
    writeCounter(safe);
  }, []);

  const passFromCamera = useCallback(
    (
      photoUrl: string,
      reuploadId?: string,
      capturedBy?: string,
    ): { ok: boolean; serialNo: string } => {
      const now = new Date().toISOString();
      const employeeName = (capturedBy ?? '').trim();

      // Re-upload keeps the original serial number and NEVER changes nextCounter
      if (reuploadId) {
        const target = items.find((i) => i.id === reuploadId);
        if (!target) {
          return { ok: false, serialNo: '' };
        }
        const next = items.map((item) =>
          item.id === reuploadId
            ? {
                ...item,
                cameraPhotoUrl: photoUrl,
                stage: 'pending_docs' as const,
                returnReason: '',
                capturedBy: employeeName || item.capturedBy || '',
                updatedAt: now,
              }
            : item,
        );
        persistItems(next);
        return { ok: true, serialNo: target.serialNo };
      }

      const serialNo = formatSerial4(nextCounter);
      const entry: PipelineItem = {
        id: `pipe-${Date.now()}-${serialNo}`,
        serialNo,
        stage: 'pending_docs',
        cameraPhotoUrl: photoUrl,
        documents: { ...EMPTY_DOCUMENTS },
        formData: null,
        returnReason: '',
        capturedBy: employeeName,
        submittedBy: '',
        createdAt: now,
        updatedAt: now,
        submittedAt: '',
        publishedAt: '',
      };
      persistItems([...items, entry]);
      persistCounter(nextCounter + 1);
      return { ok: true, serialNo };
    },
    [items, nextCounter, persistCounter, persistItems],
  );

  const resetSerialCounter = useCallback(() => {
    persistCounter(1);
  }, [persistCounter]);

  const setSerialCounter = useCallback(
    (value: number) => {
      if (!Number.isFinite(value)) return;
      const clamped = Math.max(1, Math.min(9999, Math.floor(value)));
      persistCounter(clamped);
    },
    [persistCounter],
  );

  const passFromDocuments = useCallback(
    (id: string, docs: PipelineDocuments) => {
      const now = new Date().toISOString();
      const next = items.map((item) =>
        item.id === id
          ? {
              ...item,
              documents: { ...docs },
              stage: 'pending_form' as const,
              returnReason: '',
              updatedAt: now,
            }
          : item,
      );
      persistItems(next);
    },
    [items, persistItems],
  );

  const returnToCamera = useCallback(
    (id: string, reason: string) => {
      const now = new Date().toISOString();
      const next = items.map((item) =>
        item.id === id
          ? {
              ...item,
              stage: 'returned_camera' as const,
              returnReason: reason.trim() || 'Please capture a clearer image.',
              updatedAt: now,
            }
          : item,
      );
      persistItems(next);
    },
    [items, persistItems],
  );

  const returnToDocuments = useCallback(
    (id: string, reason: string) => {
      const now = new Date().toISOString();
      const next = items.map((item) =>
        item.id === id
          ? {
              ...item,
              stage: 'returned_docs' as const,
              returnReason: reason.trim() || 'Please verify and re-crop documents.',
              updatedAt: now,
            }
          : item,
      );
      persistItems(next);
    },
    [items, persistItems],
  );

  const submitForm = useCallback(
    (id: string, formData: ApplicantFormData, submittedBy?: string): PipelineItem | null => {
      const now = new Date().toISOString();
      const employeeName = (submittedBy ?? '').trim();
      let updated: PipelineItem | null = null;
      const next = items.map((item) => {
        if (item.id !== id) return item;
        updated = {
          ...item,
          formData,
          stage: 'submitted_review' as const,
          returnReason: '',
          submittedBy: employeeName || item.submittedBy || item.capturedBy || '',
          updatedAt: now,
          submittedAt: now,
        };
        return updated;
      });
      persistItems(next);
      return updated;
    },
    [items, persistItems],
  );

  const publishItem = useCallback(
    (id: string): PipelineItem | null => {
      const now = new Date().toISOString();
      let updated: PipelineItem | null = null;
      const next = items.map((item) => {
        if (item.id !== id) return item;
        updated = {
          ...item,
          stage: 'published' as const,
          publishedAt: now,
          updatedAt: now,
        };
        return updated;
      });
      persistItems(next);
      return updated;
    },
    [items, persistItems],
  );

  const updatePipelineDriveMeta = useCallback(
    (
      id: string,
      patch: Partial<
        Pick<
          PipelineItem,
          | 'draftReportUrl'
          | 'draftReportFileName'
          | 'publishedReportUrl'
          | 'publishedReportFileName'
          | 'driveImageUrls'
          | 'driveImageFileNames'
          | 'videoUrl'
          | 'videoFileName'
        >
      >,
    ) => {
      setItems((prev) => {
        const next = prev.map((item) => (item.id === id ? { ...item, ...patch } : item));
        writeItems(next);
        return next;
      });
    },
    [],
  );

  const deletePipelineItem = useCallback((id: string) => {
    setItems((prev) => {
      const next = prev.filter((item) => item.id !== id);
      writeItems(next);
      return next;
    });
  }, []);

  const deletePipelineItems = useCallback((ids: string[]) => {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    setItems((prev) => {
      const next = prev.filter((item) => !idSet.has(item.id));
      writeItems(next);
      return next;
    });
  }, []);

  const value = useMemo<PipelineContextValue>(
    () => ({
      items,
      nextCounter,
      nextSerialFormatted: formatSerial4(nextCounter),
      passFromCamera,
      resetSerialCounter,
      setSerialCounter,
      passFromDocuments,
      returnToCamera,
      returnToDocuments,
      submitForm,
      publishItem,
      updatePipelineDriveMeta,
      deletePipelineItem,
      deletePipelineItems,
    }),
    [
      deletePipelineItem,
      deletePipelineItems,
      items,
      nextCounter,
      passFromCamera,
      passFromDocuments,
      publishItem,
      resetSerialCounter,
      returnToCamera,
      returnToDocuments,
      setSerialCounter,
      submitForm,
      updatePipelineDriveMeta,
    ],
  );

  return <PipelineContext.Provider value={value}>{children}</PipelineContext.Provider>;
}

export function usePipeline(): PipelineContextValue {
  const ctx = useContext(PipelineContext);
  if (!ctx) {
    throw new Error('usePipeline must be used inside PipelineProvider');
  }
  return ctx;
}
