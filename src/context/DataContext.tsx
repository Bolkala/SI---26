import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { getUnusedDraftDriveEntries } from '../assets/draftPipelineImages';
import emp01Photo from '../assets/images/emp_01_aarav_1797780142319.jpg';
import emp02Photo from '../assets/images/emp_02_ananya_1797780141632.jpg';
import emp03Photo from '../assets/images/emp_03_rohan_1797780142067.jpg';
import emp04Photo from '../assets/images/emp_04_priya_1797780143045.jpg';
import emp05Photo from '../assets/images/emp_05_vikram_1797780141911.jpg';
import emp06Photo from '../assets/images/emp_06_meera_1797780161620.jpg';
import emp07Photo from '../assets/images/emp_07_arjun_1797780160051.jpg';
import emp08Photo from '../assets/images/emp_08_kavya_1797780162168.jpg';
import emp09Photo from '../assets/images/emp_09_siddharth_1797780162545.jpg';
import emp10Photo from '../assets/images/emp_10_divya_1797780162973.jpg';
import emp11Photo from '../assets/images/emp_11_aditya_1797780181651.jpg';
import emp12Photo from '../assets/images/emp_12_sneha_1797780183579.jpg';
import emp13Photo from '../assets/images/emp_13_karthik_1797780183327.jpg';
import emp14Photo from '../assets/images/emp_14_ishita_1797780183268.jpg';
import emp15Photo from '../assets/images/emp_15_nikhil_1797780183152.jpg';
import hr1Photo from '../assets/images/hr_1_portrait_1797778493990.jpg';
import hr2Photo from '../assets/images/hr_2_portrait_1797778492342.jpg';
import hr3Photo from '../assets/images/hr_3_portrait_1797778494022.jpg';
import hr4Photo from '../assets/images/hr_4_portrait_1797778494196.jpg';
import { hashPassword, isSafeHttpUrl, verifyPassword } from '../services/authCrypto';
import {
  deleteFilesFromDrive,
  ensureSi26Folders,
  fetchAllTables,
  fileToBase64,
  isBackupDue,
  migrateAllToSi26,
  runDriveBackup,
  saveAppDataSnapshot,
  sourceToBase64,
  syncTable,
  uploadFileToDrive,
} from '../services/gasApi';
import {
  PROJECT_WORK_ROLES,
  type CreateEmployeeInput,
  type EditableProfileFields,
  type FieldRecordItem,
  type FieldRecordKind,
  type InstitutionEntry,
  type PasswordResetStatus,
  type ProjectAssignedEmployee,
  type ProjectFormInput,
  type ProjectItem,
  type ProjectNameItem,
  type ProjectStatus,
  type ProjectWorkRole,
  type Si26FolderName,
  type StaffAccount,
  type TableName,
  type TableRow,
  type UserRole,
  type WorkItem,
} from '../types';

const DEMO_ADMIN_SALT = 'si26admindemosalt';
const ACCOUNTS_STORAGE_KEY = 'si26_staff_accounts_v2';
const SEEDED_STORAGE_KEY = 'si26_staff_seeded_v4';
const DELETED_STORAGE_KEY = 'si26_staff_deleted_v1';

const PROJECTS_STORAGE_KEY = 'si26_projects_v2';
const PROJECTS_DELETED_KEY = 'si26_projects_deleted_v2';
const PROJECTS_SEEDED_KEY = 'si26_projects_seeded_v4';

const PROJECT_NAMES_STORAGE_KEY = 'si26_project_names_v1';
const PROJECT_NAMES_DELETED_KEY = 'si26_project_names_deleted_v1';
const PROJECT_NAMES_SEEDED_KEY = 'si26_project_names_seeded_v3';

const WORKS_STORAGE_KEY = 'si26_works_v1';
const WORKS_DELETED_KEY = 'si26_works_deleted_v1';
const WORKS_SEEDED_KEY = 'si26_works_seeded_v1';

const FIELD_RECORDS_STORAGE_KEY = 'si26_field_records_v1';
const FIELD_RECORDS_DELETED_KEY = 'si26_field_records_deleted_v1';

const INSTITUTION_STORAGE_KEY = 'si26_institution_entries_v1';
const INSTITUTION_DELETED_KEY = 'si26_institution_deleted_v1';

const SESSION_USER_KEY = 'si26_session_user_id_v1';
const SESSION_ADMIN_KEY = 'si26_session_admin_id_v1';

const LEGACY_ACCOUNTS_KEY = 'si26_staff_accounts_v1';

function readSessionValue(key: string): string | null {
  try {
    const val = localStorage.getItem(key);
    return val && val.trim() ? val.trim() : null;
  } catch {
    return null;
  }
}

function writeSessionValue(key: string, value: string | null): void {
  try {
    if (value && value.trim()) {
      localStorage.setItem(key, value.trim());
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // ignore storage errors
  }
}

function saveLocalWithQuotaFallback(
  key: string,
  fullRows: TableRow[],
  compactRows: TableRow[],
): void {
  try {
    localStorage.setItem(key, JSON.stringify(fullRows));
  } catch {
    try {
      // Retry without large embedded data:image strings so text data is never lost
      localStorage.setItem(key, JSON.stringify(compactRows));
    } catch {
      // ignore storage errors
    }
  }
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value : value == null ? '' : String(value);
}

function asRole(value: unknown): UserRole {
  const normalized = asString(value).trim().toLowerCase();
  if (normalized === 'admin' || normalized === 'administrator') {
    return 'admin';
  }
  if (normalized === 'hr') {
    return 'hr';
  }
  return 'employee';
}

function asResetStatus(value: unknown): PasswordResetStatus {
  if (value === 'pending' || value === 'approved' || value === 'rejected') {
    return value;
  }
  return 'none';
}

function asProjectStatus(value: unknown): ProjectStatus {
  if (
    value === 'Planned' ||
    value === 'Active' ||
    value === 'On Hold' ||
    value === 'Completed'
  ) {
    return value;
  }
  return 'Active';
}

function asProjectWorkRole(value: unknown): ProjectWorkRole {
  const raw = asString(value).trim();
  const match = PROJECT_WORK_ROLES.find((r) => r.toLowerCase() === raw.toLowerCase());
  return match ?? 'Camera';
}

function asRating(value: unknown, fallback = 4.5): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.min(5, Math.max(0, Math.round(value * 10) / 10));
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return Math.min(5, Math.max(0, Math.round(parsed * 10) / 10));
    }
  }
  return fallback;
}

function isSafeImageUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return false;
  }
  if (isSafeHttpUrl(trimmed)) {
    return true;
  }
  if (/^\/(assets|src\/assets)\/[A-Za-z0-9._/-]+\.(png|jpe?g|webp)$/i.test(trimmed)) {
    return true;
  }
  // Allow only raster base64 data URLs (never SVG)
  return /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed);
}

function parseStaffAccount(row: TableRow, index: number): StaffAccount | null {
  const username = asString(row.username ?? row.userId ?? row.id).trim();
  if (!username) {
    return null;
  }
  const now = new Date().toISOString();
  const id = asString(row.id) || `staff-${index}-${username.toLowerCase().replace(/\s+/g, '-')}`;
  const rawAvatar = asString(row.avatarUrl);
  const defaultAvatar = DEFAULT_AVATARS[id] ?? '';
  return {
    id,
    username,
    passwordHash: asString(row.passwordHash),
    role: asRole(row.role),
    fullName: asString(row.fullName ?? row.name) || username,
    email: asString(row.email),
    phone: asString(row.phone),
    employeeId: asString(row.employeeId),
    department: asString(row.department),
    designation: asString(row.designation),
    institution: asString(row.institution),
    location: asString(row.location),
    dateOfJoining: asString(row.dateOfJoining),
    dateOfBirth: asString(row.dateOfBirth),
    gender: asString(row.gender),
    bloodGroup: asString(row.bloodGroup),
    address: asString(row.address),
    emergencyContactName: asString(row.emergencyContactName),
    emergencyContactPhone: asString(row.emergencyContactPhone),
    bio: asString(row.bio),
    avatarUrl: isSafeImageUrl(rawAvatar) ? rawAvatar : defaultAvatar,
    rating: asRating(row.rating, 0),
    resetStatus: asResetStatus(row.resetStatus),
    resetRequestedAt: asString(row.resetRequestedAt),
    resetReason: asString(row.resetReason),
    resetApprovedAt: asString(row.resetApprovedAt),
    createdAt: asString(row.createdAt) || now,
    updatedAt: asString(row.updatedAt) || now,
  };
}

function accountToRow(account: StaffAccount): TableRow {
  return {
    id: account.id,
    username: account.username,
    passwordHash: account.passwordHash,
    role: account.role,
    fullName: account.fullName,
    email: account.email,
    phone: account.phone,
    employeeId: account.employeeId,
    department: account.department,
    designation: account.designation,
    institution: account.institution,
    location: account.location,
    dateOfJoining: account.dateOfJoining,
    dateOfBirth: account.dateOfBirth,
    gender: account.gender,
    bloodGroup: account.bloodGroup,
    address: account.address,
    emergencyContactName: account.emergencyContactName,
    emergencyContactPhone: account.emergencyContactPhone,
    bio: account.bio,
    // Keep external Drive/HTTP URLs synced; bundled portraits are re-applied locally on load
    avatarUrl: isSafeHttpUrl(account.avatarUrl) ? account.avatarUrl : '',
    rating: account.rating,
    resetStatus: account.resetStatus,
    resetRequestedAt: account.resetRequestedAt,
    resetReason: account.resetReason,
    resetApprovedAt: account.resetApprovedAt,
    createdAt: account.createdAt,
    updatedAt: account.updatedAt,
  };
}

function parseAssignedEmployees(value: unknown): ProjectAssignedEmployee[] {
  let list: unknown = value;
  if (typeof value === 'string') {
    try {
      list = JSON.parse(value);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(list)) {
    return [];
  }
  return list
    .map((item) => {
      if (typeof item !== 'object' || item === null) {
        return null;
      }
      const obj = item as Record<string, unknown>;
      const id = asString(obj.id).trim();
      const fullName = asString(obj.fullName ?? obj.name).trim();
      if (!id && !fullName) {
        return null;
      }
      return {
        id: id || `emp-${fullName.toLowerCase().replace(/\s+/g, '-')}`,
        fullName: fullName || id,
        username: asString(obj.username),
        employeeId: asString(obj.employeeId),
      };
    })
    .filter((item): item is ProjectAssignedEmployee => item !== null);
}

function parseProjectItem(row: TableRow): ProjectItem | null {
  if (row.recordType !== 'project') {
    return null;
  }
  const id = asString(row.id).trim();
  const title = asString(row.title).trim();
  if (!id || !title) {
    return null;
  }
  const now = new Date().toISOString();
  const rawImg = asString(row.imageUrl);
  return {
    id,
    title,
    work: asString(row.work) || 'Work 1',
    assignedRole: asProjectWorkRole(row.assignedRole),
    assignedEmployees: parseAssignedEmployees(row.assignedEmployees),
    status: asProjectStatus(row.status),
    description: asString(row.description),
    imageUrl: isSafeImageUrl(rawImg) ? rawImg : '',
    createdById: asString(row.createdById),
    createdByName: asString(row.createdByName) || 'HR',
    createdByRole: asRole(row.createdByRole),
    createdAt: asString(row.createdAt) || now,
    updatedAt: asString(row.updatedAt) || now,
  };
}

function projectToRow(project: ProjectItem): TableRow {
  return {
    recordType: 'project',
    id: project.id,
    title: project.title,
    work: project.work,
    assignedRole: project.assignedRole,
    assignedEmployees: JSON.stringify(project.assignedEmployees),
    status: project.status,
    description: project.description,
    imageUrl: project.imageUrl && isSafeHttpUrl(project.imageUrl) ? project.imageUrl : '',
    createdById: project.createdById,
    createdByName: project.createdByName,
    createdByRole: project.createdByRole,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
  };
}

function parseWorkItem(row: TableRow): WorkItem | null {
  if (row.recordType !== 'work') {
    return null;
  }
  const id = asString(row.id).trim();
  const name = asString(row.name).trim();
  if (!id || !name) {
    return null;
  }
  const rawImg = asString(row.imageUrl);
  return {
    id,
    name,
    imageUrl: isSafeImageUrl(rawImg) ? rawImg : '',
    description: asString(row.description),
    createdAt: asString(row.createdAt) || new Date().toISOString(),
  };
}

function workToRow(work: WorkItem): TableRow {
  return {
    recordType: 'work',
    id: work.id,
    name: work.name,
    imageUrl: work.imageUrl && isSafeHttpUrl(work.imageUrl) ? work.imageUrl : '',
    description: work.description ?? '',
    createdAt: work.createdAt,
  };
}

function parseProjectNameItem(row: TableRow): ProjectNameItem | null {
  if (row.recordType !== 'projectName') {
    return null;
  }
  const id = asString(row.id).trim();
  const name = asString(row.name).trim();
  if (!id || !name) {
    return null;
  }
  const rawCreatorId = asString(row.createdById).trim();
  const isLegacyDemo =
    !rawCreatorId &&
    (id === 'demo-project-name-1' || name.toLowerCase() === 'field survey batch 1');
  return {
    id,
    name,
    createdById: rawCreatorId || (isLegacyDemo ? 'demo-hr-1' : ''),
    createdByName: asString(row.createdByName).trim() || (isLegacyDemo ? 'Rajesh Malhotra' : ''),
    createdByRole: row.createdByRole
      ? asRole(row.createdByRole)
      : isLegacyDemo
        ? 'hr'
        : 'admin',
    createdAt: asString(row.createdAt) || new Date().toISOString(),
  };
}

function projectNameToRow(item: ProjectNameItem): TableRow {
  return {
    recordType: 'projectName',
    id: item.id,
    name: item.name,
    createdById: item.createdById,
    createdByName: item.createdByName,
    createdByRole: item.createdByRole,
    createdAt: item.createdAt,
  };
}

function asFieldRecordKind(value: unknown): FieldRecordKind {
  const raw = asString(value).trim().toLowerCase();
  if (raw === 'camera' || raw === 'document' || raw === 'form' || raw === 'review') {
    return raw;
  }
  return 'form';
}

function parseFieldRecord(row: TableRow): FieldRecordItem | null {
  const rt = asString(row.recordType).trim().toLowerCase();
  if (rt === 'project' || rt === 'work' || rt === 'projectname') {
    return null;
  }
  const id = asString(row.id ?? row.serialNo ?? row.Serial_No).trim();
  if (!id) {
    return null;
  }
  const now = new Date().toISOString();
  const rawPhoto = asString(row.photoUrl ?? row.imageUrl ?? row.Photo);
  const rawDocs = asString(row.docsUrl ?? row.Docs);
  const rawVideo = asString(row.videoUrl ?? row.Video);
  const formFields: Record<string, string> = {};
  if (typeof row.formFields === 'object' && row.formFields !== null && !Array.isArray(row.formFields)) {
    for (const [k, v] of Object.entries(row.formFields as Record<string, unknown>)) {
      formFields[k] = asString(v);
    }
  }
  return {
    id,
    kind: asFieldRecordKind(row.kind ?? row.recordType),
    serialNo: asString(row.serialNo ?? row.Serial_No) || id,
    title: asString(row.title ?? row.Note) || asString(row.serialNo ?? id),
    projectName: asString(row.projectName),
    workName: asString(row.workName),
    status: asString(row.status ?? row.Status) || 'Submitted',
    photoUrl: isSafeImageUrl(rawPhoto) ? rawPhoto : '',
    docsUrl: isSafeHttpUrl(rawDocs) ? rawDocs : '',
    videoUrl: isSafeHttpUrl(rawVideo) ? rawVideo : '',
    redFlag: row.redFlag === true || asString(row.Red_Flag).toLowerCase() === 'yes' || asString(row.Red_Flag).toLowerCase() === 'true',
    note: asString(row.note ?? row.Note),
    formFields,
    createdById: asString(row.createdById),
    createdByName: asString(row.createdByName) || 'Staff',
    createdAt: asString(row.createdAt) || now,
    updatedAt: asString(row.updatedAt) || now,
  };
}

function fieldRecordToRow(item: FieldRecordItem): TableRow {
  return {
    recordType: 'fieldRecord',
    kind: item.kind,
    id: item.id,
    serialNo: item.serialNo,
    title: item.title,
    projectName: item.projectName,
    workName: item.workName,
    status: item.status,
    photoUrl: isSafeHttpUrl(item.photoUrl) ? item.photoUrl : '',
    docsUrl: isSafeHttpUrl(item.docsUrl) ? item.docsUrl : '',
    videoUrl: isSafeHttpUrl(item.videoUrl) ? item.videoUrl : '',
    redFlag: item.redFlag,
    note: item.note,
    formFields: item.formFields,
    createdById: item.createdById,
    createdByName: item.createdByName,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

function parseInstitutionEntry(row: TableRow): InstitutionEntry | null {
  const id = asString(row.id ?? row.ID).trim();
  const title = asString(row.title ?? row.Title).trim();
  if (!id && !title) {
    return null;
  }
  const now = new Date().toISOString();
  const rawImage = asString(row.imageUrl ?? row.Image);
  const rawVideo = asString(row.videoUrl ?? row.Video);
  return {
    id: id || `inst-${title.toLowerCase().replace(/\s+/g, '-')}`,
    title: title || 'Institution Entry',
    details: asString(row.details ?? row.Details),
    imageUrl: isSafeImageUrl(rawImage) ? rawImage : '',
    videoUrl: isSafeHttpUrl(rawVideo) ? rawVideo : '',
    createdById: asString(row.createdById),
    createdByName: asString(row.createdByName) || 'Staff',
    createdAt: asString(row.createdAt) || now,
    updatedAt: asString(row.updatedAt) || now,
  };
}

function institutionEntryToRow(item: InstitutionEntry): TableRow {
  return {
    id: item.id,
    title: item.title,
    details: item.details,
    imageUrl: isSafeHttpUrl(item.imageUrl) ? item.imageUrl : '',
    videoUrl: isSafeHttpUrl(item.videoUrl) ? item.videoUrl : '',
    createdById: item.createdById,
    createdByName: item.createdByName,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

function readLocalFieldRecords(): FieldRecordItem[] {
  try {
    const raw = localStorage.getItem(FIELD_RECORDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) =>
        typeof item === 'object' && item !== null ? parseFieldRecord(item as TableRow) : null,
      )
      .filter((item): item is FieldRecordItem => item !== null);
  } catch {
    return [];
  }
}

function saveLocalFieldRecords(list: FieldRecordItem[]): void {
  const compact = list.map(fieldRecordToRow);
  const full = list.map((item) => ({
    ...fieldRecordToRow(item),
    photoUrl: isSafeImageUrl(item.photoUrl) ? item.photoUrl : '',
  }));
  saveLocalWithQuotaFallback(FIELD_RECORDS_STORAGE_KEY, full, compact);
}

function readLocalInstitutionEntries(): InstitutionEntry[] {
  try {
    const raw = localStorage.getItem(INSTITUTION_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) =>
        typeof item === 'object' && item !== null
          ? parseInstitutionEntry(item as TableRow)
          : null,
      )
      .filter((item): item is InstitutionEntry => item !== null);
  } catch {
    return [];
  }
}

function saveLocalInstitutionEntries(list: InstitutionEntry[]): void {
  const compact = list.map(institutionEntryToRow);
  const full = list.map((item) => ({
    ...institutionEntryToRow(item),
    imageUrl: isSafeImageUrl(item.imageUrl) ? item.imageUrl : '',
  }));
  saveLocalWithQuotaFallback(INSTITUTION_STORAGE_KEY, full, compact);
}

function mergeById<T extends { id: string; updatedAt?: string }>(
  remote: T[],
  local: T[],
  deletedIds: Set<string>,
): { merged: T[]; changed: boolean } {
  const map = new Map<string, T>();
  let changed = false;
  for (const item of remote) {
    if (!deletedIds.has(item.id)) {
      map.set(item.id, item);
    } else {
      changed = true;
    }
  }
  for (const item of local) {
    if (deletedIds.has(item.id)) continue;
    const existing = map.get(item.id);
    if (!existing) {
      map.set(item.id, item);
      changed = true;
    } else if (
      item.updatedAt &&
      (!existing.updatedAt || item.updatedAt > existing.updatedAt)
    ) {
      map.set(item.id, item);
      changed = true;
    }
  }
  return { merged: Array.from(map.values()), changed };
}

function readLocalProjectNames(): ProjectNameItem[] {
  try {
    const raw = localStorage.getItem(PROJECT_NAMES_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .map((item) =>
        typeof item === 'object' && item !== null
          ? parseProjectNameItem(item as TableRow)
          : null,
      )
      .filter((item): item is ProjectNameItem => item !== null);
  } catch {
    return [];
  }
}

function saveLocalProjectNames(list: ProjectNameItem[]): void {
  try {
    localStorage.setItem(
      PROJECT_NAMES_STORAGE_KEY,
      JSON.stringify(list.map(projectNameToRow)),
    );
  } catch {
    // ignore storage errors
  }
}

function readLocalAccounts(): StaffAccount[] {
  try {
    const raw =
      localStorage.getItem(ACCOUNTS_STORAGE_KEY) ||
      localStorage.getItem(LEGACY_ACCOUNTS_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .map((item, idx) =>
        typeof item === 'object' && item !== null
          ? parseStaffAccount(item as TableRow, idx)
          : null,
      )
      .filter((item): item is StaffAccount => item !== null);
  } catch {
    return [];
  }
}

function saveLocalAccounts(list: StaffAccount[]): void {
  const compact = list.map(accountToRow);
  const full = list.map((account) => ({
    ...accountToRow(account),
    avatarUrl: isSafeImageUrl(account.avatarUrl) ? account.avatarUrl : '',
  }));
  saveLocalWithQuotaFallback(ACCOUNTS_STORAGE_KEY, full, compact);
}

function readLocalProjects(): ProjectItem[] {
  try {
    const raw = localStorage.getItem(PROJECTS_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .map((item) =>
        typeof item === 'object' && item !== null
          ? parseProjectItem(item as TableRow)
          : null,
      )
      .filter((item): item is ProjectItem => item !== null);
  } catch {
    return [];
  }
}

function saveLocalProjects(list: ProjectItem[]): void {
  const compact = list.map(projectToRow);
  const full = list.map((project) => ({
    ...projectToRow(project),
    imageUrl: project.imageUrl && isSafeImageUrl(project.imageUrl) ? project.imageUrl : '',
  }));
  saveLocalWithQuotaFallback(PROJECTS_STORAGE_KEY, full, compact);
}

function readLocalWorks(): WorkItem[] {
  try {
    const raw = localStorage.getItem(WORKS_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .map((item) =>
        typeof item === 'object' && item !== null ? parseWorkItem(item as TableRow) : null,
      )
      .filter((item): item is WorkItem => item !== null);
  } catch {
    return [];
  }
}

function saveLocalWorks(list: WorkItem[]): void {
  const compact = list.map(workToRow);
  const full = list.map((work) => ({
    ...workToRow(work),
    imageUrl: work.imageUrl && isSafeImageUrl(work.imageUrl) ? work.imageUrl : '',
  }));
  saveLocalWithQuotaFallback(WORKS_STORAGE_KEY, full, compact);
}

function readStringSet(key: string): Set<string> {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      return new Set<string>();
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return new Set<string>();
    }
    return new Set(parsed.filter((v): v is string => typeof v === 'string'));
  } catch {
    return new Set<string>();
  }
}

function saveStringSet(key: string, values: Set<string>): void {
  try {
    localStorage.setItem(key, JSON.stringify(Array.from(values)));
  } catch {
    // ignore storage errors
  }
}

function isFlagSet(key: string): boolean {
  try {
    return localStorage.getItem(key) === 'true';
  } catch {
    return false;
  }
}

function setFlag(key: string): void {
  try {
    localStorage.setItem(key, 'true');
  } catch {
    // ignore storage errors
  }
}

function isDeletedAccount(account: StaffAccount, deletedKeys: Set<string>): boolean {
  return (
    deletedKeys.has(`id:${account.id}`) ||
    deletedKeys.has(`user:${account.username.toLowerCase()}`)
  );
}

const DEFAULT_AVATARS: Record<string, string> = {
  'demo-hr-1': hr1Photo,
  'demo-hr-2': hr2Photo,
  'demo-hr-3': hr3Photo,
  'demo-hr-4': hr4Photo,
  'demo-user-1': emp01Photo,
  'demo-user-2': emp02Photo,
  'demo-user-3': emp03Photo,
  'demo-user-4': emp04Photo,
  'demo-user-5': emp05Photo,
  'demo-user-6': emp06Photo,
  'demo-user-7': emp07Photo,
  'demo-user-8': emp08Photo,
  'demo-user-9': emp09Photo,
  'demo-user-10': emp10Photo,
  'demo-user-11': emp11Photo,
  'demo-user-12': emp12Photo,
  'demo-user-13': emp13Photo,
  'demo-user-14': emp14Photo,
  'demo-user-15': emp15Photo,
};

interface HrSeedMeta {
  id: string;
  username: string;
  employeeId: string;
  fullName: string;
  email: string;
  gender: string;
  rating: number;
  avatar: string;
}

const HR_PROFILES: HrSeedMeta[] = [
  {
    id: 'demo-hr-1',
    username: 'hr 1',
    employeeId: 'SI26-HR-101',
    fullName: 'Rajesh Malhotra',
    email: 'rajesh.malhotra@si26.local',
    gender: 'Male',
    rating: 4.8,
    avatar: hr1Photo,
  },
  {
    id: 'demo-hr-2',
    username: 'hr 2',
    employeeId: 'SI26-HR-102',
    fullName: 'Sunita Kapoor',
    email: 'sunita.kapoor@si26.local',
    gender: 'Female',
    rating: 4.7,
    avatar: hr2Photo,
  },
  {
    id: 'demo-hr-3',
    username: 'hr 3',
    employeeId: 'SI26-HR-103',
    fullName: 'Manoj Tiwari',
    email: 'manoj.tiwari@si26.local',
    gender: 'Male',
    rating: 4.6,
    avatar: hr3Photo,
  },
  {
    id: 'demo-hr-4',
    username: 'hr 4',
    employeeId: 'SI26-HR-104',
    fullName: 'Neha Saxena',
    email: 'neha.saxena@si26.local',
    gender: 'Female',
    rating: 4.9,
    avatar: hr4Photo,
  },
];

interface EmployeeSeedMeta {
  fullName: string;
  gender: 'Male' | 'Female';
  rating: number;
  avatar: string;
}

const EMPLOYEE_PROFILES: EmployeeSeedMeta[] = [
  { fullName: 'Aarav Sharma', gender: 'Male', rating: 4.8, avatar: emp01Photo },
  { fullName: 'Ananya Verma', gender: 'Female', rating: 4.6, avatar: emp02Photo },
  { fullName: 'Rohan Kulkarni', gender: 'Male', rating: 4.9, avatar: emp03Photo },
  { fullName: 'Priya Nair', gender: 'Female', rating: 4.5, avatar: emp04Photo },
  { fullName: 'Vikram Singh', gender: 'Male', rating: 4.7, avatar: emp05Photo },
  { fullName: 'Meera Iyer', gender: 'Female', rating: 4.4, avatar: emp06Photo },
  { fullName: 'Arjun Patel', gender: 'Male', rating: 4.6, avatar: emp07Photo },
  { fullName: 'Kavya Reddy', gender: 'Female', rating: 4.8, avatar: emp08Photo },
  { fullName: 'Siddharth Joshi', gender: 'Male', rating: 4.3, avatar: emp09Photo },
  { fullName: 'Divya Menon', gender: 'Female', rating: 4.7, avatar: emp10Photo },
  { fullName: 'Aditya Chatterjee', gender: 'Male', rating: 4.5, avatar: emp11Photo },
  { fullName: 'Sneha Deshmukh', gender: 'Female', rating: 4.9, avatar: emp12Photo },
  { fullName: 'Karthik Rao', gender: 'Male', rating: 4.4, avatar: emp13Photo },
  { fullName: 'Ishita Banerjee', gender: 'Female', rating: 4.6, avatar: emp14Photo },
  { fullName: 'Nikhil Gupta', gender: 'Male', rating: 4.5, avatar: emp15Photo },
];

const BLOOD_GROUPS = ['O+', 'A+', 'B+', 'AB+', 'O-', 'A-', 'B-', 'AB-'];
const EMPLOYEE_DEPARTMENTS = [
  'Field Operations',
  'Documentation',
  'Surveys',
  'Institution Relations',
  'Quality Review',
];
const EMPLOYEE_LOCATIONS = ['North Zone', 'Central Office', 'South Zone', 'East Zone', 'West Zone'];
const HR_LOCATIONS = ['Headquarters', 'Regional Hub - North', 'Regional Hub - South', 'Operations Center'];

const DEFAULT_PROJECT_BATCHES: Array<{ id: string; name: string; hrIndex: number }> = [
  { id: 'demo-project-name-1', name: 'Field Survey Batch 1', hrIndex: 0 },
  { id: 'demo-project-name-2', name: 'Coastal Census Drive', hrIndex: 0 },
  { id: 'demo-project-name-3', name: 'Metro Campus Audit', hrIndex: 1 },
  { id: 'demo-project-name-4', name: 'Heritage Records Digitization', hrIndex: 1 },
  { id: 'demo-project-name-5', name: 'Rural Health Mapping', hrIndex: 2 },
  { id: 'demo-project-name-6', name: 'District School Survey', hrIndex: 2 },
  { id: 'demo-project-name-7', name: 'Urban Infra Verification', hrIndex: 3 },
  { id: 'demo-project-name-8', name: 'Regional Archive Review', hrIndex: 3 },
];

function buildDefaultProjectNames(): ProjectNameItem[] {
  const baseMs = Date.now() - DEFAULT_PROJECT_BATCHES.length * 86_400_000;
  return DEFAULT_PROJECT_BATCHES.map((batch, idx) => {
    const hr = HR_PROFILES[batch.hrIndex];
    return {
      id: batch.id,
      name: batch.name,
      createdById: hr.id,
      createdByName: hr.fullName,
      createdByRole: 'hr',
      createdAt: new Date(baseMs + idx * 86_400_000).toISOString(),
    };
  });
}

function buildDefaultWorks(): WorkItem[] {
  const now = new Date().toISOString();
  return [1, 2, 3, 4, 5].map((num) => ({
    id: `demo-work-${num}`,
    name: `Work ${num}`,
    createdAt: now,
  }));
}

function buildEmployeeRef(oneBasedIndex: number): ProjectAssignedEmployee {
  const idx = ((oneBasedIndex - 1) % EMPLOYEE_PROFILES.length + EMPLOYEE_PROFILES.length) % EMPLOYEE_PROFILES.length;
  const profile = EMPLOYEE_PROFILES[idx];
  return {
    id: `demo-user-${idx + 1}`,
    fullName: profile.fullName,
    username: profile.fullName,
    employeeId: `SI26-EM-${201 + idx}`,
  };
}

function buildDefaultDemoProjects(): ProjectItem[] {
  const statuses: ProjectStatus[] = ['Active', 'Active', 'Planned', 'On Hold', 'Completed'];
  const notes = [
    'Primary zone verification and upload batch.',
    'Coordinate with local center supervisor before submission.',
    'Complete scanned records and double-check metadata.',
    'Prioritize pending field forms for weekly review.',
    'Final quality check before archive lock.',
    'Capture clear high-resolution photos for each unit.',
  ];
  const teamSizes = [3, 2, 4, 3, 2, 3, 4, 2, 3, 2];
  const nowMs = Date.now();

  const items: ProjectItem[] = [];
  for (let i = 0; i < 30; i += 1) {
    const batch = DEFAULT_PROJECT_BATCHES[i % DEFAULT_PROJECT_BATCHES.length];
    const hr = HR_PROFILES[batch.hrIndex];
    const work = `Work ${(i % 5) + 1}`;
    const role = PROJECT_WORK_ROLES[(i + Math.floor(i / 5)) % PROJECT_WORK_ROLES.length];
    const status = statuses[(i * 3) % statuses.length];
    const teamSize = teamSizes[i % teamSizes.length];

    const assignedEmployees: ProjectAssignedEmployee[] = [];
    const seen = new Set<number>();
    for (let m = 0; m < teamSize; m += 1) {
      const empNum = ((i * 2 + m * 3) % EMPLOYEE_PROFILES.length) + 1;
      if (!seen.has(empNum)) {
        seen.add(empNum);
        assignedEmployees.push(buildEmployeeRef(empNum));
      }
    }

    // Stagger timestamps cleanly across the past 30 days (newest first)
    const createdAt = new Date(nowMs - i * 18 * 3_600_000 - (i % 4) * 1_100_000).toISOString();
    items.push({
      id: `demo-project-${i + 1}`,
      title: batch.name,
      work,
      assignedRole: role,
      assignedEmployees,
      status,
      description: notes[i % notes.length],
      createdById: hr.id,
      createdByName: hr.fullName,
      createdByRole: 'hr',
      createdAt,
      updatedAt: createdAt,
    });
  }
  return items;
}

async function buildDefaultAdminAccount(): Promise<StaffAccount> {
  const passwordHash = await hashPassword('password', DEMO_ADMIN_SALT);
  const now = new Date().toISOString();
  return {
    id: 'demo-admin',
    username: 'admin',
    passwordHash,
    role: 'admin',
    fullName: 'Administrator',
    email: 'admin@si26.local',
    phone: '+91 90000 00001',
    employeeId: 'SI26-AD-001',
    department: 'Administration',
    designation: 'System Administrator',
    institution: 'SI - 26',
    location: 'Headquarters',
    dateOfJoining: '2024-01-01',
    dateOfBirth: '',
    gender: '',
    bloodGroup: 'O+',
    address: 'Headquarters Campus, Sector 1',
    emergencyContactName: 'Operations Desk',
    emergencyContactPhone: '+91 90000 00000',
    bio: 'Overall system administrator managing users, password reset requests, and projects.',
    avatarUrl: '',
    rating: 5,
    resetStatus: 'none',
    resetRequestedAt: '',
    resetReason: '',
    resetApprovedAt: '',
    createdAt: now,
    updatedAt: now,
  };
}

async function buildSeededAccounts(): Promise<StaffAccount[]> {
  const adminAccount = await buildDefaultAdminAccount();
  const now = new Date().toISOString();

  const hrPromises: Promise<StaffAccount>[] = HR_PROFILES.map((hr, idx) => {
    const num = idx + 1;
    return hashPassword(`password ${num}`, `si26-demo-hr-salt-${num}`).then((passwordHash) => ({
      id: hr.id,
      username: hr.username,
      passwordHash,
      role: 'hr',
      fullName: hr.fullName,
      email: hr.email,
      phone: `+91 90000 1000${num}`,
      employeeId: hr.employeeId,
      department: 'Human Resources',
      designation: num === 1 ? 'Lead HR Manager' : 'HR Manager',
      institution: 'SI - 26',
      location: HR_LOCATIONS[idx % HR_LOCATIONS.length],
      dateOfJoining: `2024-0${num}-10`,
      dateOfBirth: '',
      gender: hr.gender,
      bloodGroup: BLOOD_GROUPS[idx % BLOOD_GROUPS.length],
      address: `Regional Office ${num}`,
      emergencyContactName: 'Administration',
      emergencyContactPhone: '+91 90000 00001',
      bio: `${hr.fullName} manages team onboarding, records, and project assignments.`,
      avatarUrl: hr.avatar,
      rating: hr.rating,
      resetStatus: 'none',
      resetRequestedAt: '',
      resetReason: '',
      resetApprovedAt: '',
      createdAt: now,
      updatedAt: now,
    }));
  });

  const employeePromises: Promise<StaffAccount>[] = EMPLOYEE_PROFILES.map((emp, idx) => {
    const num = idx + 1;
    const padded = String(num).padStart(2, '0');
    const dept = EMPLOYEE_DEPARTMENTS[idx % EMPLOYEE_DEPARTMENTS.length];
    const loc = EMPLOYEE_LOCATIONS[idx % EMPLOYEE_LOCATIONS.length];
    const month = String((idx % 12) + 1).padStart(2, '0');
    const emailSlug = emp.fullName.toLowerCase().replace(/\s+/g, '.');
    const assignedHr = HR_PROFILES[idx % HR_PROFILES.length];
    return hashPassword(emp.fullName, `si26-demo-user-salt-${num}`).then((passwordHash) => ({
      id: `demo-user-${num}`,
      username: emp.fullName,
      passwordHash,
      role: 'employee',
      fullName: emp.fullName,
      email: `${emailSlug}@si26.local`,
      phone: `+91 90000 200${padded}`,
      employeeId: `SI26-EM-${201 + idx}`,
      department: dept,
      designation: 'Employee',
      institution: 'SI - 26',
      location: loc,
      dateOfJoining: `2025-${month}-01`,
      dateOfBirth: '',
      gender: emp.gender,
      bloodGroup: BLOOD_GROUPS[num % BLOOD_GROUPS.length],
      address: `${loc} Field Unit ${num}`,
      emergencyContactName: assignedHr.fullName,
      emergencyContactPhone: `+91 90000 1000${(idx % HR_PROFILES.length) + 1}`,
      bio: `${emp.fullName} works in ${dept} (${loc}).`,
      avatarUrl: emp.avatar,
      rating: emp.rating,
      resetStatus: 'none',
      resetRequestedAt: '',
      resetReason: '',
      resetApprovedAt: '',
      createdAt: now,
      updatedAt: now,
    }));
  });

  const [hrAccounts, employeeAccounts] = await Promise.all([
    Promise.all(hrPromises),
    Promise.all(employeePromises),
  ]);

  return [adminAccount, ...hrAccounts, ...employeeAccounts];
}

function enrichMissingDetails(existing: StaffAccount, seed: StaffAccount): { account: StaffAccount; enriched: boolean } {
  let enriched = false;
  const fill = (current: string, fallback: string): string => {
    if (!current && fallback) {
      enriched = true;
      return fallback;
    }
    return current;
  };

  const next: StaffAccount = {
    ...existing,
    role: seed.role === 'admin' ? 'admin' : seed.role === 'hr' ? 'hr' : existing.role,
    email: fill(existing.email, seed.email),
    phone: fill(existing.phone, seed.phone),
    employeeId: fill(existing.employeeId, seed.employeeId),
    department: fill(existing.department, seed.department),
    designation:
      !existing.designation || existing.designation === 'Staff Member'
        ? (() => {
            if (existing.designation !== seed.designation) enriched = true;
            return seed.designation;
          })()
        : existing.designation,
    institution: fill(existing.institution, seed.institution),
    location: fill(existing.location, seed.location),
    dateOfJoining: fill(existing.dateOfJoining, seed.dateOfJoining),
    bloodGroup: fill(existing.bloodGroup, seed.bloodGroup),
    address: fill(existing.address, seed.address),
    emergencyContactName: fill(existing.emergencyContactName, seed.emergencyContactName),
    emergencyContactPhone: fill(existing.emergencyContactPhone, seed.emergencyContactPhone),
    bio: fill(existing.bio, seed.bio),
    rating:
      existing.rating > 0
        ? existing.rating
        : (() => {
            if (seed.rating > 0) enriched = true;
            return seed.rating;
          })(),
  };

  return { account: next, enriched };
}

function sortAccounts(list: StaffAccount[]): StaffAccount[] {
  return [...list].sort((a, b) => {
    if (a.role === 'admin' && b.role !== 'admin') return -1;
    if (b.role === 'admin' && a.role !== 'admin') return 1;
    if (a.role === 'hr' && b.role === 'employee') return -1;
    if (b.role === 'hr' && a.role === 'employee') return 1;

    const hrA = /^hr\s+(\d+)$/i.exec(a.username);
    const hrB = /^hr\s+(\d+)$/i.exec(b.username);
    if (hrA && hrB) return Number(hrA[1]) - Number(hrB[1]);

    const userA = /^user\s+(\d+)$/i.exec(a.username);
    const userB = /^user\s+(\d+)$/i.exec(b.username);
    if (userA && userB) return Number(userA[1]) - Number(userB[1]);
    if (userA && !userB) return -1;
    if (userB && !userA) return 1;

    return (a.createdAt || '').localeCompare(b.createdAt || '');
  });
}

async function mergeAndEnsureSeeded(
  remoteList: StaffAccount[],
  localList: StaffAccount[],
  deletedKeys: Set<string>,
): Promise<{ merged: StaffAccount[]; changed: boolean }> {
  const byUsername = new Map<string, StaffAccount>();

  for (const acc of remoteList) {
    if (!isDeletedAccount(acc, deletedKeys)) {
      byUsername.set(acc.username.toLowerCase(), acc);
    }
  }

  let changed = false;

  for (const acc of localList) {
    if (isDeletedAccount(acc, deletedKeys)) {
      continue;
    }
    const key = acc.username.toLowerCase();
    const existing = byUsername.get(key);
    if (!existing) {
      byUsername.set(key, acc);
      changed = true;
    } else if ((acc.updatedAt || '') > (existing.updatedAt || '')) {
      byUsername.set(key, acc);
      changed = true;
    }
  }

  const seededBefore = isFlagSet(SEEDED_STORAGE_KEY);
  const seeds = await buildSeededAccounts();

  for (const seed of seeds) {
    if (isDeletedAccount(seed, deletedKeys)) {
      continue;
    }
    const seedKey = seed.username.toLowerCase();
    // Match by id first so legacy "user 1" -> "Aarav Sharma" migrates in-place without duplicating
    const existingEntry = Array.from(byUsername.entries()).find(
      ([k, acc]) => acc.id === seed.id || k === seedKey,
    );

    if (!existingEntry) {
      byUsername.set(seedKey, seed);
      changed = true;
    } else if (!seededBefore) {
      const [oldKey, existing] = existingEntry;
      const isLegacyEmployee =
        seed.role === 'employee' && /^user\s+\d+$/i.test(existing.username.trim());
      const isLegacyHr =
        seed.role === 'hr' && /^hr\s+\d+$/i.test(existing.fullName.trim());

      if (isLegacyEmployee) {
        byUsername.delete(oldKey);
        byUsername.set(seedKey, {
          ...existing,
          username: seed.username,
          fullName: seed.fullName,
          employeeId: seed.employeeId,
          email: seed.email,
          gender: seed.gender,
          bio: seed.bio,
          emergencyContactName: seed.emergencyContactName,
          passwordHash: seed.passwordHash,
          avatarUrl: isSafeHttpUrl(existing.avatarUrl) ? existing.avatarUrl : seed.avatarUrl,
          rating: existing.rating > 0 ? existing.rating : seed.rating,
          updatedAt: new Date().toISOString(),
        });
        changed = true;
      } else if (isLegacyHr) {
        byUsername.set(oldKey, {
          ...existing,
          fullName: seed.fullName,
          employeeId: seed.employeeId,
          email: seed.email,
          gender: seed.gender,
          bio: seed.bio,
          avatarUrl: isSafeHttpUrl(existing.avatarUrl) ? existing.avatarUrl : seed.avatarUrl,
          rating: existing.rating > 0 ? existing.rating : seed.rating,
          updatedAt: new Date().toISOString(),
        });
        changed = true;
      } else {
        const { account, enriched } = enrichMissingDetails(existing, seed);
        let updated = enriched;
        // Upgrade old AD-0001 / HR-000x / EMP-000x IDs to professional SI26-* format
        if (/^(AD|HR|EMP)-\d+$/i.test((account.employeeId || '').trim())) {
          account.employeeId = seed.employeeId;
          updated = true;
        }
        if (
          (seed.role === 'hr' || seed.role === 'employee') &&
          !isSafeImageUrl(account.avatarUrl) &&
          seed.avatarUrl
        ) {
          account.avatarUrl = seed.avatarUrl;
        }
        if (updated) {
          byUsername.set(oldKey, account);
          changed = true;
        }
      }
    }
  }

  if (!seededBefore) {
    setFlag(SEEDED_STORAGE_KEY);
    changed = true;
  }

  return { merged: sortAccounts(Array.from(byUsername.values())), changed };
}

function mergeProjects(
  remoteRecords: TableRow[],
  localProjects: ProjectItem[],
  deletedProjectIds: Set<string>,
): { merged: ProjectItem[]; changed: boolean } {
  const byId = new Map<string, ProjectItem>();

  for (const row of remoteRecords) {
    const proj = parseProjectItem(row);
    if (proj && !deletedProjectIds.has(proj.id)) {
      byId.set(proj.id, proj);
    }
  }

  let changed = false;

  for (const proj of localProjects) {
    if (deletedProjectIds.has(proj.id)) {
      continue;
    }
    const existing = byId.get(proj.id);
    if (!existing || (proj.updatedAt || '') > (existing.updatedAt || '')) {
      byId.set(proj.id, proj);
      changed = true;
    }
  }

  if (!isFlagSet(PROJECTS_SEEDED_KEY)) {
    const defaults = buildDefaultDemoProjects();
    for (const demo of defaults) {
      if (deletedProjectIds.has(demo.id)) {
        continue;
      }
      const existing = byId.get(demo.id);
      const isLegacyDemo1 =
        existing &&
        demo.id === 'demo-project-1' &&
        (existing.createdByName === 'HR 1' ||
          existing.assignedEmployees.some((e) => /^user\s+\d+$/i.test(e.fullName)));
      if (!existing || isLegacyDemo1) {
        byId.set(demo.id, demo);
        changed = true;
      }
    }
    setFlag(PROJECTS_SEEDED_KEY);
  }

  const merged = Array.from(byId.values()).sort((a, b) =>
    (b.createdAt || '').localeCompare(a.createdAt || ''),
  );
  return { merged, changed };
}

function mergeWorks(
  remoteRecords: TableRow[],
  localWorks: WorkItem[],
  deletedWorkIds: Set<string>,
): { merged: WorkItem[]; changed: boolean } {
  const byId = new Map<string, WorkItem>();

  for (const row of remoteRecords) {
    const work = parseWorkItem(row);
    if (work && !deletedWorkIds.has(work.id)) {
      byId.set(work.id, work);
    }
  }

  for (const work of localWorks) {
    if (!deletedWorkIds.has(work.id) && !byId.has(work.id)) {
      byId.set(work.id, work);
    }
  }

  let changed = false;
  if (!isFlagSet(WORKS_SEEDED_KEY)) {
    const defaults = buildDefaultWorks();
    for (const item of defaults) {
      if (!byId.has(item.id) && !deletedWorkIds.has(item.id)) {
        byId.set(item.id, item);
        changed = true;
      }
    }
    setFlag(WORKS_SEEDED_KEY);
  }

  return { merged: Array.from(byId.values()), changed };
}

function mergeProjectNames(
  remoteRecords: TableRow[],
  localNames: ProjectNameItem[],
  deletedIds: Set<string>,
  existingProjects: ProjectItem[],
): { merged: ProjectNameItem[]; changed: boolean } {
  const byId = new Map<string, ProjectNameItem>();
  const seenNames = new Set<string>();

  for (const row of remoteRecords) {
    const item = parseProjectNameItem(row);
    if (item && !deletedIds.has(item.id)) {
      byId.set(item.id, item);
      seenNames.add(item.name.toLowerCase());
    }
  }

  for (const item of localNames) {
    if (!deletedIds.has(item.id) && !byId.has(item.id)) {
      byId.set(item.id, item);
      seenNames.add(item.name.toLowerCase());
    }
  }

  let changed = false;

  // Backfill missing ownership on legacy ProjectNameItem entries using matching projects
  for (const item of Array.from(byId.values())) {
    if (!item.createdById) {
      const matchedProj = existingProjects.find(
        (proj) => proj.title.trim().toLowerCase() === item.name.trim().toLowerCase(),
      );
      if (matchedProj && matchedProj.createdById) {
        byId.set(item.id, {
          ...item,
          createdById: matchedProj.createdById,
          createdByName: matchedProj.createdByName || 'HR',
          createdByRole: matchedProj.createdByRole || 'hr',
        });
        changed = true;
      } else {
        byId.set(item.id, {
          ...item,
          createdById: 'demo-admin',
          createdByName: 'Administrator',
          createdByRole: 'admin',
        });
        changed = true;
      }
    }
  }

  if (!isFlagSet(PROJECT_NAMES_SEEDED_KEY)) {
    for (const def of buildDefaultProjectNames()) {
      if (deletedIds.has(def.id)) {
        continue;
      }
      const existing = byId.get(def.id);
      if (!existing && !seenNames.has(def.name.toLowerCase())) {
        byId.set(def.id, def);
        seenNames.add(def.name.toLowerCase());
        changed = true;
      } else if (existing && /^hr\s+\d+$/i.test(existing.createdByName.trim())) {
        byId.set(def.id, {
          ...existing,
          createdById: def.createdById,
          createdByName: def.createdByName,
          createdByRole: def.createdByRole,
        });
        changed = true;
      }
    }
    for (const proj of existingProjects) {
      const clean = proj.title.trim();
      const key = clean.toLowerCase();
      if (clean && !seenNames.has(key)) {
        const autoId = `pname-${key.replace(/[^a-z0-9]+/g, '-')}`;
        if (!deletedIds.has(autoId)) {
          byId.set(autoId, {
            id: autoId,
            name: clean,
            createdById: proj.createdById || 'demo-admin',
            createdByName: proj.createdByName || 'Administrator',
            createdByRole: proj.createdByRole || 'admin',
            createdAt: proj.createdAt || new Date().toISOString(),
          });
          seenNames.add(key);
          changed = true;
        }
      }
    }
    setFlag(PROJECT_NAMES_SEEDED_KEY);
  }

  // Sort oldest -> newest so the last item is always the most recently added project name
  const merged = Array.from(byId.values()).sort((a, b) =>
    (a.createdAt || '').localeCompare(b.createdAt || ''),
  );
  return { merged, changed };
}

export interface ActionResult {
  ok: boolean;
  message: string;
}

export interface RegisterInput {
  fullName: string;
  username: string;
  email: string;
  phone: string;
  department: string;
  password: string;
}

export interface ResetCheckResult {
  found: boolean;
  status: PasswordResetStatus;
  username?: string;
  reason?: string;
}

interface DataContextValue {
  records: TableRow[];
  staff: TableRow[];
  institution: TableRow[];
  accounts: StaffAccount[];
  projects: ProjectItem[];
  projectNames: ProjectNameItem[];
  workList: WorkItem[];
  fieldRecords: FieldRecordItem[];
  institutionEntries: InstitutionEntry[];
  currentUser: StaffAccount | null;
  isImpersonating: boolean;
  impersonatedByAdminName: string | null;
  isLoading: boolean;
  error: string | null;
  refreshAll: () => Promise<void>;
  syncAllToCloud: () => Promise<ActionResult>;
  runSi26BackupNow: () => Promise<ActionResult>;
  syncDraftsToDriveNow: () => Promise<void>;
  updateTable: (table: TableName, rows: TableRow[]) => Promise<void>;
  uploadFile: (
    file: File,
    options?: {
      folder?: Si26FolderName;
      personName?: string;
      serialNo?: string;
      fileKind?: string;
      fileName?: string;
    },
  ) => Promise<string>;
  login: (identifier: string, password: string) => Promise<ActionResult>;
  register: (input: RegisterInput) => Promise<ActionResult>;
  logout: () => void;
  switchToUser: (targetId: string) => ActionResult;
  returnToAdmin: () => void;
  checkResetStatus: (identifier: string) => ResetCheckResult;
  requestPasswordReset: (identifier: string, reason: string) => Promise<ActionResult>;
  completePasswordReset: (identifier: string, newPassword: string) => Promise<ActionResult>;
  decidePasswordReset: (targetId: string, approve: boolean) => Promise<ActionResult>;
  deleteUser: (targetId: string) => Promise<ActionResult>;
  updateProfile: (fields: EditableProfileFields) => Promise<ActionResult>;
  updateUserRating: (targetId: string, rating: number) => Promise<ActionResult>;
  changeOwnPassword: (currentPassword: string, newPassword: string) => Promise<ActionResult>;
  addEmployee: (input: CreateEmployeeInput) => Promise<ActionResult>;
  createProject: (input: ProjectFormInput) => Promise<ActionResult>;
  updateProject: (projectId: string, input: ProjectFormInput) => Promise<ActionResult>;
  deleteProject: (projectId: string) => Promise<ActionResult>;
  removeEmployeeFromProject: (projectId: string, employeeId: string) => Promise<ActionResult>;
  addWorkItem: (
    name: string,
    options?: { imageUrl?: string; description?: string },
  ) => Promise<ActionResult>;
  deleteWorkItem: (workId: string) => Promise<ActionResult>;
  addProjectName: (name: string) => Promise<ActionResult>;
  deleteProjectName: (projectNameId: string) => Promise<ActionResult>;
  saveFieldRecord: (input: Omit<FieldRecordItem, 'id' | 'createdById' | 'createdByName' | 'createdAt' | 'updatedAt'>) => Promise<ActionResult>;
  updateFieldRecord: (id: string, patch: Partial<Pick<FieldRecordItem, 'status' | 'redFlag' | 'note' | 'title' | 'photoUrl' | 'docsUrl' | 'videoUrl'>>) => Promise<ActionResult>;
  updateFieldRecordBySerial: (serialNo: string, patch: Partial<Pick<FieldRecordItem, 'status' | 'redFlag' | 'note' | 'title' | 'photoUrl' | 'docsUrl' | 'videoUrl'>>) => Promise<void>;
  deleteFieldRecord: (id: string) => Promise<ActionResult>;
  saveInstitutionEntry: (input: Omit<InstitutionEntry, 'id' | 'createdById' | 'createdByName' | 'createdAt' | 'updatedAt'>) => Promise<ActionResult>;
  deleteInstitutionEntry: (id: string) => Promise<ActionResult>;
  deleteMediaSources: (targets: {
    fieldRecordIds?: string[];
    institutionIds?: string[];
    projectIds?: string[];
    workIds?: string[];
  }) => Promise<{ ok: boolean; skippedProtected: number; message: string }>;
}

const DataContext = createContext<DataContextValue | null>(null);

function findAccount(accounts: StaffAccount[], identifier: string): StaffAccount | undefined {
  const needle = identifier.trim().toLowerCase();
  if (!needle) {
    return undefined;
  }
  return accounts.find(
    (acc) =>
      acc.username.toLowerCase() === needle ||
      (acc.employeeId && acc.employeeId.toLowerCase() === needle) ||
      (acc.email && acc.email.toLowerCase() === needle),
  );
}

export function DataProvider({ children }: { children: ReactNode }) {
  const [records, setRecords] = useState<TableRow[]>([]);
  const [staff, setStaff] = useState<TableRow[]>([]);
  const [institution, setInstitution] = useState<TableRow[]>([]);
  const [accounts, setAccounts] = useState<StaffAccount[]>(() => readLocalAccounts());
  const [projects, setProjects] = useState<ProjectItem[]>(() => readLocalProjects());
  const [projectNames, setProjectNames] = useState<ProjectNameItem[]>(() =>
    readLocalProjectNames(),
  );
  const [workList, setWorkList] = useState<WorkItem[]>(() => readLocalWorks());
  const [fieldRecords, setFieldRecords] = useState<FieldRecordItem[]>(() =>
    readLocalFieldRecords(),
  );
  const [institutionEntries, setInstitutionEntries] = useState<InstitutionEntry[]>(() =>
    readLocalInstitutionEntries(),
  );
  const [currentUserId, setCurrentUserIdState] = useState<string | null>(() =>
    readSessionValue(SESSION_USER_KEY),
  );
  const [impersonatingAdminId, setImpersonatingAdminIdState] = useState<string | null>(() =>
    readSessionValue(SESSION_ADMIN_KEY),
  );
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const draftSeedInFlightRef = useRef(false);
  const appDataSyncReadyRef = useRef(false);
  const appDataSyncTimerRef = useRef<number | null>(null);

  const setCurrentUserId = useCallback((id: string | null) => {
    setCurrentUserIdState(id);
    writeSessionValue(SESSION_USER_KEY, id);
  }, []);

  const setImpersonatingAdminId = useCallback((id: string | null) => {
    setImpersonatingAdminIdState(id);
    writeSessionValue(SESSION_ADMIN_KEY, id);
  }, []);

  const persistAccounts = useCallback(async (nextAccounts: StaffAccount[]): Promise<boolean> => {
    const sorted = sortAccounts(nextAccounts);
    const nextRows = sorted.map(accountToRow);
    setAccounts(sorted);
    setStaff(nextRows);
    saveLocalAccounts(sorted);
    try {
      await syncTable('Staff', nextRows);
      return true;
    } catch {
      return false;
    }
  }, []);

  const persistRecordsSlice = useCallback(
    async (
      nextProjects: ProjectItem[],
      nextWorks: WorkItem[],
      nextProjectNames: ProjectNameItem[],
      overrideFieldRecords?: FieldRecordItem[],
    ): Promise<boolean> => {
      const activeFieldRecords = overrideFieldRecords ?? fieldRecords;
      setProjects(nextProjects);
      setWorkList(nextWorks);
      setProjectNames(nextProjectNames);
      if (overrideFieldRecords) {
        setFieldRecords(overrideFieldRecords);
        saveLocalFieldRecords(overrideFieldRecords);
      }
      saveLocalProjects(nextProjects);
      saveLocalWorks(nextWorks);
      saveLocalProjectNames(nextProjectNames);
      const nextRecords = [
        ...activeFieldRecords.map(fieldRecordToRow),
        ...nextProjects.map(projectToRow),
        ...nextWorks.map(workToRow),
        ...nextProjectNames.map(projectNameToRow),
      ];
      setRecords(nextRecords);
      try {
        await Promise.all([
          syncTable('Records', nextRecords),
          syncTable(
            'WorkNumbers',
            nextWorks.map((w) => ({ Work_No: w.name })),
          ),
        ]);
        return true;
      } catch {
        return false;
      }
    },
    [fieldRecords],
  );

  const persistInstitutionSlice = useCallback(
    async (nextEntries: InstitutionEntry[]): Promise<boolean> => {
      setInstitutionEntries(nextEntries);
      saveLocalInstitutionEntries(nextEntries);
      const nextRows = nextEntries.map(institutionEntryToRow);
      setInstitution(nextRows);
      try {
        await syncTable('Institution', nextRows);
        return true;
      } catch {
        return false;
      }
    },
    [],
  );

  const refreshAll = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    const localList = readLocalAccounts();
    const deletedKeys = readStringSet(DELETED_STORAGE_KEY);
    const localProjects = readLocalProjects();
    const deletedProjectIds = readStringSet(PROJECTS_DELETED_KEY);
    const localWorks = readLocalWorks();
    const deletedWorkIds = readStringSet(WORKS_DELETED_KEY);
    const localProjectNames = readLocalProjectNames();
    const deletedProjectNameIds = readStringSet(PROJECT_NAMES_DELETED_KEY);
    const localFieldRecords = readLocalFieldRecords();
    const deletedFieldRecordIds = readStringSet(FIELD_RECORDS_DELETED_KEY);
    const localInstitution = readLocalInstitutionEntries();
    const deletedInstitutionIds = readStringSet(INSTITUTION_DELETED_KEY);

    try {
      const data = await fetchAllTables();

      // Re-read latest local state AFTER network fetch so in-flight user edits are never wiped
      const latestLocalList = readLocalAccounts();
      const latestDeletedKeys = readStringSet(DELETED_STORAGE_KEY);
      const latestLocalProjects = readLocalProjects();
      const latestDeletedProjectIds = readStringSet(PROJECTS_DELETED_KEY);
      const latestLocalWorks = readLocalWorks();
      const latestDeletedWorkIds = readStringSet(WORKS_DELETED_KEY);
      const latestLocalProjectNames = readLocalProjectNames();
      const latestDeletedProjectNameIds = readStringSet(PROJECT_NAMES_DELETED_KEY);
      const latestLocalFieldRecords = readLocalFieldRecords();
      const latestDeletedFieldRecordIds = readStringSet(FIELD_RECORDS_DELETED_KEY);
      const latestLocalInstitution = readLocalInstitutionEntries();
      const latestDeletedInstitutionIds = readStringSet(INSTITUTION_DELETED_KEY);

      const { merged: mergedProjects, changed: projectsChanged } = mergeProjects(
        data.Records,
        latestLocalProjects,
        latestDeletedProjectIds,
      );
      const { merged: mergedWorks, changed: worksChanged } = mergeWorks(
        data.Records,
        latestLocalWorks,
        latestDeletedWorkIds,
      );
      const { merged: mergedProjectNames, changed: projectNamesChanged } = mergeProjectNames(
        data.Records,
        latestLocalProjectNames,
        latestDeletedProjectNameIds,
        mergedProjects,
      );
      const remoteFieldRecords = data.Records.map(parseFieldRecord).filter(
        (item): item is FieldRecordItem => item !== null,
      );
      const { merged: mergedFieldRecords, changed: fieldRecordsChanged } = mergeById(
        remoteFieldRecords,
        latestLocalFieldRecords,
        latestDeletedFieldRecordIds,
      );
      const remoteInstitution = data.Institution.map(parseInstitutionEntry).filter(
        (item): item is InstitutionEntry => item !== null,
      );
      const { merged: mergedInstitution, changed: institutionChanged } = mergeById(
        remoteInstitution,
        latestLocalInstitution,
        latestDeletedInstitutionIds,
      );

      setProjects(mergedProjects);
      setWorkList(mergedWorks);
      setProjectNames(mergedProjectNames);
      setFieldRecords(mergedFieldRecords);
      setInstitutionEntries(mergedInstitution);
      setInstitution(mergedInstitution.map(institutionEntryToRow));
      saveLocalProjects(mergedProjects);
      saveLocalWorks(mergedWorks);
      saveLocalProjectNames(mergedProjectNames);
      saveLocalFieldRecords(mergedFieldRecords);
      saveLocalInstitutionEntries(mergedInstitution);

      const combinedRecords = [
        ...mergedFieldRecords.map(fieldRecordToRow),
        ...mergedProjects.map(projectToRow),
        ...mergedWorks.map(workToRow),
        ...mergedProjectNames.map(projectNameToRow),
      ];
      setRecords(combinedRecords);

      const remoteParsed = data.Staff.map((row, idx) => parseStaffAccount(row, idx)).filter(
        (item): item is StaffAccount => item !== null,
      );
      const { merged, changed: accountsChanged } = await mergeAndEnsureSeeded(
        remoteParsed,
        latestLocalList,
        latestDeletedKeys,
      );
      setAccounts(merged);
      setStaff(merged.map(accountToRow));
      saveLocalAccounts(merged);

      // Push any missing/updated rows straight to the live Google Sheet
      const syncTasks: Promise<unknown>[] = [];
      if (accountsChanged || data.Staff.length === 0) {
        syncTasks.push(syncTable('Staff', merged.map(accountToRow)));
      }
      if (
        projectsChanged ||
        worksChanged ||
        projectNamesChanged ||
        fieldRecordsChanged ||
        data.Records.length === 0
      ) {
        syncTasks.push(syncTable('Records', combinedRecords));
      }
      if (worksChanged || data.WorkNumbers.length === 0) {
        syncTasks.push(
          syncTable(
            'WorkNumbers',
            mergedWorks.map((w) => ({ Work_No: w.name })),
          ),
        );
      }
      if (institutionChanged) {
        syncTasks.push(syncTable('Institution', mergedInstitution.map(institutionEntryToRow)));
      }
      if (syncTasks.length > 0) {
        await Promise.allSettled(syncTasks);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load data');
      const { merged } = await mergeAndEnsureSeeded([], localList, deletedKeys);
      setAccounts(merged);
      setStaff(merged.map(accountToRow));
      saveLocalAccounts(merged);

      const { merged: mergedProjects } = mergeProjects([], localProjects, deletedProjectIds);
      const { merged: mergedWorks } = mergeWorks([], localWorks, deletedWorkIds);
      const { merged: mergedProjectNames } = mergeProjectNames(
        [],
        localProjectNames,
        deletedProjectNameIds,
        mergedProjects,
      );
      setProjects(mergedProjects);
      setWorkList(mergedWorks);
      setProjectNames(mergedProjectNames);
      setFieldRecords(localFieldRecords);
      setInstitutionEntries(localInstitution);
      saveLocalProjects(mergedProjects);
      saveLocalWorks(mergedWorks);
      saveLocalProjectNames(mergedProjectNames);
      saveLocalFieldRecords(localFieldRecords);
      saveLocalInstitutionEntries(localInstitution);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const currentUser = useMemo(
    () => (currentUserId ? accounts.find((acc) => acc.id === currentUserId) ?? null : null),
    [accounts, currentUserId],
  );

  const impersonatingAdmin = useMemo(
    () =>
      impersonatingAdminId
        ? accounts.find((acc) => acc.id === impersonatingAdminId) ?? null
        : null,
    [accounts, impersonatingAdminId],
  );

  const updateTable = useCallback(async (table: TableName, rows: TableRow[]) => {
    if (table === 'Records') {
      setRecords(rows);
      const { merged: mergedProjects } = mergeProjects(
        rows,
        readLocalProjects(),
        readStringSet(PROJECTS_DELETED_KEY),
      );
      const { merged: mergedWorks } = mergeWorks(
        rows,
        readLocalWorks(),
        readStringSet(WORKS_DELETED_KEY),
      );
      const { merged: mergedProjectNames } = mergeProjectNames(
        rows,
        readLocalProjectNames(),
        readStringSet(PROJECT_NAMES_DELETED_KEY),
        mergedProjects,
      );
      setProjects(mergedProjects);
      setWorkList(mergedWorks);
      setProjectNames(mergedProjectNames);
      saveLocalProjects(mergedProjects);
      saveLocalWorks(mergedWorks);
      saveLocalProjectNames(mergedProjectNames);
    } else if (table === 'Staff') {
      setStaff(rows);
      const parsed = rows
        .map((row, idx) => parseStaffAccount(row, idx))
        .filter((item): item is StaffAccount => item !== null);
      const { merged } = await mergeAndEnsureSeeded(
        parsed,
        readLocalAccounts(),
        readStringSet(DELETED_STORAGE_KEY),
      );
      setAccounts(merged);
      saveLocalAccounts(merged);
    } else {
      setInstitution(rows);
    }
    await syncTable(table, rows);
  }, []);

  const uploadFile = useCallback(
    async (
      file: File,
      options?: {
        folder?: Si26FolderName;
        personName?: string;
        serialNo?: string;
        fileKind?: string;
        fileName?: string;
      },
    ): Promise<string> => {
      const base64 = await fileToBase64(file);
      const isVideo = (file.type || '').startsWith('video/');
      const { url } = await uploadFileToDrive({
        base64,
        mimeType: file.type || 'application/octet-stream',
        fileName: options?.fileName || file.name,
        folder: options?.folder ?? (isVideo ? 'videos' : 'images'),
        personName: options?.personName,
        serialNo: options?.serialNo,
        fileKind: options?.fileKind,
      });
      return url;
    },
    [],
  );

  const login = useCallback(
    async (identifier: string, password: string): Promise<ActionResult> => {
      const cleanId = identifier.trim();
      if (!cleanId || !password) {
        return { ok: false, message: 'Enter your user ID and password.' };
      }

      let pool = accounts;
      if (pool.length === 0) {
        const { merged } = await mergeAndEnsureSeeded(
          [],
          readLocalAccounts(),
          readStringSet(DELETED_STORAGE_KEY),
        );
        pool = merged;
        setAccounts(merged);
        setStaff(merged.map(accountToRow));
        saveLocalAccounts(merged);
      }

      const matched = findAccount(pool, cleanId);
      if (!matched) {
        return { ok: false, message: 'Account not found. Check your user ID or register.' };
      }

      const valid = await verifyPassword(password, matched.passwordHash);
      if (!valid) {
        return { ok: false, message: 'Incorrect password.' };
      }

      setImpersonatingAdminId(null);
      setCurrentUserId(matched.id);
      return { ok: true, message: 'Signed in.' };
    },
    [accounts],
  );

  const register = useCallback(
    async (input: RegisterInput): Promise<ActionResult> => {
      const username = input.username.trim();
      const fullName = input.fullName.trim();
      const email = input.email.trim().toLowerCase();
      const phone = input.phone.trim();
      const department = input.department.trim();

      if (!fullName || !username || !input.password) {
        return { ok: false, message: 'Full name, user ID, and password are required.' };
      }
      if (username.length < 3) {
        return { ok: false, message: 'User ID must be at least 3 characters.' };
      }
      if (input.password.length < 6) {
        return { ok: false, message: 'Password must be at least 6 characters.' };
      }

      const { merged: pool } = await mergeAndEnsureSeeded(
        accounts,
        readLocalAccounts(),
        readStringSet(DELETED_STORAGE_KEY),
      );

      const duplicateUser = pool.some(
        (acc) => acc.username.toLowerCase() === username.toLowerCase(),
      );
      if (duplicateUser) {
        return { ok: false, message: 'That user ID is already taken.' };
      }
      if (email) {
        const duplicateEmail = pool.some(
          (acc) => acc.email && acc.email.toLowerCase() === email,
        );
        if (duplicateEmail) {
          return { ok: false, message: 'That email address is already registered.' };
        }
      }

      const deletedKeys = readStringSet(DELETED_STORAGE_KEY);
      deletedKeys.delete(`user:${username.toLowerCase()}`);
      saveStringSet(DELETED_STORAGE_KEY, deletedKeys);

      const now = new Date().toISOString();
      const passwordHash = await hashPassword(input.password);
      const newAccount: StaffAccount = {
        id: `emp-${Date.now()}`,
        username,
        passwordHash,
        role: 'employee',
        fullName,
        email,
        phone,
        employeeId: '',
        department,
        designation: 'Employee',
        institution: 'SI - 26',
        location: '',
        dateOfJoining: now.slice(0, 10),
        dateOfBirth: '',
        gender: '',
        bloodGroup: '',
        address: '',
        emergencyContactName: '',
        emergencyContactPhone: '',
        bio: '',
        avatarUrl: '',
        rating: 4.5,
        resetStatus: 'none',
        resetRequestedAt: '',
        resetReason: '',
        resetApprovedAt: '',
        createdAt: now,
        updatedAt: now,
      };

      const nextAccounts = [...pool, newAccount];
      const synced = await persistAccounts(nextAccounts);
      setImpersonatingAdminId(null);
      setCurrentUserId(newAccount.id);
      return {
        ok: true,
        message: synced
          ? 'Account created and saved.'
          : 'Account created locally. Remote sync will retry on refresh.',
      };
    },
    [accounts, persistAccounts],
  );

  const logout = useCallback(() => {
    setImpersonatingAdminId(null);
    setCurrentUserId(null);
  }, []);

  const switchToUser = useCallback(
    (targetId: string): ActionResult => {
      const actingAsAdmin =
        currentUser?.role === 'admin' || impersonatingAdmin?.role === 'admin';
      if (!actingAsAdmin) {
        return { ok: false, message: 'Only administrators can switch accounts.' };
      }
      const target = accounts.find((acc) => acc.id === targetId);
      if (!target) {
        return { ok: false, message: 'User account not found.' };
      }
      if (currentUser && target.id === currentUser.id) {
        return { ok: true, message: 'Already viewing this account.' };
      }

      const originAdminId = impersonatingAdminId ?? currentUser?.id ?? null;
      if (target.id === originAdminId) {
        setImpersonatingAdminId(null);
      } else {
        setImpersonatingAdminId(originAdminId);
      }
      setCurrentUserId(target.id);
      return { ok: true, message: `Switched to ${target.fullName}.` };
    },
    [accounts, currentUser, impersonatingAdmin, impersonatingAdminId],
  );

  const returnToAdmin = useCallback(() => {
    if (!impersonatingAdminId) {
      return;
    }
    setCurrentUserId(impersonatingAdminId);
    setImpersonatingAdminId(null);
  }, [impersonatingAdminId]);

  const checkResetStatus = useCallback(
    (identifier: string): ResetCheckResult => {
      const matched = findAccount(accounts, identifier);
      if (!matched) {
        return { found: false, status: 'none' };
      }
      return {
        found: true,
        status: matched.resetStatus,
        username: matched.username,
        reason: matched.resetReason,
      };
    },
    [accounts],
  );

  const requestPasswordReset = useCallback(
    async (identifier: string, reason: string): Promise<ActionResult> => {
      const cleanId = identifier.trim();
      if (!cleanId) {
        return { ok: false, message: 'Enter your user ID or email.' };
      }

      const matched = findAccount(accounts, cleanId);
      if (!matched) {
        return { ok: false, message: 'No account found with that user ID or email.' };
      }
      if (matched.resetStatus === 'approved') {
        return { ok: true, message: 'Your request is approved. Create your new password below.' };
      }

      const now = new Date().toISOString();
      const nextAccounts = accounts.map((acc) =>
        acc.id === matched.id
          ? {
              ...acc,
              resetStatus: 'pending' as PasswordResetStatus,
              resetRequestedAt: now,
              resetReason: reason.trim(),
              resetApprovedAt: '',
              updatedAt: now,
            }
          : acc,
      );

      const synced = await persistAccounts(nextAccounts);
      return {
        ok: true,
        message: synced
          ? 'Password reset request sent to admin for approval.'
          : 'Request saved. Remote sync will retry when the backend responds.',
      };
    },
    [accounts, persistAccounts],
  );

  const completePasswordReset = useCallback(
    async (identifier: string, newPassword: string): Promise<ActionResult> => {
      if (newPassword.length < 6) {
        return { ok: false, message: 'New password must be at least 6 characters.' };
      }

      const matched = findAccount(accounts, identifier);
      if (!matched) {
        return { ok: false, message: 'Account not found.' };
      }
      if (matched.resetStatus !== 'approved') {
        return {
          ok: false,
          message: 'Admin approval is required before updating this password.',
        };
      }

      const now = new Date().toISOString();
      const passwordHash = await hashPassword(newPassword);
      const nextAccounts = accounts.map((acc) =>
        acc.id === matched.id
          ? {
              ...acc,
              passwordHash,
              resetStatus: 'none' as PasswordResetStatus,
              resetRequestedAt: '',
              resetReason: '',
              resetApprovedAt: '',
              updatedAt: now,
            }
          : acc,
      );

      const synced = await persistAccounts(nextAccounts);
      return {
        ok: true,
        message: synced
          ? 'Password updated. You can sign in now.'
          : 'Password updated locally. You can sign in now.',
      };
    },
    [accounts, persistAccounts],
  );

  const decidePasswordReset = useCallback(
    async (targetId: string, approve: boolean): Promise<ActionResult> => {
      if (!currentUser || currentUser.role !== 'admin') {
        return { ok: false, message: 'Only administrators can review reset requests.' };
      }
      const target = accounts.find((acc) => acc.id === targetId);
      if (!target) {
        return { ok: false, message: 'Requested account was not found.' };
      }

      const now = new Date().toISOString();
      const nextAccounts = accounts.map((acc) =>
        acc.id === targetId
          ? {
              ...acc,
              resetStatus: (approve ? 'approved' : 'rejected') as PasswordResetStatus,
              resetApprovedAt: approve ? now : '',
              updatedAt: now,
            }
          : acc,
      );

      const synced = await persistAccounts(nextAccounts);
      return {
        ok: true,
        message: approve
          ? `Approved password reset for ${target.fullName}${synced ? '.' : ' (pending sync).'}`
          : `Declined password reset for ${target.fullName}${synced ? '.' : ' (pending sync).'}`,
      };
    },
    [accounts, currentUser, persistAccounts],
  );

  const deleteUser = useCallback(
    async (targetId: string): Promise<ActionResult> => {
      if (!currentUser || currentUser.role !== 'admin') {
        return { ok: false, message: 'Only administrators can remove users.' };
      }
      const target = accounts.find((acc) => acc.id === targetId);
      if (!target) {
        return { ok: false, message: 'User not found.' };
      }
      if (target.id === currentUser.id) {
        return { ok: false, message: 'You cannot remove your own active admin account.' };
      }

      const deletedKeys = readStringSet(DELETED_STORAGE_KEY);
      deletedKeys.add(`id:${target.id}`);
      deletedKeys.add(`user:${target.username.toLowerCase()}`);
      saveStringSet(DELETED_STORAGE_KEY, deletedKeys);

      const nextAccounts = accounts.filter((acc) => acc.id !== targetId);
      const synced = await persistAccounts(nextAccounts);
      return {
        ok: true,
        message: synced
          ? `Removed ${target.fullName}.`
          : `Removed ${target.fullName} (remote sync will retry).`,
      };
    },
    [accounts, currentUser, persistAccounts],
  );

  const updateProfile = useCallback(
    async (fields: EditableProfileFields): Promise<ActionResult> => {
      if (!currentUser) {
        return { ok: false, message: 'Sign in to update your profile.' };
      }
      const email = fields.email.trim().toLowerCase();
      if (email) {
        const duplicate = accounts.some(
          (acc) =>
            acc.id !== currentUser.id &&
            acc.email &&
            acc.email.toLowerCase() === email,
        );
        if (duplicate) {
          return { ok: false, message: 'Another account already uses that email address.' };
        }
      }

      const safeAvatar = fields.avatarUrl.trim()
        ? isSafeHttpUrl(fields.avatarUrl)
          ? fields.avatarUrl.trim()
          : currentUser.avatarUrl
        : '';

      const now = new Date().toISOString();
      const nextAccounts = accounts.map((acc) =>
        acc.id === currentUser.id
          ? {
              ...acc,
              fullName: fields.fullName.trim() || acc.username,
              email,
              phone: fields.phone.trim(),
              employeeId: fields.employeeId.trim(),
              department: fields.department.trim(),
              designation: fields.designation.trim(),
              institution: fields.institution.trim(),
              location: fields.location.trim(),
              dateOfJoining: fields.dateOfJoining.trim(),
              dateOfBirth: fields.dateOfBirth.trim(),
              gender: fields.gender.trim(),
              bloodGroup: fields.bloodGroup.trim(),
              address: fields.address.trim(),
              emergencyContactName: fields.emergencyContactName.trim(),
              emergencyContactPhone: fields.emergencyContactPhone.trim(),
              bio: fields.bio.trim(),
              avatarUrl: safeAvatar,
              updatedAt: now,
            }
          : acc,
      );

      const synced = await persistAccounts(nextAccounts);
      return {
        ok: true,
        message: synced
          ? 'Profile saved.'
          : 'Profile saved locally. Backend sync will retry on refresh.',
      };
    },
    [accounts, currentUser, persistAccounts],
  );

  const changeOwnPassword = useCallback(
    async (currentPassword: string, newPassword: string): Promise<ActionResult> => {
      if (!currentUser) {
        return { ok: false, message: 'Sign in first.' };
      }
      if (!currentPassword || !newPassword) {
        return { ok: false, message: 'Enter both current and new passwords.' };
      }
      if (newPassword.length < 6) {
        return { ok: false, message: 'New password must be at least 6 characters.' };
      }
      const valid = await verifyPassword(currentPassword, currentUser.passwordHash);
      if (!valid) {
        return { ok: false, message: 'Current password is incorrect.' };
      }

      const now = new Date().toISOString();
      const passwordHash = await hashPassword(newPassword);
      const nextAccounts = accounts.map((acc) =>
        acc.id === currentUser.id
          ? {
              ...acc,
              passwordHash,
              resetStatus: 'none' as PasswordResetStatus,
              resetRequestedAt: '',
              resetReason: '',
              resetApprovedAt: '',
              updatedAt: now,
            }
          : acc,
      );

      const synced = await persistAccounts(nextAccounts);
      return {
        ok: true,
        message: synced ? 'Password updated.' : 'Password updated locally.',
      };
    },
    [accounts, currentUser, persistAccounts],
  );

  const updateUserRating = useCallback(
    async (targetId: string, rating: number): Promise<ActionResult> => {
      if (!currentUser || currentUser.role !== 'admin') {
        return { ok: false, message: 'Only administrators can update ratings.' };
      }
      const target = accounts.find((acc) => acc.id === targetId);
      if (!target) {
        return { ok: false, message: 'User not found.' };
      }
      const clamped = Math.min(5, Math.max(0, Math.round(rating * 10) / 10));
      const now = new Date().toISOString();
      const nextAccounts = accounts.map((acc) =>
        acc.id === targetId ? { ...acc, rating: clamped, updatedAt: now } : acc,
      );
      const synced = await persistAccounts(nextAccounts);
      return {
        ok: true,
        message: synced
          ? `Updated ${target.fullName}'s rating to ${clamped.toFixed(1)}.`
          : `Rating updated locally for ${target.fullName}.`,
      };
    },
    [accounts, currentUser, persistAccounts],
  );

  const addProjectName = useCallback(
    async (name: string): Promise<ActionResult> => {
      if (!currentUser || (currentUser.role !== 'hr' && currentUser.role !== 'admin')) {
        return { ok: false, message: 'Only HR and administrators can add project names.' };
      }
      const cleanName = name.trim();
      if (!cleanName) {
        return { ok: false, message: 'Enter a project name.' };
      }
      const duplicate = projectNames.some(
        (item) => item.name.toLowerCase() === cleanName.toLowerCase(),
      );
      if (duplicate) {
        return { ok: false, message: `"${cleanName}" is already in the Project List.` };
      }
      const nextItem: ProjectNameItem = {
        id: `pname-${Date.now()}`,
        name: cleanName,
        createdById: currentUser.id,
        createdByName: currentUser.fullName,
        createdByRole: currentUser.role,
        createdAt: new Date().toISOString(),
      };
      const synced = await persistRecordsSlice(projects, workList, [...projectNames, nextItem]);
      return {
        ok: true,
        message: synced ? `Added "${cleanName}".` : `Added "${cleanName}" locally.`,
      };
    },
    [currentUser, persistRecordsSlice, projectNames, projects, workList],
  );

  const deleteProjectName = useCallback(
    async (projectNameId: string): Promise<ActionResult> => {
      if (!currentUser || (currentUser.role !== 'hr' && currentUser.role !== 'admin')) {
        return { ok: false, message: 'Only HR and administrators can remove project names.' };
      }
      const target = projectNames.find((item) => item.id === projectNameId);
      if (!target) {
        return { ok: false, message: 'Project name not found.' };
      }
      const canDelete =
        currentUser.role === 'admin' ||
        (currentUser.role === 'hr' && target.createdById === currentUser.id);
      if (!canDelete) {
        return {
          ok: false,
          message: `Only ${target.createdByName || 'the creator'} or an administrator can remove "${target.name}".`,
        };
      }
      const deletedIds = readStringSet(PROJECT_NAMES_DELETED_KEY);
      deletedIds.add(projectNameId);
      saveStringSet(PROJECT_NAMES_DELETED_KEY, deletedIds);

      const nextNames = projectNames.filter((item) => item.id !== projectNameId);
      const synced = await persistRecordsSlice(projects, workList, nextNames);
      return {
        ok: true,
        message: synced
          ? `Removed "${target.name}".`
          : `Removed "${target.name}" locally.`,
      };
    },
    [currentUser, persistRecordsSlice, projectNames, projects, workList],
  );

  const addEmployee = useCallback(
    async (input: CreateEmployeeInput): Promise<ActionResult> => {
      if (!currentUser || (currentUser.role !== 'hr' && currentUser.role !== 'admin')) {
        return { ok: false, message: 'Only HR and administrators can add employees.' };
      }
      const fullName = input.fullName.trim();
      if (!fullName) {
        return { ok: false, message: 'Enter employee full name.' };
      }
      const email = input.email.trim().toLowerCase();
      if (accounts.some((acc) => acc.username.toLowerCase() === fullName.toLowerCase())) {
        return { ok: false, message: `"${fullName}" already exists.` };
      }
      if (email && accounts.some((acc) => acc.email && acc.email.toLowerCase() === email)) {
        return { ok: false, message: 'That email address is already registered.' };
      }
      const rawEmployeeId =
        input.employeeId.trim() || `SI26-EM-${201 + accounts.filter((a) => a.role === 'employee').length}`;
      const password = input.password.trim() || fullName;
      const passwordHash = await hashPassword(password);
      const now = new Date().toISOString();
      const newAccount: StaffAccount = {
        id: `emp-${Date.now()}`,
        username: fullName,
        passwordHash,
        role: 'employee',
        fullName,
        email,
        phone: input.phone.trim(),
        employeeId: rawEmployeeId,
        department: input.department.trim() || 'Field Operations',
        designation: input.designation.trim() || 'Employee',
        institution: 'SI - 26',
        location: input.location.trim(),
        dateOfJoining: now.slice(0, 10),
        dateOfBirth: '',
        gender: '',
        bloodGroup: input.bloodGroup.trim(),
        address: '',
        emergencyContactName: currentUser.fullName,
        emergencyContactPhone: currentUser.phone,
        bio: input.bio.trim(),
        avatarUrl: isSafeImageUrl(input.avatarUrl) ? input.avatarUrl.trim() : '',
        rating: 4.5,
        resetStatus: 'none',
        resetRequestedAt: '',
        resetReason: '',
        resetApprovedAt: '',
        createdAt: now,
        updatedAt: now,
      };
      const synced = await persistAccounts([...accounts, newAccount]);
      return {
        ok: true,
        message: synced
          ? `Added employee "${fullName}" (${rawEmployeeId}).`
          : `Added employee "${fullName}" locally.`,
      };
    },
    [accounts, currentUser, persistAccounts],
  );

  const addWorkItem = useCallback(
    async (
      name: string,
      options?: { imageUrl?: string; description?: string },
    ): Promise<ActionResult> => {
      if (!currentUser || (currentUser.role !== 'hr' && currentUser.role !== 'admin')) {
        return { ok: false, message: 'Only HR and administrators can add work items.' };
      }
      const cleanName = name.trim();
      if (!cleanName) {
        return { ok: false, message: 'Enter a work name.' };
      }
      const duplicate = workList.some(
        (w) => w.name.toLowerCase() === cleanName.toLowerCase(),
      );
      if (duplicate) {
        return { ok: false, message: `"${cleanName}" is already in the Work List.` };
      }
      const safeImg = options?.imageUrl && isSafeImageUrl(options.imageUrl) ? options.imageUrl.trim() : '';
      const nextItem: WorkItem = {
        id: `work-${Date.now()}`,
        name: cleanName,
        imageUrl: safeImg,
        description: options?.description?.trim() ?? '',
        createdAt: new Date().toISOString(),
      };
      const synced = await persistRecordsSlice(projects, [...workList, nextItem], projectNames);
      return {
        ok: true,
        message: synced ? `Added "${cleanName}".` : `Added "${cleanName}" locally.`,
      };
    },
    [currentUser, persistRecordsSlice, projectNames, projects, workList],
  );

  const deleteWorkItem = useCallback(
    async (workId: string): Promise<ActionResult> => {
      if (!currentUser || (currentUser.role !== 'hr' && currentUser.role !== 'admin')) {
        return { ok: false, message: 'Only HR and administrators can remove work items.' };
      }
      const target = workList.find((w) => w.id === workId);
      if (!target) {
        return { ok: false, message: 'Work item not found.' };
      }
      const deletedIds = readStringSet(WORKS_DELETED_KEY);
      deletedIds.add(workId);
      saveStringSet(WORKS_DELETED_KEY, deletedIds);

      const nextWorks = workList.filter((w) => w.id !== workId);
      const synced = await persistRecordsSlice(projects, nextWorks, projectNames);
      return {
        ok: true,
        message: synced
          ? `Removed "${target.name}".`
          : `Removed "${target.name}" locally.`,
      };
    },
    [currentUser, persistRecordsSlice, projectNames, projects, workList],
  );

  const createProject = useCallback(
    async (input: ProjectFormInput): Promise<ActionResult> => {
      if (!currentUser || (currentUser.role !== 'hr' && currentUser.role !== 'admin')) {
        return { ok: false, message: 'Only HR and administrators can create projects.' };
      }
      const title = input.title.trim();
      if (!title) {
        return { ok: false, message: 'Select or enter a project name.' };
      }
      const matchedName = projectNames.find(
        (item) => item.name.toLowerCase() === title.toLowerCase(),
      );
      if (
        currentUser.role === 'hr' &&
        matchedName &&
        matchedName.createdById !== currentUser.id
      ) {
        return {
          ok: false,
          message: `You can only select project names you created. "${matchedName.name}" belongs to ${matchedName.createdByName}.`,
        };
      }
      if (input.assignedEmployees.length === 0) {
        return { ok: false, message: 'Select at least one employee.' };
      }
      if (!input.work.trim()) {
        return { ok: false, message: 'Select a work item.' };
      }
      if (!input.assignedRole) {
        return { ok: false, message: 'Select a role.' };
      }

      const now = new Date().toISOString();
      const nextProjectNames = matchedName
        ? projectNames
        : [
            ...projectNames,
            {
              id: `pname-${Date.now()}`,
              name: title,
              createdById: currentUser.id,
              createdByName: currentUser.fullName,
              createdByRole: currentUser.role,
              createdAt: now,
            },
          ];

      const safeImg = input.imageUrl && isSafeImageUrl(input.imageUrl) ? input.imageUrl.trim() : '';
      const project: ProjectItem = {
        id: `proj-${Date.now()}`,
        title,
        work: input.work.trim(),
        assignedRole: input.assignedRole,
        assignedEmployees: input.assignedEmployees,
        status: input.status,
        description: input.description.trim(),
        imageUrl: safeImg,
        createdById: currentUser.id,
        createdByName: currentUser.fullName,
        createdByRole: currentUser.role,
        createdAt: now,
        updatedAt: now,
      };

      const synced = await persistRecordsSlice([project, ...projects], workList, nextProjectNames);
      return {
        ok: true,
        message: synced
          ? `Project "${title}" created.`
          : `Project "${title}" saved locally (sync will retry).`,
      };
    },
    [currentUser, persistRecordsSlice, projectNames, projects, workList],
  );

  const updateProject = useCallback(
    async (projectId: string, input: ProjectFormInput): Promise<ActionResult> => {
      if (!currentUser) {
        return { ok: false, message: 'Sign in first.' };
      }
      const target = projects.find((p) => p.id === projectId);
      if (!target) {
        return { ok: false, message: 'Project not found.' };
      }
      const canModify =
        currentUser.role === 'admin' ||
        (currentUser.role === 'hr' && target.createdById === currentUser.id);
      if (!canModify) {
        return {
          ok: false,
          message: `Only ${target.createdByName} or an administrator can edit this project.`,
        };
      }
      const title = input.title.trim();
      if (!title) {
        return { ok: false, message: 'Select a project name.' };
      }
      const matchedName = projectNames.find(
        (item) => item.name.toLowerCase() === title.toLowerCase(),
      );
      if (
        currentUser.role === 'hr' &&
        matchedName &&
        matchedName.createdById !== currentUser.id
      ) {
        return {
          ok: false,
          message: `You can only select project names you created. "${matchedName.name}" belongs to ${matchedName.createdByName}.`,
        };
      }
      if (input.assignedEmployees.length === 0) {
        return { ok: false, message: 'Select at least one employee.' };
      }
      if (!input.work.trim()) {
        return { ok: false, message: 'Select a work item.' };
      }
      if (!input.assignedRole) {
        return { ok: false, message: 'Select a role.' };
      }

      const now = new Date().toISOString();
      const safeImg =
        input.imageUrl !== undefined
          ? isSafeImageUrl(input.imageUrl)
            ? input.imageUrl.trim()
            : ''
          : undefined;
      const nextProjects = projects.map((proj) =>
        proj.id === projectId
          ? {
              ...proj,
              title,
              work: input.work.trim(),
              assignedRole: input.assignedRole as ProjectWorkRole,
              assignedEmployees: input.assignedEmployees,
              status: input.status,
              description: input.description.trim(),
              ...(safeImg !== undefined ? { imageUrl: safeImg } : {}),
              updatedAt: now,
            }
          : proj,
      );

      const synced = await persistRecordsSlice(nextProjects, workList, projectNames);
      return {
        ok: true,
        message: synced
          ? `Project "${title}" updated.`
          : `Project "${title}" updated locally (sync will retry).`,
      };
    },
    [currentUser, persistRecordsSlice, projectNames, projects, workList],
  );

  const deleteProject = useCallback(
    async (projectId: string): Promise<ActionResult> => {
      if (!currentUser) {
        return { ok: false, message: 'Sign in first.' };
      }
      const target = projects.find((p) => p.id === projectId);
      if (!target) {
        return { ok: false, message: 'Project not found.' };
      }
      const canModify =
        currentUser.role === 'admin' ||
        (currentUser.role === 'hr' && target.createdById === currentUser.id);
      if (!canModify) {
        return {
          ok: false,
          message: `Only ${target.createdByName} or an administrator can delete this project.`,
        };
      }

      const deletedIds = readStringSet(PROJECTS_DELETED_KEY);
      deletedIds.add(projectId);
      saveStringSet(PROJECTS_DELETED_KEY, deletedIds);

      const nextProjects = projects.filter((p) => p.id !== projectId);
      const synced = await persistRecordsSlice(nextProjects, workList, projectNames);
      return {
        ok: true,
        message: synced
          ? `Deleted project "${target.title}".`
          : `Deleted project "${target.title}" locally (sync will retry).`,
      };
    },
    [currentUser, persistRecordsSlice, projectNames, projects, workList],
  );

  const removeEmployeeFromProject = useCallback(
    async (projectId: string, employeeId: string): Promise<ActionResult> => {
      if (!currentUser) {
        return { ok: false, message: 'Sign in first.' };
      }
      const target = projects.find((p) => p.id === projectId);
      if (!target) {
        return { ok: false, message: 'Project not found.' };
      }
      const canModify =
        currentUser.role === 'admin' ||
        (currentUser.role === 'hr' && target.createdById === currentUser.id);
      if (!canModify) {
        return {
          ok: false,
          message: `Only ${target.createdByName} or an administrator can remove users from this project.`,
        };
      }
      const removed = target.assignedEmployees.find((emp) => emp.id === employeeId);
      const remaining = target.assignedEmployees.filter((emp) => emp.id !== employeeId);
      let nextProjects: ProjectItem[];
      if (remaining.length === 0) {
        const deletedIds = readStringSet(PROJECTS_DELETED_KEY);
        deletedIds.add(projectId);
        saveStringSet(PROJECTS_DELETED_KEY, deletedIds);
        nextProjects = projects.filter((p) => p.id !== projectId);
      } else {
        const now = new Date().toISOString();
        nextProjects = projects.map((p) =>
          p.id === projectId ? { ...p, assignedEmployees: remaining, updatedAt: now } : p,
        );
      }
      const synced = await persistRecordsSlice(nextProjects, workList, projectNames);
      const who = removed ? removed.fullName : 'user';
      return {
        ok: true,
        message: synced
          ? `Removed ${who} from "${target.title}".`
          : `Removed ${who} from "${target.title}" locally.`,
      };
    },
    [currentUser, persistRecordsSlice, projectNames, projects, workList],
  );

  const saveFieldRecord = useCallback(
    async (
      input: Omit<FieldRecordItem, 'id' | 'createdById' | 'createdByName' | 'createdAt' | 'updatedAt'>,
    ): Promise<ActionResult> => {
      if (!currentUser) {
        return { ok: false, message: 'Sign in first.' };
      }
      const now = new Date().toISOString();
      const id = `rec-${input.kind}-${Date.now()}`;
      const entry: FieldRecordItem = {
        ...input,
        id,
        serialNo: input.serialNo.trim() || id.toUpperCase(),
        title: input.title.trim() || input.serialNo.trim() || 'Untitled Record',
        createdById: currentUser.id,
        createdByName: currentUser.fullName,
        createdAt: now,
        updatedAt: now,
      };
      const next = [entry, ...fieldRecords];
      const synced = await persistRecordsSlice(projects, workList, projectNames, next);
      return {
        ok: true,
        message: synced
          ? `Saved "${entry.title}" to Google Sheet.`
          : `Saved "${entry.title}" locally (cloud sync will retry).`,
      };
    },
    [currentUser, fieldRecords, persistRecordsSlice, projectNames, projects, workList],
  );

  const updateFieldRecord = useCallback(
    async (
      id: string,
      patch: Partial<
        Pick<FieldRecordItem, 'status' | 'redFlag' | 'note' | 'title' | 'photoUrl' | 'docsUrl' | 'videoUrl'>
      >,
    ): Promise<ActionResult> => {
      if (!currentUser) {
        return { ok: false, message: 'Sign in first.' };
      }
      const now = new Date().toISOString();
      const next = fieldRecords.map((item) =>
        item.id === id ? { ...item, ...patch, updatedAt: now } : item,
      );
      const synced = await persistRecordsSlice(projects, workList, projectNames, next);
      return {
        ok: true,
        message: synced
          ? 'Record updated in Google Sheet.'
          : 'Record updated locally (cloud sync will retry).',
      };
    },
    [currentUser, fieldRecords, persistRecordsSlice, projectNames, projects, workList],
  );

  const updateFieldRecordBySerial = useCallback(
    async (
      serialNo: string,
      patch: Partial<
        Pick<FieldRecordItem, 'status' | 'redFlag' | 'note' | 'title' | 'photoUrl' | 'docsUrl' | 'videoUrl'>
      >,
    ): Promise<void> => {
      const targetSerial = serialNo.trim();
      if (!targetSerial) return;
      const now = new Date().toISOString();
      const latest = readLocalFieldRecords();
      let matched = false;
      const next = latest.map((item) => {
        if (item.serialNo.trim() !== targetSerial) return item;
        matched = true;
        return { ...item, ...patch, updatedAt: now };
      });
      if (!matched) return;
      await persistRecordsSlice(projects, workList, projectNames, next);
    },
    [persistRecordsSlice, projectNames, projects, workList],
  );

  const deleteFieldRecord = useCallback(
    async (id: string): Promise<ActionResult> => {
      if (!currentUser) {
        return { ok: false, message: 'Sign in first.' };
      }
      const target = fieldRecords.find((item) => item.id === id);
      if (target) {
        void deleteFilesFromDrive([
          { fileUrl: target.photoUrl, folder: 'images' },
          { fileUrl: target.docsUrl, folder: 'images' },
          { fileUrl: target.videoUrl, folder: 'videos' },
        ]);
      }
      const deletedIds = readStringSet(FIELD_RECORDS_DELETED_KEY);
      deletedIds.add(id);
      saveStringSet(FIELD_RECORDS_DELETED_KEY, deletedIds);
      const next = fieldRecords.filter((item) => item.id !== id);
      const synced = await persistRecordsSlice(projects, workList, projectNames, next);
      return {
        ok: true,
        message: synced
          ? 'Record deleted from Google Sheet.'
          : 'Record deleted locally (cloud sync will retry).',
      };
    },
    [currentUser, fieldRecords, persistRecordsSlice, projectNames, projects, workList],
  );

  const saveInstitutionEntry = useCallback(
    async (
      input: Omit<InstitutionEntry, 'id' | 'createdById' | 'createdByName' | 'createdAt' | 'updatedAt'>,
    ): Promise<ActionResult> => {
      if (!currentUser) {
        return { ok: false, message: 'Sign in first.' };
      }
      if (!input.title.trim()) {
        return { ok: false, message: 'Enter an institution title.' };
      }
      const now = new Date().toISOString();
      const entry: InstitutionEntry = {
        ...input,
        id: `inst-${Date.now()}`,
        title: input.title.trim(),
        details: input.details.trim(),
        imageUrl: input.imageUrl.trim(),
        videoUrl: input.videoUrl.trim(),
        createdById: currentUser.id,
        createdByName: currentUser.fullName,
        createdAt: now,
        updatedAt: now,
      };
      const synced = await persistInstitutionSlice([entry, ...institutionEntries]);
      return {
        ok: true,
        message: synced
          ? `Saved "${entry.title}" to Google Sheet.`
          : `Saved "${entry.title}" locally (cloud sync will retry).`,
      };
    },
    [currentUser, institutionEntries, persistInstitutionSlice],
  );

  const deleteInstitutionEntry = useCallback(
    async (id: string): Promise<ActionResult> => {
      if (!currentUser) {
        return { ok: false, message: 'Sign in first.' };
      }
      const target = institutionEntries.find((item) => item.id === id);
      if (target) {
        void deleteFilesFromDrive([
          { fileUrl: target.imageUrl, folder: 'images' },
          { fileUrl: target.videoUrl, folder: 'videos' },
        ]);
      }
      const deletedIds = readStringSet(INSTITUTION_DELETED_KEY);
      deletedIds.add(id);
      saveStringSet(INSTITUTION_DELETED_KEY, deletedIds);
      const next = institutionEntries.filter((item) => item.id !== id);
      const synced = await persistInstitutionSlice(next);
      return {
        ok: true,
        message: synced
          ? 'Institution entry deleted from Google Sheet.'
          : 'Institution entry deleted locally.',
      };
    },
    [currentUser, institutionEntries, persistInstitutionSlice],
  );

  const deleteMediaSources = useCallback(
    async (targets: {
      fieldRecordIds?: string[];
      institutionIds?: string[];
      projectIds?: string[];
      workIds?: string[];
    }): Promise<{ ok: boolean; skippedProtected: number; message: string }> => {
      if (!currentUser) {
        return { ok: false, skippedProtected: 0, message: 'Sign in first.' };
      }
      const recSet = new Set(targets.fieldRecordIds ?? []);
      const instSet = new Set(targets.institutionIds ?? []);
      const projSet = new Set(targets.projectIds ?? []);
      const workSet = new Set(targets.workIds ?? []);

      let skippedProtected = 0;

      const allowedProjIds = new Set<string>();
      for (const proj of projects) {
        if (!projSet.has(proj.id)) continue;
        const canModify =
          currentUser.role === 'admin' ||
          (currentUser.role === 'hr' && proj.createdById === currentUser.id);
        if (canModify) {
          allowedProjIds.add(proj.id);
        } else {
          skippedProtected += 1;
        }
      }

      const allowedWorkIds = new Set<string>();
      for (const work of workList) {
        if (!workSet.has(work.id)) continue;
        if (currentUser.role === 'admin' || currentUser.role === 'hr') {
          allowedWorkIds.add(work.id);
        } else {
          skippedProtected += 1;
        }
      }

      const recordsChanged = recSet.size > 0 || allowedProjIds.size > 0 || allowedWorkIds.size > 0;
      const instChanged = instSet.size > 0;

      const promises: Promise<boolean>[] = [];

      if (recordsChanged) {
        if (recSet.size > 0) {
          const deletedRecIds = readStringSet(FIELD_RECORDS_DELETED_KEY);
          recSet.forEach((id) => deletedRecIds.add(id));
          saveStringSet(FIELD_RECORDS_DELETED_KEY, deletedRecIds);
        }
        if (allowedProjIds.size > 0) {
          const deletedProjIds = readStringSet(PROJECTS_DELETED_KEY);
          allowedProjIds.forEach((id) => deletedProjIds.add(id));
          saveStringSet(PROJECTS_DELETED_KEY, deletedProjIds);
        }
        if (allowedWorkIds.size > 0) {
          const deletedWorkIds = readStringSet(WORKS_DELETED_KEY);
          allowedWorkIds.forEach((id) => deletedWorkIds.add(id));
          saveStringSet(WORKS_DELETED_KEY, deletedWorkIds);
        }
        const nextRecords = fieldRecords.filter((item) => !recSet.has(item.id));
        const nextProjects = projects.filter((item) => !allowedProjIds.has(item.id));
        const nextWorks = workList.filter((item) => !allowedWorkIds.has(item.id));
        promises.push(persistRecordsSlice(nextProjects, nextWorks, projectNames, nextRecords));
      }

      if (instChanged) {
        const deletedInstIds = readStringSet(INSTITUTION_DELETED_KEY);
        instSet.forEach((id) => deletedInstIds.add(id));
        saveStringSet(INSTITUTION_DELETED_KEY, deletedInstIds);
        const nextInst = institutionEntries.filter((item) => !instSet.has(item.id));
        promises.push(persistInstitutionSlice(nextInst));
      }

      const driveDeletes: Array<{ fileUrl?: string; folder?: Si26FolderName }> = [];
      for (const rec of fieldRecords) {
        if (recSet.has(rec.id)) {
          driveDeletes.push({ fileUrl: rec.photoUrl, folder: 'images' });
          driveDeletes.push({ fileUrl: rec.docsUrl, folder: 'images' });
          driveDeletes.push({ fileUrl: rec.videoUrl, folder: 'videos' });
        }
      }
      for (const inst of institutionEntries) {
        if (instSet.has(inst.id)) {
          driveDeletes.push({ fileUrl: inst.imageUrl, folder: 'images' });
          driveDeletes.push({ fileUrl: inst.videoUrl, folder: 'videos' });
        }
      }
      for (const proj of projects) {
        if (allowedProjIds.has(proj.id)) {
          driveDeletes.push({ fileUrl: proj.imageUrl, folder: 'images' });
        }
      }
      for (const work of workList) {
        if (allowedWorkIds.has(work.id)) {
          driveDeletes.push({ fileUrl: work.imageUrl, folder: 'images' });
        }
      }
      if (driveDeletes.length > 0) {
        void deleteFilesFromDrive(driveDeletes);
      }

      if (promises.length > 0) {
        await Promise.all(promises);
      }

      return {
        ok: true,
        skippedProtected,
        message:
          skippedProtected > 0
            ? `Some protected items (${skippedProtected}) were skipped.`
            : 'Deleted successfully.',
      };
    },
    [
      currentUser,
      fieldRecords,
      institutionEntries,
      persistInstitutionSlice,
      persistRecordsSlice,
      projectNames,
      projects,
      workList,
    ],
  );

  const syncDraftsToDriveNow = useCallback(async (): Promise<void> => {
    if (draftSeedInFlightRef.current) return;
    draftSeedInFlightRef.current = true;
    try {
      const entries = getUnusedDraftDriveEntries();
      if (entries.length === 0) {
        try {
          localStorage.setItem('si26_draft_drive_seeded_v1', new Date().toISOString());
        } catch {
          // ignore storage errors
        }
        return;
      }

      const encoder = (raw: string): string => {
        const bytes = new TextEncoder().encode(raw);
        let binary = '';
        for (let i = 0; i < bytes.length; i += 1) {
          binary += String.fromCharCode(bytes[i]);
        }
        return btoa(binary);
      };

      let succeeded = 0;
      for (const entry of entries) {
        try {
          if (entry.kind === 'person' && entry.personData) {
            await uploadFileToDrive({
              base64: encoder(JSON.stringify(entry.personData, null, 2)),
              mimeType: 'application/json',
              fileName: entry.fileName,
              folder: 'draft',
              personName: entry.personData.fullName,
              fileKind: 'draft_person',
            });
            succeeded += 1;
          } else if (entry.sourceUrl) {
            const encoded = await sourceToBase64(entry.sourceUrl);
            if (!encoded) continue;
            await uploadFileToDrive({
              base64: encoded.base64,
              mimeType: encoded.mimeType,
              fileName: entry.fileName,
              folder: 'draft',
              fileKind: entry.kind === 'portrait' ? 'draft_portrait' : 'draft_doc',
            });
            succeeded += 1;
          }
        } catch {
          // Stop early if backend is unreachable so we retry cleanly next load
          break;
        }
      }

      if (succeeded >= entries.length) {
        try {
          localStorage.setItem('si26_draft_drive_seeded_v1', new Date().toISOString());
        } catch {
          // ignore storage errors
        }
      }
    } finally {
      draftSeedInFlightRef.current = false;
    }
  }, []);

  const buildAppDataPayload = useCallback(
    () => ({
      employees: accounts.filter((a) => a.role === 'employee').map(accountToRow),
      hr: accounts.filter((a) => a.role === 'hr').map(accountToRow),
      admins: accounts.filter((a) => a.role === 'admin').map(accountToRow),
      work: workList.map(workToRow),
      projects: projects.map(projectToRow),
      projectNames: projectNames.map(projectNameToRow),
      records: fieldRecords.map(fieldRecordToRow),
      institution: institutionEntries.map(institutionEntryToRow),
      updatedAt: new Date().toISOString(),
    }),
    [accounts, fieldRecords, institutionEntries, projectNames, projects, workList],
  );

  const runSi26BackupNow = useCallback(async (): Promise<ActionResult> => {
    try {
      let pipelineItems: unknown = [];
      let draftQueue: unknown = {};
      try {
        const rawPipeline = localStorage.getItem('si26_pipeline_items_v1');
        if (rawPipeline) pipelineItems = JSON.parse(rawPipeline);
        const rawDraft = localStorage.getItem('si26_draft_queue_v1');
        if (rawDraft) draftQueue = JSON.parse(rawDraft);
      } catch {
        // ignore storage parse errors
      }
      const snapshot = {
        accounts: accounts.map(accountToRow),
        projects: projects.map(projectToRow),
        projectNames: projectNames.map(projectNameToRow),
        workList: workList.map(workToRow),
        fieldRecords: fieldRecords.map(fieldRecordToRow),
        institutionEntries: institutionEntries.map(institutionEntryToRow),
        pipelineItems,
        draftQueue,
      };
      const result = await runDriveBackup(snapshot);
      return { ok: result.ok, message: result.message };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'SI-26 Drive backup failed.',
      };
    }
  }, [accounts, fieldRecords, institutionEntries, projectNames, projects, workList]);

  const syncAllToCloud = useCallback(async (): Promise<ActionResult> => {
    try {
      const combinedRecords = [
        ...fieldRecords.map(fieldRecordToRow),
        ...projects.map(projectToRow),
        ...workList.map(workToRow),
        ...projectNames.map(projectNameToRow),
      ];
      await Promise.all([
        syncTable('Staff', accounts.map(accountToRow)),
        syncTable('Records', combinedRecords),
        syncTable(
          'WorkNumbers',
          workList.map((w) => ({ Work_No: w.name })),
        ),
        syncTable('Institution', institutionEntries.map(institutionEntryToRow)),
        saveAppDataSnapshot('app_data_latest', buildAppDataPayload()).catch(() => undefined),
      ]);
      return { ok: true, message: 'All app data synced to SI-26/app data and Sheet.' };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Google Sheet sync failed.',
      };
    }
  }, [accounts, buildAppDataPayload, fieldRecords, institutionEntries, projectNames, projects, workList]);

  // One-time automatic SI-26 folder creation, migration, and draft demo seeding
  useEffect(() => {
    if (isLoading || accounts.length === 0) return;
    let cancelled = false;
    void (async () => {
      let migrated = false;
      let draftsSeeded = false;
      try {
        migrated = Boolean(localStorage.getItem('si26_drive_migrated_v1'));
        draftsSeeded = Boolean(localStorage.getItem('si26_draft_drive_seeded_v1'));
      } catch {
        // ignore storage errors
      }
      if (!migrated) {
        try {
          await ensureSi26Folders();
          await migrateAllToSi26();
          try {
            localStorage.setItem('si26_drive_migrated_v1', new Date().toISOString());
          } catch {
            // ignore storage errors
          }
          migrated = true;
        } catch {
          // Will retry on next app load
        }
      }
      if (!cancelled && migrated && !draftsSeeded) {
        await syncDraftsToDriveNow();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [accounts.length, isLoading, syncDraftsToDriveNow]);

  // Mirror live app data snapshot into SI-26/app data whenever records, work, staff, or institution change
  useEffect(() => {
    if (isLoading || accounts.length === 0) return;
    if (!appDataSyncReadyRef.current) {
      appDataSyncReadyRef.current = true;
      return;
    }
    if (appDataSyncTimerRef.current !== null) {
      window.clearTimeout(appDataSyncTimerRef.current);
    }
    appDataSyncTimerRef.current = window.setTimeout(() => {
      appDataSyncTimerRef.current = null;
      void saveAppDataSnapshot('app_data_latest', buildAppDataPayload()).catch(() => undefined);
    }, 1500);
    return () => {
      if (appDataSyncTimerRef.current !== null) {
        window.clearTimeout(appDataSyncTimerRef.current);
        appDataSyncTimerRef.current = null;
      }
    };
  }, [accounts, buildAppDataPayload, fieldRecords, institutionEntries, isLoading, projectNames, projects, workList]);

  // Automatic 2-day backup cycle into SI-26/backup
  useEffect(() => {
    if (isLoading || accounts.length === 0) return;
    if (!isBackupDue()) return;
    void runSi26BackupNow();
  }, [accounts.length, isLoading, runSi26BackupNow]);

  const value = useMemo<DataContextValue>(
    () => ({
      records,
      staff,
      institution,
      accounts,
      projects,
      projectNames,
      workList,
      fieldRecords,
      institutionEntries,
      currentUser,
      isImpersonating: impersonatingAdminId !== null,
      impersonatedByAdminName: impersonatingAdmin?.fullName ?? null,
      isLoading,
      error,
      refreshAll,
      syncAllToCloud,
      runSi26BackupNow,
      syncDraftsToDriveNow,
      updateTable,
      uploadFile,
      login,
      register,
      logout,
      switchToUser,
      returnToAdmin,
      checkResetStatus,
      requestPasswordReset,
      completePasswordReset,
      decidePasswordReset,
      deleteUser,
      updateProfile,
      updateUserRating,
      changeOwnPassword,
      addEmployee,
      createProject,
      updateProject,
      deleteProject,
      removeEmployeeFromProject,
      addWorkItem,
      deleteWorkItem,
      addProjectName,
      deleteProjectName,
      saveFieldRecord,
      updateFieldRecord,
      updateFieldRecordBySerial,
      deleteFieldRecord,
      saveInstitutionEntry,
      deleteInstitutionEntry,
      deleteMediaSources,
    }),
    [
      records,
      staff,
      institution,
      accounts,
      projects,
      projectNames,
      workList,
      fieldRecords,
      institutionEntries,
      currentUser,
      impersonatingAdminId,
      impersonatingAdmin,
      isLoading,
      error,
      refreshAll,
      syncAllToCloud,
      runSi26BackupNow,
      syncDraftsToDriveNow,
      updateTable,
      uploadFile,
      login,
      register,
      logout,
      switchToUser,
      returnToAdmin,
      checkResetStatus,
      requestPasswordReset,
      completePasswordReset,
      decidePasswordReset,
      deleteUser,
      updateProfile,
      updateUserRating,
      changeOwnPassword,
      addEmployee,
      createProject,
      updateProject,
      deleteProject,
      removeEmployeeFromProject,
      addWorkItem,
      deleteWorkItem,
      addProjectName,
      deleteProjectName,
      saveFieldRecord,
      updateFieldRecord,
      updateFieldRecordBySerial,
      deleteFieldRecord,
      saveInstitutionEntry,
      deleteInstitutionEntry,
      deleteMediaSources,
    ],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useBackendData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) {
    throw new Error('useBackendData must be used inside DataProvider');
  }
  return ctx;
}
