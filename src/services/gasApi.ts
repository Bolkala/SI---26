import type {
  BackendTables,
  Si26FolderName,
  TableName,
  TableRow,
  UploadFilePayload,
  UploadFileResult,
} from '../types';
import {
  githubBackupAll,
  githubDeleteDraft,
  githubDeleteFile,
  githubFetchAllTables,
  githubInitFolders,
  githubMigrateAll,
  githubSaveAppData,
  githubSyncTable,
  githubUploadFile,
  isGithubRawUrl,
  isGithubStorageActive,
} from './githubApi';

export const GAS_BACKEND_URL =
  import.meta.env.VITE_GAS_BACKEND_URL ||
  'https://script.google.com/macros/s/AKfycbw1ig_OzXl4Kwdj2QHO77PGGzT7Gg4ZGzSsbT3K6-cAZelJ7coTdx-qX3Flman_-W3CjA/exec';

export const SI26_DRIVE_CONFIG = {
  targetEmail: 'kalabolsheet@gmail.com',
  rootFolder: 'SI-26',
  subfolders: ['draft', 'app data', 'images', 'videos', 'backup'] as readonly Si26FolderName[],
  backupCycleHours: 48,
  backupCycleMs: 48 * 60 * 60 * 1000,
};

const GAS_URL_OVERRIDE_KEY = 'si26_gas_url_v1';
const LAST_BACKUP_AT_KEY = 'si26_last_backup_at_v1';

export function isValidGasWebAppUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname === 'script.google.com' &&
      parsed.pathname.includes('/macros/') &&
      parsed.pathname.endsWith('/exec')
    );
  } catch {
    return false;
  }
}

export function getGasBackendUrl(): string {
  try {
    const override = localStorage.getItem(GAS_URL_OVERRIDE_KEY)?.trim() ?? '';
    if (override && isValidGasWebAppUrl(override)) {
      return override;
    }
  } catch {
    // ignore storage errors
  }
  return GAS_BACKEND_URL;
}

export function isCustomGasBackendUrl(): boolean {
  try {
    const override = localStorage.getItem(GAS_URL_OVERRIDE_KEY)?.trim() ?? '';
    return Boolean(override && isValidGasWebAppUrl(override) && override !== GAS_BACKEND_URL);
  } catch {
    return false;
  }
}

export function setGasBackendUrl(url: string): { ok: boolean; message: string } {
  const trimmed = url.trim();
  if (!isValidGasWebAppUrl(trimmed)) {
    return {
      ok: false,
      message: 'Enter a valid Google Apps Script Web App URL (https://script.google.com/macros/s/.../exec).',
    };
  }
  try {
    localStorage.setItem(GAS_URL_OVERRIDE_KEY, trimmed);
    return { ok: true, message: 'Saved Drive backend Web App URL.' };
  } catch {
    return { ok: false, message: 'Could not save URL to browser storage.' };
  }
}

export function resetGasBackendUrl(): void {
  try {
    localStorage.removeItem(GAS_URL_OVERRIDE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function getLastBackupAt(): string | null {
  try {
    const raw = localStorage.getItem(LAST_BACKUP_AT_KEY);
    return raw && raw.trim() ? raw.trim() : null;
  } catch {
    return null;
  }
}

export function setLastBackupAt(iso: string): void {
  try {
    localStorage.setItem(LAST_BACKUP_AT_KEY, iso);
  } catch {
    // ignore storage errors
  }
}

export function getNextBackupAt(): string | null {
  const last = getLastBackupAt();
  if (!last) return null;
  const ms = new Date(last).getTime();
  if (!Number.isFinite(ms)) return null;
  return new Date(ms + SI26_DRIVE_CONFIG.backupCycleMs).toISOString();
}

export function isBackupDue(): boolean {
  const last = getLastBackupAt();
  if (!last) return true;
  const ms = new Date(last).getTime();
  if (!Number.isFinite(ms)) return true;
  return Date.now() - ms >= SI26_DRIVE_CONFIG.backupCycleMs;
}

export function sanitizeFilePart(raw: string, fallback = 'item'): string {
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);
  return cleaned || fallback;
}

export function buildMediaFileName(
  personName: string,
  serialNo: string,
  kind: string,
  ext = 'jpg',
): string {
  const safeName = sanitizeFilePart(personName, 'applicant');
  const safeSerial = sanitizeFilePart(serialNo, '0000');
  const safeKind = sanitizeFilePart(kind, 'media');
  const safeExt = sanitizeFilePart(ext.replace(/^\./, ''), 'jpg').toLowerCase();
  return `${safeName}_${safeSerial}_${safeKind}.${safeExt}`;
}

export async function sourceToBase64(
  src: string,
): Promise<{ base64: string; mimeType: string; ext: string } | null> {
  const trimmed = src.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('data:')) {
    const match = /^data:([^;]+);base64,(.+)$/.exec(trimmed);
    if (!match) return null;
    const mimeType = match[1] || 'image/jpeg';
    const ext = mimeType.includes('png')
      ? 'png'
      : mimeType.includes('webp')
        ? 'webp'
        : mimeType.includes('pdf')
          ? 'pdf'
          : 'jpg';
    return { base64: match[2], mimeType, ext };
  }

  // Skip already-uploaded Google Drive or GitHub SI-26 URLs
  if (extractDriveFileId(trimmed) || isGithubRawUrl(trimmed)) {
    return null;
  }

  try {
    const response = await fetch(trimmed);
    if (!response.ok) return null;
    const blob = await response.blob();
    const mimeType = blob.type || 'image/jpeg';
    const ext = mimeType.includes('png')
      ? 'png'
      : mimeType.includes('webp')
        ? 'webp'
        : mimeType.includes('pdf')
          ? 'pdf'
          : 'jpg';
    const base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result;
        if (typeof result !== 'string') {
          reject(new Error('Could not read blob'));
          return;
        }
        const commaIdx = result.indexOf(',');
        resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
      };
      reader.onerror = () => reject(new Error('Blob read failed'));
      reader.readAsDataURL(blob);
    });
    return { base64, mimeType, ext };
  } catch {
    return null;
  }
}

export const SHEET_HEADERS: Record<TableName, string[]> = {
  Records: ['Serial_No', 'Status', 'Photo', 'Docs', 'Form_Data', 'Red_Flag', 'Note'],
  Staff: [
    'Name',
    'Work_No',
    'Role',
    'Username',
    'Email',
    'Phone',
    'Department',
    'Designation',
    'Avatar_URL',
    'Rating',
    'Account_JSON',
  ],
  Institution: ['ID', 'Title', 'Details', 'Image', 'Video'],
  WorkNumbers: ['Work_No'],
};

function asCell(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function tryParseJsonObject(raw: unknown): Record<string, unknown> | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('{') || !trimmed.endsWith('}')) return null;
  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

function unpackRowObject(table: TableName, obj: TableRow): TableRow {
  if (table === 'Staff') {
    const packed = tryParseJsonObject(obj.Account_JSON);
    if (packed) {
      return {
        ...packed,
        fullName: packed.fullName ?? obj.Name ?? '',
        employeeId: packed.employeeId ?? obj.Work_No ?? '',
        role: packed.role ?? obj.Role ?? 'employee',
        avatarUrl: packed.avatarUrl || obj.Avatar_URL || '',
      };
    }
    return {
      ...obj,
      fullName: obj.fullName ?? obj.Name ?? '',
      username: obj.username ?? obj.Username ?? obj.Name ?? '',
      employeeId: obj.employeeId ?? obj.Work_No ?? '',
      role: obj.role ?? obj.Role ?? 'employee',
      email: obj.email ?? obj.Email ?? '',
      phone: obj.phone ?? obj.Phone ?? '',
      department: obj.department ?? obj.Department ?? '',
      designation: obj.designation ?? obj.Designation ?? '',
      avatarUrl: obj.avatarUrl ?? obj.Avatar_URL ?? '',
      rating: obj.rating ?? obj.Rating ?? 0,
    };
  }

  if (table === 'Records') {
    const packed = tryParseJsonObject(obj.Form_Data);
    if (packed) {
      return {
        ...packed,
        serialNo: packed.serialNo ?? obj.Serial_No ?? '',
        status: packed.status ?? obj.Status ?? '',
        photoUrl: packed.photoUrl || packed.imageUrl || obj.Photo || '',
        imageUrl: packed.imageUrl || packed.photoUrl || obj.Photo || '',
        docsUrl: packed.docsUrl || obj.Docs || '',
        redFlag:
          packed.redFlag ??
          (String(obj.Red_Flag ?? '').toLowerCase() === 'true' ||
            String(obj.Red_Flag ?? '').toLowerCase() === 'yes'),
        note: packed.note ?? obj.Note ?? '',
      };
    }
    return {
      ...obj,
      id: obj.id ?? obj.Serial_No ?? '',
      serialNo: obj.Serial_No ?? '',
      status: obj.Status ?? '',
      photoUrl: obj.Photo ?? '',
      docsUrl: obj.Docs ?? '',
      redFlag:
        String(obj.Red_Flag ?? '').toLowerCase() === 'true' ||
        String(obj.Red_Flag ?? '').toLowerCase() === 'yes',
      note: obj.Note ?? '',
    };
  }

  if (table === 'Institution') {
    const packed = tryParseJsonObject(obj.Details);
    if (packed) {
      return {
        ...packed,
        id: packed.id ?? obj.ID ?? '',
        title: packed.title ?? obj.Title ?? '',
        details: typeof packed.details === 'string' ? packed.details : '',
        imageUrl: packed.imageUrl || obj.Image || '',
        videoUrl: packed.videoUrl || obj.Video || '',
      };
    }
    return {
      ...obj,
      id: obj.id ?? obj.ID ?? '',
      title: obj.title ?? obj.Title ?? '',
      details: obj.details ?? obj.Details ?? '',
      imageUrl: obj.imageUrl ?? obj.Image ?? '',
      videoUrl: obj.videoUrl ?? obj.Video ?? '',
    };
  }

  return obj;
}

function normalizeTableArray(table: TableName, value: unknown): TableRow[] {
  if (!Array.isArray(value) || value.length === 0) {
    return [];
  }

  if (Array.isArray(value[0])) {
    const headers = value[0].map((cell, idx) => {
      const h = asCell(cell).trim();
      return h || `Col_${idx + 1}`;
    });
    const out: TableRow[] = [];
    for (let i = 1; i < value.length; i += 1) {
      const rowArr = value[i];
      if (!Array.isArray(rowArr)) continue;
      const hasAnyValue = rowArr.some((cell) => asCell(cell).trim() !== '');
      if (!hasAnyValue) continue;
      const obj: TableRow = {};
      headers.forEach((header, colIdx) => {
        obj[header] = rowArr[colIdx] ?? '';
      });
      out.push(unpackRowObject(table, obj));
    }
    return out;
  }

  return value
    .filter((item): item is TableRow => typeof item === 'object' && item !== null)
    .map((item) => unpackRowObject(table, item));
}

function toSheetMatrix(table: TableName, rows: TableRow[]): string[][] {
  const headers = SHEET_HEADERS[table];
  const matrix: string[][] = [headers];

  if (table === 'Staff') {
    for (const row of rows) {
      matrix.push([
        asCell(row.fullName ?? row.Name ?? row.username),
        asCell(row.employeeId ?? row.Work_No),
        asCell(row.role ?? row.Role),
        asCell(row.username ?? row.Username),
        asCell(row.email ?? row.Email),
        asCell(row.phone ?? row.Phone),
        asCell(row.department ?? row.Department),
        asCell(row.designation ?? row.Designation),
        asCell(row.avatarUrl ?? row.Avatar_URL),
        asCell(row.rating ?? row.Rating ?? 0),
        JSON.stringify(row),
      ]);
    }
    return matrix;
  }

  if (table === 'Records') {
    for (const row of rows) {
      const recordType = asCell(row.recordType);
      let serialNo = asCell(row.serialNo ?? row.Serial_No ?? row.id);
      let status = asCell(row.status ?? row.Status);
      let photo = asCell(row.photoUrl ?? row.imageUrl ?? row.Photo);
      let docs = asCell(row.docsUrl ?? row.Docs);
      const redFlag =
        row.redFlag === true ||
        asCell(row.Red_Flag).toLowerCase() === 'yes' ||
        asCell(row.Red_Flag).toLowerCase() === 'true'
          ? 'Yes'
          : '';
      let note = asCell(row.note ?? row.Note);

      if (recordType === 'project') {
        serialNo = asCell(row.id);
        status = asCell(row.status || 'Active');
        photo = asCell(row.imageUrl);
        docs = asCell(row.assignedRole);
        note = [row.title, row.work, row.createdByName].map(asCell).filter(Boolean).join(' · ');
      } else if (recordType === 'work') {
        serialNo = asCell(row.id);
        status = 'Work';
        photo = asCell(row.imageUrl);
        docs = '';
        note = asCell(row.name);
      } else if (recordType === 'projectName') {
        serialNo = asCell(row.id);
        status = 'ProjectName';
        photo = '';
        docs = asCell(row.createdByName);
        note = asCell(row.name);
      }

      matrix.push([serialNo, status, photo, docs, JSON.stringify(row), redFlag, note]);
    }
    return matrix;
  }

  if (table === 'Institution') {
    for (const row of rows) {
      const packedDetails = JSON.stringify({
        id: asCell(row.id ?? row.ID),
        title: asCell(row.title ?? row.Title),
        details: asCell(row.details ?? row.Details),
        imageUrl: asCell(row.imageUrl ?? row.Image),
        videoUrl: asCell(row.videoUrl ?? row.Video),
        createdById: asCell(row.createdById),
        createdByName: asCell(row.createdByName),
        createdAt: asCell(row.createdAt),
        updatedAt: asCell(row.updatedAt),
      });
      matrix.push([
        asCell(row.id ?? row.ID),
        asCell(row.title ?? row.Title),
        packedDetails,
        asCell(row.imageUrl ?? row.Image),
        asCell(row.videoUrl ?? row.Video),
      ]);
    }
    return matrix;
  }

  for (const row of rows) {
    const val = asCell(row.Work_No ?? row.name ?? row.workNo).trim();
    if (val) {
      matrix.push([val]);
    }
  }
  return matrix;
}

async function postGasAction(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
  const response = await fetch(getGasBackendUrl(), {
    method: 'POST',
    redirect: 'follow',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify({
      ...payload,
      rootFolder: SI26_DRIVE_CONFIG.rootFolder,
      targetEmail: SI26_DRIVE_CONFIG.targetEmail,
    }),
  });

  if (!response.ok) {
    throw new Error(`Drive backend request failed (${response.status})`);
  }

  const text = await response.text();
  if (!text) {
    return { status: 'ok' };
  }

  try {
    const parsed = JSON.parse(text) as Record<string, unknown>;
    if (parsed && parsed.status === 'error') {
      throw new Error(
        typeof parsed.message === 'string' ? parsed.message : 'Drive backend returned an error',
      );
    }
    return parsed;
  } catch (err) {
    if (err instanceof SyntaxError) {
      return { status: 'ok', raw: text };
    }
    throw err;
  }
}

export async function fetchAllTables(): Promise<BackendTables> {
  if (isGithubStorageActive()) {
    const data = await githubFetchAllTables();
    return {
      Records: normalizeTableArray('Records', data.Records ?? data.records),
      Staff: normalizeTableArray('Staff', data.Staff ?? data.staff),
      Institution: normalizeTableArray('Institution', data.Institution ?? data.institution),
      WorkNumbers: normalizeTableArray('WorkNumbers', data.WorkNumbers ?? data.workNumbers),
    };
  }

  const response = await fetch(getGasBackendUrl(), {
    method: 'GET',
    redirect: 'follow',
  });

  if (!response.ok) {
    throw new Error(`Backend fetch failed (${response.status})`);
  }

  const data: Record<string, unknown> = await response.json();

  return {
    Records: normalizeTableArray('Records', data.Records ?? data.records),
    Staff: normalizeTableArray('Staff', data.Staff ?? data.staff),
    Institution: normalizeTableArray('Institution', data.Institution ?? data.institution),
    WorkNumbers: normalizeTableArray('WorkNumbers', data.WorkNumbers ?? data.workNumbers),
  };
}

export async function syncTable(table: TableName, rows: TableRow[]): Promise<unknown> {
  const matrix = toSheetMatrix(table, rows);
  if (isGithubStorageActive()) {
    return githubSyncTable(table, matrix);
  }
  return postGasAction({
    action: 'syncTable',
    table,
    folder: 'app data' as Si26FolderName,
    rows: matrix,
  });
}

export async function uploadFileToDrive(payload: UploadFilePayload): Promise<UploadFileResult> {
  if (isGithubStorageActive()) {
    return githubUploadFile(payload);
  }
  const data = await postGasAction({
    action: 'uploadFile',
    base64: payload.base64,
    mimeType: payload.mimeType,
    fileName: payload.fileName,
    folder: payload.folder ?? 'images',
    personName: payload.personName ?? '',
    serialNo: payload.serialNo ?? '',
    fileKind: payload.fileKind ?? '',
  });

  const url = String(data.url ?? data.fileUrl ?? data.driveUrl ?? data.link ?? '');

  if (!url) {
    throw new Error('Backend did not return a Google Drive file URL');
  }

  const fileId = typeof data.fileId === 'string' ? data.fileId : extractDriveFileId(url) ?? undefined;
  return {
    url,
    fileId,
    fileName: typeof data.fileName === 'string' ? data.fileName : payload.fileName,
    folder: payload.folder,
    raw: data,
  };
}

export async function uploadSurveyReportPdf(params: {
  base64: string;
  personName: string;
  serialNo: string;
  folder: 'draft' | 'app data';
}): Promise<UploadFileResult> {
  const fileName = buildMediaFileName(params.personName, params.serialNo, 'survey_report', 'pdf');
  return uploadFileToDrive({
    base64: params.base64,
    mimeType: 'application/pdf',
    fileName,
    folder: params.folder,
    personName: params.personName,
    serialNo: params.serialNo,
    fileKind: 'survey_report',
  });
}

export async function deleteFileFromDrive(params: {
  fileUrl?: string;
  fileId?: string;
  fileName?: string;
  folder?: Si26FolderName;
}): Promise<boolean> {
  if (isGithubStorageActive()) {
    return githubDeleteFile(params);
  }
  const fileId = params.fileId || (params.fileUrl ? extractDriveFileId(params.fileUrl) ?? '' : '');
  const fileName = (params.fileName ?? '').trim();
  if (!fileId && !fileName && !params.fileUrl) {
    return false;
  }
  try {
    await postGasAction({
      action: 'deleteFile',
      fileId,
      fileUrl: params.fileUrl ?? '',
      fileName,
      folder: params.folder ?? '',
    });
    return true;
  } catch {
    return false;
  }
}

export async function deleteFilesFromDrive(
  targets: Array<{ fileUrl?: string; fileName?: string; folder?: Si26FolderName }>,
): Promise<void> {
  const unique = new Map<string, { fileUrl?: string; fileName?: string; folder?: Si26FolderName }>();
  for (const t of targets) {
    const id = t.fileUrl ? extractDriveFileId(t.fileUrl) : null;
    if (id) {
      unique.set(`id:${id}`, { fileUrl: t.fileUrl, fileName: t.fileName, folder: t.folder });
    } else if (t.fileUrl && isGithubRawUrl(t.fileUrl)) {
      unique.set(`gh:${t.fileUrl}`, t);
    } else if (t.fileName) {
      unique.set(`name:${t.folder ?? ''}:${t.fileName}`, t);
    }
  }
  if (unique.size === 0) return;
  await Promise.allSettled(Array.from(unique.values()).map((target) => deleteFileFromDrive(target)));
}

export async function deleteDraftItemOnDrive(params: {
  draftKey: string;
  category: 'person' | 'portrait' | 'document';
  fileName?: string;
}): Promise<void> {
  if (isGithubStorageActive()) {
    if (params.fileName) {
      await githubDeleteDraft(params.fileName);
    }
    return;
  }
  try {
    await postGasAction({
      action: 'deleteDraft',
      folder: 'draft',
      draftKey: params.draftKey,
      category: params.category,
      fileName: params.fileName ?? '',
    });
  } catch {
    // Non-blocking best-effort sync to SI-26/draft
  }
}

export async function ensureSi26Folders(): Promise<Record<string, unknown>> {
  if (isGithubStorageActive()) {
    return githubInitFolders();
  }
  return postGasAction({
    action: 'initSI26Folders',
    subfolders: SI26_DRIVE_CONFIG.subfolders,
  });
}

export async function migrateAllToSi26(): Promise<Record<string, unknown>> {
  if (isGithubStorageActive()) {
    return githubMigrateAll();
  }
  return postGasAction({
    action: 'migrateAll',
    subfolders: SI26_DRIVE_CONFIG.subfolders,
  });
}

export async function saveAppDataSnapshot(
  name: string,
  data: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const fileName = `${sanitizeFilePart(name, 'app_data')}.json`;
  if (isGithubStorageActive()) {
    return githubSaveAppData(fileName, data);
  }
  return postGasAction({
    action: 'saveAppData',
    folder: 'app data',
    fileName,
    data,
  });
}

export async function runDriveBackup(
  snapshot: Record<string, unknown>,
): Promise<{ ok: boolean; backedUpAt: string; message: string; raw?: unknown }> {
  const nowIso = new Date().toISOString();
  const stamp = nowIso.replace(/[:.]/g, '-').slice(0, 19);
  const fileName = `SI-26_backup_${stamp}.json`;
  const fullSnapshot = {
    ...snapshot,
    backedUpAt: nowIso,
    rootFolder: SI26_DRIVE_CONFIG.rootFolder,
    storage: isGithubStorageActive() ? 'github' : 'drive',
    targetEmail: SI26_DRIVE_CONFIG.targetEmail,
  };
  if (isGithubStorageActive()) {
    const res = await githubBackupAll(fileName, fullSnapshot);
    setLastBackupAt(nowIso);
    return {
      ok: true,
      backedUpAt: nowIso,
      message: `Backed up to GitHub ${SI26_DRIVE_CONFIG.rootFolder}/backup (${stamp}).`,
      raw: res,
    };
  }
  const res = await postGasAction({
    action: 'backupAll',
    folder: 'backup',
    fileName,
    snapshot: fullSnapshot,
  });
  setLastBackupAt(nowIso);
  return {
    ok: true,
    backedUpAt: nowIso,
    message: `Backed up to ${SI26_DRIVE_CONFIG.rootFolder}/backup (${stamp}).`,
    raw: res,
  };
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('Could not read file contents'));
        return;
      }
      const commaIndex = result.indexOf(',');
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(new Error('File read error'));
    reader.readAsDataURL(file);
  });
}

export function extractDriveFileId(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.hostname !== 'drive.google.com' &&
      parsed.hostname !== 'docs.google.com' &&
      parsed.hostname !== 'lh3.googleusercontent.com'
    ) {
      return null;
    }
    const idParam = parsed.searchParams.get('id');
    if (idParam && /^[A-Za-z0-9_-]{10,}$/.test(idParam)) {
      return idParam;
    }
    const match = /\/d\/([A-Za-z0-9_-]{10,})/.exec(parsed.pathname);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

export function toDriveImageUrl(rawUrl: string): string {
  if (isGithubRawUrl(rawUrl)) return rawUrl;
  const fileId = extractDriveFileId(rawUrl);
  if (!fileId) return rawUrl;
  return `https://drive.google.com/thumbnail?id=${fileId}&sz=w1200`;
}

export function toDrivePreviewUrl(rawUrl: string): string | null {
  if (isGithubRawUrl(rawUrl)) return rawUrl;
  const fileId = extractDriveFileId(rawUrl);
  if (!fileId) return null;
  return `https://drive.google.com/file/d/${fileId}/preview`;
}

export function isValidDriveShareUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) {
    return false;
  }
  if (isGithubRawUrl(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'drive.google.com' ||
        parsed.hostname === 'docs.google.com' ||
        parsed.hostname === 'github.com' ||
        parsed.hostname === 'raw.githubusercontent.com')
    );
  } catch {
    return false;
  }
}

/**
 * Ready-to-deploy Google Apps Script (Code.gs) for kalabolsheet@gmail.com.
 * Deploy as Web App -> Execute as: Me (kalabolsheet@gmail.com) -> Who has access: Anyone.
 */
export const SI26_APPS_SCRIPT_CODE = `// SI-26 Google Drive & Sheets Backend (Deploy under kalabolsheet@gmail.com)
// 1. Open script.google.com signed in as kalabolsheet@gmail.com
// 2. Paste this entire file into Code.gs
// 3. Deploy -> New deployment -> Web app -> Execute as: Me -> Who has access: Anyone
// 4. Copy the /exec Web App URL into SI-26 Admin Panel -> SI-26 Drive Storage
// 5. Optional: Run setupTwoDayBackupTrigger() once to enable automatic 2-day Drive backups.

const ROOT_FOLDER_NAME = 'SI-26';
const SUBFOLDERS = ['draft', 'app data', 'images', 'videos', 'backup'];
const TABLE_NAMES = ['Records', 'Staff', 'Institution', 'WorkNumbers'];
const DB_SHEET_NAME = 'SI-26 Database';

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function getOrCreateFolder_(parent, name) {
  const it = parent ? parent.getFoldersByName(name) : DriveApp.getFoldersByName(name);
  if (it.hasNext()) return it.next();
  return parent ? parent.createFolder(name) : DriveApp.createFolder(name);
}

function getSi26Folders_() {
  const root = getOrCreateFolder_(null, ROOT_FOLDER_NAME);
  const map = { root: root };
  SUBFOLDERS.forEach(function (name) {
    map[name] = getOrCreateFolder_(root, name);
  });
  return map;
}

function getDatabaseSpreadsheet_() {
  const folders = getSi26Folders_();
  const appData = folders['app data'];
  const existing = appData.getFilesByName(DB_SHEET_NAME);
  let ss;
  if (existing.hasNext()) {
    ss = SpreadsheetApp.open(existing.next());
  } else {
    const loose = DriveApp.getFilesByName(DB_SHEET_NAME);
    if (loose.hasNext()) {
      const f = loose.next();
      f.moveTo(appData);
      ss = SpreadsheetApp.open(f);
    } else {
      ss = SpreadsheetApp.create(DB_SHEET_NAME);
      DriveApp.getFileById(ss.getId()).moveTo(appData);
    }
  }
  TABLE_NAMES.forEach(function (name) {
    if (!ss.getSheetByName(name)) ss.insertSheet(name);
  });
  return ss;
}

function doGet() {
  try {
    const ss = getDatabaseSpreadsheet_();
    const out = {};
    TABLE_NAMES.forEach(function (name) {
      const sh = ss.getSheetByName(name);
      out[name] = sh ? sh.getDataRange().getValues() : [];
    });
    return jsonOut(out);
  } catch (err) {
    return jsonOut({ status: 'error', message: String(err) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const action = body.action || '';
    const folders = getSi26Folders_();

    if (action === 'initSI26Folders') {
      return jsonOut({
        status: 'ok',
        rootId: folders.root.getId(),
        rootUrl: folders.root.getUrl(),
        subfolders: SUBFOLDERS.reduce(function (acc, n) {
          acc[n] = folders[n].getId();
          return acc;
        }, {})
      });
    }

    if (action === 'migrateAll') {
      const appData = folders['app data'];
      const ss = getDatabaseSpreadsheet_();
      const dbFile = DriveApp.getFileById(ss.getId());
      dbFile.moveTo(appData);
      return jsonOut({
        status: 'ok',
        message: 'Database and folders ensured inside SI-26.',
        rootUrl: folders.root.getUrl()
      });
    }

    if (action === 'syncTable') {
      const ss = getDatabaseSpreadsheet_();
      const table = body.table || 'Records';
      const rows = Array.isArray(body.rows) ? body.rows : [];
      let sh = ss.getSheetByName(table);
      if (!sh) sh = ss.insertSheet(table);
      sh.clearContents();
      if (rows.length > 0 && Array.isArray(rows[0]) && rows[0].length > 0) {
        sh.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
      }
      // Keep JSON mirror inside SI-26/app data
      const mirrorName = table + '.json';
      const existing = folders['app data'].getFilesByName(mirrorName);
      const jsonBlob = Utilities.newBlob(JSON.stringify(rows), 'application/json', mirrorName);
      if (existing.hasNext()) {
        existing.next().setContent(JSON.stringify(rows));
      } else {
        folders['app data'].createFile(jsonBlob);
      }
      return jsonOut({ status: 'ok', table: table, count: rows.length });
    }

    if (action === 'uploadFile') {
      const folderName = SUBFOLDERS.indexOf(body.folder) >= 0 ? body.folder : 'images';
      const targetFolder = folders[folderName];
      const fileName = String(body.fileName || ('si26_' + Date.now()));
      const mimeType = String(body.mimeType || 'application/octet-stream');
      const bytes = Utilities.base64Decode(String(body.base64 || ''));
      const blob = Utilities.newBlob(bytes, mimeType, fileName);

      // Replace previous file with identical name inside the target folder
      const dupes = targetFolder.getFilesByName(fileName);
      while (dupes.hasNext()) {
        dupes.next().setTrashed(true);
      }
      const file = targetFolder.createFile(blob);
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      const url = 'https://drive.google.com/file/d/' + file.getId() + '/view';
      return jsonOut({
        status: 'ok',
        url: url,
        fileId: file.getId(),
        fileName: fileName,
        folder: folderName
      });
    }

    if (action === 'deleteFile') {
      let deleted = 0;
      if (body.fileId) {
        try {
          DriveApp.getFileById(String(body.fileId)).setTrashed(true);
          deleted += 1;
        } catch (ignore) {}
      }
      if (body.fileName) {
        const searchFolders = (body.folder && folders[body.folder]) ? [folders[body.folder]] : SUBFOLDERS.map(function (n) { return folders[n]; });
        searchFolders.forEach(function (f) {
          const it = f.getFilesByName(String(body.fileName));
          while (it.hasNext()) {
            it.next().setTrashed(true);
            deleted += 1;
          }
        });
      }
      return jsonOut({ status: 'ok', deleted: deleted });
    }

    if (action === 'deleteDraft') {
      const draftFolder = folders['draft'];
      if (body.fileName) {
        const it = draftFolder.getFilesByName(String(body.fileName));
        while (it.hasNext()) it.next().setTrashed(true);
      }
      return jsonOut({ status: 'ok', draftKey: body.draftKey || '' });
    }

    if (action === 'saveAppData') {
      const fileName = String(body.fileName || 'app_data.json');
      const content = JSON.stringify(body.data || {}, null, 2);
      const existing = folders['app data'].getFilesByName(fileName);
      if (existing.hasNext()) {
        existing.next().setContent(content);
      } else {
        folders['app data'].createFile(fileName, content, MimeType.PLAIN_TEXT);
      }
      return jsonOut({ status: 'ok', fileName: fileName });
    }

    if (action === 'backupAll') {
      const fileName = String(body.fileName || ('SI-26_backup_' + new Date().toISOString().slice(0, 10) + '.json'));
      const content = JSON.stringify(body.snapshot || {}, null, 2);
      const file = folders['backup'].createFile(fileName, content, MimeType.PLAIN_TEXT);
      return jsonOut({ status: 'ok', fileId: file.getId(), fileName: fileName });
    }

    return jsonOut({ status: 'error', message: 'Unknown action: ' + action });
  } catch (err) {
    return jsonOut({ status: 'error', message: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function runScheduledTwoDayBackup() {
  const folders = getSi26Folders_();
  const ss = getDatabaseSpreadsheet_();
  const data = { backedUpAt: new Date().toISOString(), tables: {} };
  TABLE_NAMES.forEach(function (name) {
    const sh = ss.getSheetByName(name);
    data.tables[name] = sh ? sh.getDataRange().getValues() : [];
  });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  folders['backup'].createFile('SI-26_auto_backup_' + stamp + '.json', JSON.stringify(data, null, 2), MimeType.PLAIN_TEXT);
}

function setupTwoDayBackupTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'runScheduledTwoDayBackup') {
      ScriptApp.deleteTrigger(t);
    }
  });
  ScriptApp.newTrigger('runScheduledTwoDayBackup').timeBased().everyDays(2).create();
}
`;
