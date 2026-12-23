export type PageId =
  | 'home'
  | 'camera'
  | 'documents'
  | 'form'
  | 'institution'
  | 'review'
  | 'hr'
  | 'form-list'
  | 'media'
  | 'profile'
  | 'admin'
  | 'projects';

export interface NavItem {
  id: Exclude<PageId, 'profile' | 'admin' | 'projects'>;
  label: string;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home' },
  { id: 'camera', label: 'Camera' },
  { id: 'documents', label: 'Documents' },
  { id: 'form', label: 'Form' },
  { id: 'institution', label: 'Institution' },
  { id: 'review', label: 'Review' },
  { id: 'hr', label: 'HR' },
  { id: 'form-list', label: 'Form List' },
  { id: 'media', label: 'Media' },
];

export type TableName = 'Records' | 'Staff' | 'Institution' | 'WorkNumbers';

export type TableRow = Record<string, unknown>;

export interface BackendTables {
  Records: TableRow[];
  Staff: TableRow[];
  Institution: TableRow[];
  WorkNumbers: TableRow[];
}

export type Si26FolderName = 'draft' | 'app data' | 'images' | 'videos' | 'backup';

export interface UploadFilePayload {
  base64: string;
  mimeType: string;
  fileName: string;
  folder?: Si26FolderName;
  personName?: string;
  serialNo?: string;
  fileKind?: string;
}

export interface UploadFileResult {
  url: string;
  fileId?: string;
  fileName?: string;
  folder?: Si26FolderName;
  raw?: unknown;
}

export type UserRole = 'admin' | 'hr' | 'employee';

export type PasswordResetStatus = 'none' | 'pending' | 'approved' | 'rejected';

export interface StaffAccount {
  id: string;
  username: string;
  passwordHash: string;
  role: UserRole;
  fullName: string;
  email: string;
  phone: string;
  employeeId: string;
  department: string;
  designation: string;
  institution: string;
  location: string;
  dateOfJoining: string;
  dateOfBirth: string;
  gender: string;
  bloodGroup: string;
  address: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  bio: string;
  avatarUrl: string;
  rating: number;
  resetStatus: PasswordResetStatus;
  resetRequestedAt: string;
  resetReason: string;
  resetApprovedAt: string;
  createdAt: string;
  updatedAt: string;
}

export type EditableProfileFields = Pick<
  StaffAccount,
  | 'fullName'
  | 'email'
  | 'phone'
  | 'employeeId'
  | 'department'
  | 'designation'
  | 'institution'
  | 'location'
  | 'dateOfJoining'
  | 'dateOfBirth'
  | 'gender'
  | 'bloodGroup'
  | 'address'
  | 'emergencyContactName'
  | 'emergencyContactPhone'
  | 'bio'
  | 'avatarUrl'
>;

export type ProjectStatus = 'Planned' | 'Active' | 'On Hold' | 'Completed';

export type ProjectWorkRole = 'Camera' | 'Documents' | 'Form' | 'Institution' | 'Review';

export const PROJECT_WORK_ROLES: ProjectWorkRole[] = [
  'Camera',
  'Documents',
  'Form',
  'Institution',
  'Review',
];

export const PROJECT_ROLE_TO_PAGE: Record<ProjectWorkRole, PageId> = {
  Camera: 'camera',
  Documents: 'documents',
  Form: 'form',
  Institution: 'institution',
  Review: 'review',
};

export interface ProjectNameItem {
  id: string;
  name: string;
  createdById: string;
  createdByName: string;
  createdByRole: UserRole;
  createdAt: string;
}

export interface WorkItem {
  id: string;
  name: string;
  imageUrl?: string;
  description?: string;
  createdAt: string;
}

export interface CreateEmployeeInput {
  fullName: string;
  employeeId: string;
  department: string;
  designation: string;
  email: string;
  phone: string;
  location: string;
  bloodGroup: string;
  bio: string;
  avatarUrl: string;
  password: string;
}

export interface ProjectAssignedEmployee {
  id: string;
  fullName: string;
  username: string;
  employeeId: string;
}

export interface ProjectItem {
  id: string;
  title: string;
  work: string;
  assignedRole: ProjectWorkRole;
  assignedEmployees: ProjectAssignedEmployee[];
  status: ProjectStatus;
  description: string;
  imageUrl?: string;
  createdById: string;
  createdByName: string;
  createdByRole: UserRole;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectFormInput {
  title: string;
  work: string;
  assignedRole: ProjectWorkRole | '';
  assignedEmployees: ProjectAssignedEmployee[];
  status: ProjectStatus;
  description: string;
  imageUrl?: string;
}

export type FieldRecordKind = 'camera' | 'document' | 'form' | 'review';

export interface FieldRecordItem {
  id: string;
  kind: FieldRecordKind;
  serialNo: string;
  title: string;
  projectName: string;
  workName: string;
  status: string;
  photoUrl: string;
  docsUrl: string;
  videoUrl: string;
  redFlag: boolean;
  note: string;
  formFields: Record<string, string>;
  createdById: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface InstitutionEntry {
  id: string;
  title: string;
  details: string;
  imageUrl: string;
  videoUrl: string;
  createdById: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export function getRoleLabel(role: UserRole): string {
  if (role === 'admin') return 'Administrator';
  if (role === 'hr') return 'HR';
  return 'Employee';
}
