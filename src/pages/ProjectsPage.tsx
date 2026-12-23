import {
  AlertCircle,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  Edit3,
  FolderKanban,
  FolderPlus,
  ImagePlus,
  ListPlus,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  resolveEmployeePortrait,
  resolveWorkCover,
  WORK_COVER_OPTIONS,
} from '../assets/mediaCatalog';
import {
  consumeDraftEmployee,
  consumeDraftProject,
  consumeDraftWork,
  getNextDraftEmployee,
  getNextDraftProject,
  getNextDraftWork,
} from '../data/autoFillDrafts';
import { useBackendData } from '../context/DataContext';
import {
  getRoleLabel,
  PROJECT_ROLE_TO_PAGE,
  PROJECT_WORK_ROLES,
  type CreateEmployeeInput,
  type PageId,
  type ProjectAssignedEmployee,
  type ProjectFormInput,
  type ProjectItem,
  type ProjectStatus,
  type ProjectWorkRole,
  type StaffAccount,
} from '../types';

const STATUS_OPTIONS: ProjectStatus[] = ['Active', 'Planned', 'On Hold', 'Completed'];

interface AssignedRow {
  rowKey: string;
  projectId: string;
  project: ProjectItem;
  employee: ProjectAssignedEmployee;
  account: StaffAccount | null;
}

interface ProjectGroup {
  title: string;
  earliestAt: string;
  creatorId: string;
  creatorName: string;
  creatorRole: StaffAccount['role'];
  creatorAccount: StaffAccount | null;
  coverUrl: string;
  rows: AssignedRow[];
  projectCount: number;
}

function formatDateTime(iso: string): string {
  if (!iso) {
    return '—';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getAvatarGradient(role: StaffAccount['role'] | undefined): string {
  if (role === 'hr') return 'from-violet-600 via-indigo-600 to-blue-600';
  if (role === 'admin') return 'from-slate-700 via-slate-800 to-slate-900';
  return 'from-blue-600 via-teal-600 to-emerald-600';
}

function matchesCurrentUser(emp: ProjectAssignedEmployee, user: StaffAccount): boolean {
  if (emp.id && user.id && emp.id === user.id) {
    return true;
  }
  if (emp.username && user.username) {
    return emp.username.trim().toLowerCase() === user.username.trim().toLowerCase();
  }
  return false;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read file.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

function AvatarThumb({
  src,
  name,
  role,
  sizeClass = 'h-8 w-8',
  textClass = 'text-[11px]',
}: {
  src: string;
  name: string;
  role?: StaffAccount['role'];
  sizeClass?: string;
  textClass?: string;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        onError={() => setFailed(true)}
        referrerPolicy="no-referrer"
        className={`${sizeClass} shrink-0 rounded-full border border-white/80 object-cover shadow-sm dark:border-slate-700`}
      />
    );
  }
  return (
    <div
      className={`${sizeClass} ${textClass} flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br font-bold text-white shadow-sm ${getAvatarGradient(role)}`}
    >
      {getInitials(name)}
    </div>
  );
}

function StarDisplay({
  rating,
  interactive = false,
  onSelect,
  disabled = false,
}: {
  rating: number;
  interactive?: boolean;
  onSelect?: (value: number) => void;
  disabled?: boolean;
}) {
  return (
    <div
      className="flex items-center gap-0.5"
      aria-label={`Rating ${rating.toFixed(1)} out of 5`}
    >
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = star <= Math.round(rating);
        if (interactive && onSelect) {
          return (
            <button
              key={star}
              type="button"
              disabled={disabled}
              onClick={() => onSelect(star)}
              aria-label={`Set rating to ${star} out of 5`}
              className="cursor-pointer rounded p-0.5 transition-transform hover:scale-110 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Star
                className={`h-4.5 w-4.5 ${
                  filled
                    ? 'fill-amber-400 text-amber-400'
                    : 'text-slate-300 dark:text-slate-600'
                }`}
              />
            </button>
          );
        }
        return (
          <Star
            key={star}
            className={`h-4 w-4 ${
              filled
                ? 'fill-amber-400 text-amber-400'
                : 'text-slate-300 dark:text-slate-600'
            }`}
          />
        );
      })}
    </div>
  );
}

function UserSnapshotModal({
  target,
  primaryMetricLabel,
  primaryMetricValue,
  secondaryMetricLabel,
  secondaryMetricValue,
  canRate,
  busy,
  onRate,
  onClose,
}: {
  target: {
    id: string;
    fullName: string;
    username: string;
    employeeId: string;
    department: string;
    designation: string;
    avatarUrl: string;
    role: StaffAccount['role'];
    rating: number;
  };
  primaryMetricLabel: string;
  primaryMetricValue: number;
  secondaryMetricLabel: string;
  secondaryMetricValue: number;
  canRate: boolean;
  busy: boolean;
  onRate: (value: number) => void;
  onClose: () => void;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [target.avatarUrl, target.id]);

  useEffect(() => {
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  const accent =
    target.role === 'hr'
      ? 'from-violet-600 via-indigo-500 to-blue-600'
      : 'from-blue-600 via-teal-500 to-emerald-600';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-snapshot-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="card-3d-surface relative w-full max-w-sm overflow-hidden rounded-2xl border border-b-[4px] border-slate-200/90 bg-gradient-to-b from-white via-white to-slate-50/95 p-6 dark:border-slate-700/80 dark:from-slate-800/95 dark:via-slate-900/95 dark:to-slate-950/95"
      >
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r ${accent}`}
        />

        <button
          type="button"
          onClick={onClose}
          aria-label="Close profile card"
          className="absolute top-4 right-4 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex flex-col items-center pt-2 text-center">
          <div className="relative mb-4">
            {target.avatarUrl && !imgFailed ? (
              <img
                src={target.avatarUrl}
                alt={target.fullName}
                onError={() => setImgFailed(true)}
                className="h-24 w-24 rounded-full border-4 border-white object-cover shadow-[0_14px_28px_-10px_rgba(15,23,42,0.35)] dark:border-slate-800"
              />
            ) : (
              <div
                className={`plinth-3d flex h-24 w-24 items-center justify-center rounded-full border-4 border-white bg-gradient-to-br text-2xl font-bold tracking-tight text-white dark:border-slate-800 ${getAvatarGradient(target.role)}`}
                style={{ ['--tile-glow' as string]: 'rgba(37, 99, 235, 0.35)' }}
              >
                {getInitials(target.fullName)}
              </div>
            )}
          </div>

          <h2
            id="user-snapshot-title"
            className="text-xl font-bold tracking-tight text-slate-900 dark:text-white"
          >
            {target.fullName}
          </h2>
          <p className="mt-0.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
            {target.designation || getRoleLabel(target.role)}
            {target.employeeId ? ` · ${target.employeeId}` : ''}
          </p>
          {target.department && (
            <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
              {target.department}
            </p>
          )}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 px-3.5 py-3 text-center dark:border-slate-800 dark:bg-slate-900/60">
            <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">
              {primaryMetricLabel}
            </p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900 tabular-nums dark:text-white">
              {primaryMetricValue}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 px-3.5 py-3 text-center dark:border-slate-800 dark:bg-slate-900/60">
            <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">
              {secondaryMetricLabel}
            </p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900 tabular-nums dark:text-white">
              {secondaryMetricValue}
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-col items-center rounded-xl border border-slate-200/80 bg-white/70 px-4 py-3.5 dark:border-slate-800 dark:bg-slate-900/50">
          <span className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">
            Performance Rating
          </span>
          <div className="mt-2 flex items-center gap-2.5">
            <StarDisplay
              rating={target.rating}
              interactive={canRate}
              onSelect={onRate}
              disabled={busy}
            />
            <span className="text-sm font-bold text-slate-800 tabular-nums dark:text-slate-200">
              {target.rating > 0 ? target.rating.toFixed(1) : 'New'}
            </span>
          </div>
          {canRate && (
            <p className="mt-1.5 text-[11px] text-slate-400 dark:text-slate-500">
              Click a star to update rating
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export function ProjectsPage({ onNavigate }: { onNavigate?: (page: PageId) => void }) {
  const {
    accounts,
    projects,
    projectNames,
    workList,
    currentUser,
    addEmployee,
    addWorkItem,
    deleteWorkItem,
    createProject,
    updateProject,
    deleteProject,
    removeEmployeeFromProject,
    updateUserRating,
    uploadFile,
  } = useBackendData();

  const isAdmin = currentUser?.role === 'admin';
  const isHr = currentUser?.role === 'hr';
  const canManage = isAdmin || isHr;

  // Notice banner
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null,
  );
  const [busyId, setBusyId] = useState<string | null>(null);

  // Two-row search & filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterProjectName, setFilterProjectName] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterCreator, setFilterCreator] = useState('');
  const [filterRole, setFilterRole] = useState('');

  // Collapsible project cards
  const [expandedTitle, setExpandedTitle] = useState<string | null>(null);
  const [confirmRemoveRowKey, setConfirmRemoveRowKey] = useState<string | null>(null);

  // Bottom-right floating speed-dial menu
  const [speedDialOpen, setSpeedDialOpen] = useState(false);
  const speedDialRef = useRef<HTMLDivElement>(null);

  // Active modal
  const [showProjectModal, setShowProjectModal] = useState(false);
  const [editingProject, setEditingProject] = useState<ProjectItem | null>(null);
  const [showWorkModal, setShowWorkModal] = useState(false);
  const [showEmployeeModal, setShowEmployeeModal] = useState(false);

  // User/HR snapshot popup
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);
  const [ratingBusy, setRatingBusy] = useState(false);

  // Add/Edit Project form state
  const [useNewProjectName, setUseNewProjectName] = useState(false);
  const [projectTitle, setProjectTitle] = useState('');
  const [newProjectTitleInput, setNewProjectTitleInput] = useState('');
  const [projectWork, setProjectWork] = useState('');
  const [projectRole, setProjectRole] = useState<ProjectWorkRole | ''>('');
  const [projectStatus, setProjectStatus] = useState<ProjectStatus>('Active');
  const [projectDescription, setProjectDescription] = useState('');
  const [projectImageUrl, setProjectImageUrl] = useState('');
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<string[]>([]);
  const [empDropdownOpen, setEmpDropdownOpen] = useState(false);
  const [empSearch, setEmpSearch] = useState('');
  const empDropdownRef = useRef<HTMLDivElement>(null);
  const [projectSaving, setProjectSaving] = useState(false);
  const [projectAutoFilling, setProjectAutoFilling] = useState(false);
  const [projectUploadingImg, setProjectUploadingImg] = useState(false);
  const [projectFormError, setProjectFormError] = useState<string | null>(null);
  const [activeProjectDraftId, setActiveProjectDraftId] = useState<string | null>(null);
  const [seenProjectDraftIds, setSeenProjectDraftIds] = useState<string[]>([]);

  // Add Work form state
  const [workNameInput, setWorkNameInput] = useState('');
  const [workDescInput, setWorkDescInput] = useState('');
  const [workImageUrl, setWorkImageUrl] = useState('');
  const [workSaving, setWorkSaving] = useState(false);
  const [workAutoFilling, setWorkAutoFilling] = useState(false);
  const [workUploadingImg, setWorkUploadingImg] = useState(false);
  const [workFormError, setWorkFormError] = useState<string | null>(null);
  const [activeWorkDraftId, setActiveWorkDraftId] = useState<string | null>(null);
  const [seenWorkDraftIds, setSeenWorkDraftIds] = useState<string[]>([]);

  // Add Employee form state
  const [empForm, setEmpForm] = useState<CreateEmployeeInput>({
    fullName: '',
    employeeId: '',
    department: 'Field Operations',
    designation: 'Field Associate',
    email: '',
    phone: '',
    location: '',
    bloodGroup: '',
    bio: '',
    password: '',
    avatarUrl: '',
  });
  const [empSaving, setEmpSaving] = useState(false);
  const [empAutoFilling, setEmpAutoFilling] = useState(false);
  const [empUploadingImg, setEmpUploadingImg] = useState(false);
  const [empFormError, setEmpFormError] = useState<string | null>(null);
  const [activeEmployeeDraftId, setActiveEmployeeDraftId] = useState<string | null>(null);
  const [seenEmployeeDraftIds, setSeenEmployeeDraftIds] = useState<string[]>([]);

  // Click-outside handlers
  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (
        empDropdownRef.current &&
        !empDropdownRef.current.contains(event.target as Node)
      ) {
        setEmpDropdownOpen(false);
      }
      if (
        speedDialRef.current &&
        !speedDialRef.current.contains(event.target as Node)
      ) {
        setSpeedDialOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSpeedDialOpen(false);
        setEmpDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  // Accounts lookup map
  const accountsById = useMemo(() => {
    const map = new Map<string, StaffAccount>();
    for (const acc of accounts) {
      map.set(acc.id, acc);
    }
    return map;
  }, [accounts]);

  const accountsByUsername = useMemo(() => {
    const map = new Map<string, StaffAccount>();
    for (const acc of accounts) {
      map.set(acc.username.trim().toLowerCase(), acc);
    }
    return map;
  }, [accounts]);

  const resolveAccount = (id: string, username = '', fullName = ''): StaffAccount | null => {
    if (id && accountsById.has(id)) return accountsById.get(id) ?? null;
    const uKey = username.trim().toLowerCase();
    if (uKey && accountsByUsername.has(uKey)) return accountsByUsername.get(uKey) ?? null;
    const nKey = fullName.trim().toLowerCase();
    if (nKey) {
      const match = accounts.find((a) => a.fullName.trim().toLowerCase() === nKey);
      if (match) return match;
    }
    return null;
  };

  // All employees list (for dropdown in Add Project)
  const employeeAccounts = useMemo(
    () =>
      accounts
        .filter((acc) => acc.role === 'employee')
        .sort((a, b) => a.fullName.localeCompare(b.fullName)),
    [accounts],
  );

  const filteredDropdownEmployees = useMemo(() => {
    const q = empSearch.trim().toLowerCase();
    if (!q) return employeeAccounts;
    return employeeAccounts.filter(
      (acc) =>
        acc.fullName.toLowerCase().includes(q) ||
        acc.employeeId.toLowerCase().includes(q) ||
        acc.department.toLowerCase().includes(q),
    );
  }, [employeeAccounts, empSearch]);

  // Creator filter options
  const creatorOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const proj of projects) {
      if (proj.createdById) {
        const resolved = resolveAccount(proj.createdById, '', proj.createdByName);
        map.set(proj.createdById, resolved?.fullName || proj.createdByName);
      }
    }
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [projects, accountsById, accountsByUsername, accounts]);

  // Project names ownership helper
  const isProjectNameSelectable = (ownerId: string): boolean => {
    if (isAdmin) return true;
    if (isHr && currentUser) return ownerId === currentUser.id;
    return false;
  };

  const ownProjectNames = useMemo(
    () =>
      currentUser
        ? projectNames.filter((item) => isAdmin || item.createdById === currentUser.id)
        : [],
    [currentUser, isAdmin, projectNames],
  );

  const canModifyProject = (project: ProjectItem): boolean => {
    if (!currentUser) return false;
    return isAdmin || (isHr && project.createdById === currentUser.id);
  };

  // Visible projects filtered by role access (employees see only assigned projects)
  const accessibleProjects = useMemo(() => {
    if (!currentUser) return [];
    if (canManage) return projects;
    return projects.filter((proj) =>
      proj.assignedEmployees.some((emp) => matchesCurrentUser(emp, currentUser)),
    );
  }, [canManage, currentUser, projects]);

  // Build grouped Project Name cards
  const projectGroups = useMemo<ProjectGroup[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    const map = new Map<string, ProjectGroup>();

    for (const proj of accessibleProjects) {
      if (filterProjectName && proj.title.toLowerCase() !== filterProjectName.toLowerCase()) {
        continue;
      }
      if (filterStatus && proj.status !== filterStatus) {
        continue;
      }
      if (filterCreator && proj.createdById !== filterCreator) {
        continue;
      }
      if (filterRole && proj.assignedRole !== filterRole) {
        continue;
      }

      const assignedList =
        !canManage && currentUser
          ? proj.assignedEmployees.filter((emp) => matchesCurrentUser(emp, currentUser))
          : proj.assignedEmployees;

      const matchingRows: AssignedRow[] = [];
      for (const emp of assignedList) {
        const account = resolveAccount(emp.id, emp.username, emp.fullName);
        if (q) {
          const creatorName =
            resolveAccount(proj.createdById, '', proj.createdByName)?.fullName ||
            proj.createdByName;
          const haystack = [
            proj.title,
            proj.work,
            proj.assignedRole,
            proj.status,
            proj.description,
            creatorName,
            emp.fullName,
            account?.fullName ?? '',
            account?.employeeId ?? '',
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(q)) {
            continue;
          }
        }
        matchingRows.push({
          rowKey: `${proj.id}::${emp.id}`,
          projectId: proj.id,
          project: proj,
          employee: emp,
          account,
        });
      }

      if (matchingRows.length === 0) {
        continue;
      }

      const groupKey = proj.title.toLowerCase();
      const creatorAcc = resolveAccount(proj.createdById, '', proj.createdByName);
      const existing = map.get(groupKey);
      if (existing) {
        existing.rows.push(...matchingRows);
        existing.projectCount += 1;
        // Earliest creation date/time wins (and earliest creator)
        if (
          proj.createdAt &&
          (!existing.earliestAt || proj.createdAt < existing.earliestAt)
        ) {
          existing.earliestAt = proj.createdAt;
          existing.creatorId = proj.createdById;
          existing.creatorName = creatorAcc?.fullName || proj.createdByName;
          existing.creatorRole = creatorAcc?.role || proj.createdByRole;
          existing.creatorAccount = creatorAcc;
        }
        if (!existing.coverUrl && proj.imageUrl) {
          existing.coverUrl = proj.imageUrl;
        }
      } else {
        const pNameRecord = projectNames.find(
          (pn) => pn.name.toLowerCase() === groupKey,
        );
        const earliestCreatorId = pNameRecord?.createdById || proj.createdById;
        const earliestCreatorAcc = resolveAccount(
          earliestCreatorId,
          '',
          pNameRecord?.createdByName || proj.createdByName,
        );
        map.set(groupKey, {
          title: proj.title,
          earliestAt: pNameRecord?.createdAt && pNameRecord.createdAt < proj.createdAt
            ? pNameRecord.createdAt
            : proj.createdAt,
          creatorId: earliestCreatorId,
          creatorName:
            earliestCreatorAcc?.fullName ||
            pNameRecord?.createdByName ||
            proj.createdByName,
          creatorRole: earliestCreatorAcc?.role || proj.createdByRole,
          creatorAccount: earliestCreatorAcc,
          coverUrl: proj.imageUrl || '',
          rows: matchingRows,
          projectCount: 1,
        });
      }
    }

    return Array.from(map.values()).sort((a, b) =>
      b.earliestAt.localeCompare(a.earliestAt),
    );
  }, [
    accessibleProjects,
    canManage,
    currentUser,
    filterCreator,
    filterProjectName,
    filterRole,
    filterStatus,
    projectNames,
    searchQuery,
    accountsById,
    accountsByUsername,
    accounts,
  ]);

  // Distinct project name filter list (scoped to accessible projects)
  const filterProjectNameOptions = useMemo(() => {
    const names = new Set<string>();
    for (const proj of accessibleProjects) {
      names.add(proj.title);
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [accessibleProjects]);

  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
      filterProjectName ||
      filterStatus ||
      filterCreator ||
      filterRole,
  );

  // Selected profile popup metrics (for both HR and Employees; Admin never opens)
  const selectedProfile = useMemo(() => {
    if (!selectedProfileId) return null;
    const acc = accountsById.get(selectedProfileId);
    if (!acc || acc.role === 'admin') return null;

    if (acc.role === 'hr') {
      const createdProjects = projects.filter((p) => p.createdById === acc.id);
      const distinctBatches = new Set(createdProjects.map((p) => p.title.toLowerCase()));
      const totalAssignments = createdProjects.reduce(
        (sum, p) => sum + p.assignedEmployees.length,
        0,
      );
      return {
        target: acc,
        primaryLabel: 'Projects Created',
        primaryValue: distinctBatches.size,
        secondaryLabel: 'Assignments',
        secondaryValue: totalAssignments,
      };
    }

    let activeCount = 0;
    let totalCount = 0;
    for (const proj of projects) {
      if (proj.assignedEmployees.some((e) => matchesCurrentUser(e, acc))) {
        totalCount += 1;
        if (proj.status === 'Active' || proj.status === 'Planned') {
          activeCount += 1;
        }
      }
    }
    return {
      target: acc,
      primaryLabel: 'Active Projects',
      primaryValue: activeCount,
      secondaryLabel: 'Total Projects',
      secondaryValue: totalCount,
    };
  }, [accountsById, projects, selectedProfileId]);

  // Next employee code helper
  const nextEmployeeCode = useMemo(() => {
    const existingNums = accounts
      .map((a) => {
        const match = /^SI26-EM-(\d+)$/i.exec(a.employeeId.trim());
        return match ? Number(match[1]) : 0;
      })
      .filter((n) => n > 0);
    const next = existingNums.length > 0 ? Math.max(...existingNums) + 1 : 216;
    return `SI26-EM-${next}`;
  }, [accounts]);

  // Openers
  const openCreateProjectModal = () => {
    setSpeedDialOpen(false);
    setEditingProject(null);
    setProjectFormError(null);
    setActiveProjectDraftId(null);
    setSeenProjectDraftIds([]);
    const defaultName = ownProjectNames[0]?.name ?? '';
    setUseNewProjectName(!defaultName);
    setProjectTitle(defaultName);
    setNewProjectTitleInput('');
    setProjectWork(workList[0]?.name ?? '');
    setProjectRole('');
    setProjectStatus('Active');
    setProjectDescription('');
    setProjectImageUrl('');
    setSelectedEmployeeIds([]);
    setEmpSearch('');
    setShowProjectModal(true);
  };

  const openEditProjectModal = (proj: ProjectItem) => {
    setEditingProject(proj);
    setProjectFormError(null);
    setActiveProjectDraftId(null);
    setSeenProjectDraftIds([]);
    const inList = projectNames.some(
      (n) => n.name.toLowerCase() === proj.title.toLowerCase(),
    );
    setUseNewProjectName(!inList);
    setProjectTitle(proj.title);
    setNewProjectTitleInput(inList ? '' : proj.title);
    setProjectWork(proj.work);
    setProjectRole(proj.assignedRole);
    setProjectStatus(proj.status);
    setProjectDescription(proj.description);
    setProjectImageUrl(proj.imageUrl ?? '');
    setSelectedEmployeeIds(proj.assignedEmployees.map((e) => e.id));
    setEmpSearch('');
    setShowProjectModal(true);
  };

  const openAddWorkModal = () => {
    setSpeedDialOpen(false);
    setWorkFormError(null);
    setActiveWorkDraftId(null);
    setSeenWorkDraftIds([]);
    setWorkNameInput('');
    setWorkDescInput('');
    setWorkImageUrl('');
    setShowWorkModal(true);
  };

  const openAddEmployeeModal = () => {
    setSpeedDialOpen(false);
    setEmpFormError(null);
    setActiveEmployeeDraftId(null);
    setSeenEmployeeDraftIds([]);
    setEmpForm({
      fullName: '',
      employeeId: nextEmployeeCode,
      department: 'Field Operations',
      designation: 'Field Associate',
      email: '',
      phone: '',
      location: '',
      bloodGroup: '',
      bio: '',
      password: '',
      avatarUrl: '',
    });
    setShowEmployeeModal(true);
  };

  // Shared image upload helper (uploads to Google Drive, falls back to local raster data URL)
  const handleImageUpload = async (
    file: File,
    setBusy: (v: boolean) => void,
    onUrl: (url: string) => void,
    onError: (msg: string) => void,
  ) => {
    if (!['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(file.type)) {
      onError('Please choose a PNG, JPG, or WebP image.');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      onError('Image must be 6 MB or smaller.');
      return;
    }
    setBusy(true);
    try {
      const uploadedUrl = await uploadFile(file);
      if (uploadedUrl) {
        onUrl(uploadedUrl);
      } else {
        const localDataUrl = await readFileAsDataUrl(file);
        onUrl(localDataUrl);
      }
    } catch {
      try {
        const localDataUrl = await readFileAsDataUrl(file);
        onUrl(localDataUrl);
      } catch {
        onError('Could not load the selected image.');
      }
    } finally {
      setBusy(false);
    }
  };

  // Auto Fill handlers powered by the hidden internal draft pool
  const handleAutoFillEmployee = () => {
    setEmpFormError(null);
    setEmpAutoFilling(true);
    try {
      const draft = getNextDraftEmployee(
        accounts.map((a) => a.fullName),
        seenEmployeeDraftIds,
      );
      if (!draft) {
        setEmpFormError('No remaining employee entries available to auto fill.');
        return;
      }
      setActiveEmployeeDraftId(draft.draftId);
      setSeenEmployeeDraftIds((prev) =>
        prev.includes(draft.draftId) ? prev : [...prev, draft.draftId],
      );
      setEmpForm({
        fullName: draft.fullName,
        employeeId: nextEmployeeCode,
        department: draft.department,
        designation: draft.designation,
        email: draft.email,
        phone: draft.phone,
        location: draft.location,
        bloodGroup: draft.bloodGroup,
        bio: draft.bio,
        password: draft.fullName,
        avatarUrl: resolveEmployeePortrait(draft.imageKey),
      });
    } finally {
      setEmpAutoFilling(false);
    }
  };

  const handleAutoFillWork = () => {
    setWorkFormError(null);
    setWorkAutoFilling(true);
    try {
      const draft = getNextDraftWork(
        workList.map((w) => w.name),
        seenWorkDraftIds,
      );
      if (!draft) {
        setWorkFormError('No remaining work entries available to auto fill.');
        return;
      }
      setActiveWorkDraftId(draft.draftId);
      setSeenWorkDraftIds((prev) =>
        prev.includes(draft.draftId) ? prev : [...prev, draft.draftId],
      );
      setWorkNameInput(draft.name);
      setWorkDescInput(draft.description);
      setWorkImageUrl(resolveWorkCover(draft.imageKey, draft.name));
    } finally {
      setWorkAutoFilling(false);
    }
  };

  const handleAutoFillProject = () => {
    setProjectFormError(null);
    setProjectAutoFilling(true);
    try {
      const draft = getNextDraftProject(seenProjectDraftIds);
      if (!draft) {
        setProjectFormError('No remaining project entries available to auto fill.');
        return;
      }
      setActiveProjectDraftId(draft.draftId);
      setSeenProjectDraftIds((prev) =>
        prev.includes(draft.draftId) ? prev : [...prev, draft.draftId],
      );

      const matchedName = projectNames.find(
        (pn) => pn.name.toLowerCase() === draft.title.toLowerCase(),
      );
      if (matchedName && isProjectNameSelectable(matchedName.createdById)) {
        setUseNewProjectName(false);
        setProjectTitle(matchedName.name);
      } else {
        setUseNewProjectName(true);
        setNewProjectTitleInput(matchedName ? `${draft.title} II` : draft.title);
      }

      const matchedWork = workList.find(
        (w) => w.name.toLowerCase() === draft.workHint.toLowerCase(),
      );
      if (matchedWork) {
        setProjectWork(matchedWork.name);
      } else if (workList.length > 0) {
        const pickIndex =
          Math.abs(draft.draftId.charCodeAt(draft.draftId.length - 1)) % workList.length;
        setProjectWork(workList[pickIndex].name);
      }

      setProjectRole(draft.assignedRole);
      setProjectStatus(draft.status);
      setProjectDescription(draft.description);

      if (employeeAccounts.length > 0) {
        const count = Math.min(draft.teamSize, employeeAccounts.length);
        const seed = Math.abs(
          draft.draftId.split('').reduce((sum, ch) => sum + ch.charCodeAt(0), 0),
        );
        const picked: string[] = [];
        for (let i = 0; i < count; i += 1) {
          const emp = employeeAccounts[(seed + i * 3) % employeeAccounts.length];
          if (!picked.includes(emp.id)) {
            picked.push(emp.id);
          }
        }
        setSelectedEmployeeIds(picked);
      }

      setProjectImageUrl(resolveWorkCover(draft.imageKey, draft.assignedRole));
    } finally {
      setProjectAutoFilling(false);
    }
  };

  // Save handlers (consume & remove the used draft from the hidden pool on save)
  const handleSaveEmployee = async (event: FormEvent) => {
    event.preventDefault();
    setEmpFormError(null);
    setEmpSaving(true);
    try {
      const result = await addEmployee(empForm);
      if (!result.ok) {
        setEmpFormError(result.message);
        return;
      }
      if (activeEmployeeDraftId) {
        consumeDraftEmployee(activeEmployeeDraftId);
        setActiveEmployeeDraftId(null);
      }
      setNotice({ kind: 'success', text: result.message });
      setShowEmployeeModal(false);
    } finally {
      setEmpSaving(false);
    }
  };

  const handleSaveWork = async (event: FormEvent) => {
    event.preventDefault();
    setWorkFormError(null);
    setWorkSaving(true);
    try {
      const result = await addWorkItem(workNameInput, {
        description: workDescInput,
        imageUrl: workImageUrl,
      });
      if (!result.ok) {
        setWorkFormError(result.message);
        return;
      }
      if (activeWorkDraftId) {
        consumeDraftWork(activeWorkDraftId);
        setActiveWorkDraftId(null);
      }
      setNotice({ kind: 'success', text: result.message });
      setWorkNameInput('');
      setWorkDescInput('');
      setWorkImageUrl('');
      setShowWorkModal(false);
    } finally {
      setWorkSaving(false);
    }
  };

  const handleDeleteWork = async (workId: string) => {
    setBusyId(workId);
    try {
      const result = await deleteWorkItem(workId);
      setNotice({ kind: result.ok ? 'success' : 'error', text: result.message });
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveProject = async (event: FormEvent) => {
    event.preventDefault();
    setProjectFormError(null);
    const finalTitle = useNewProjectName ? newProjectTitleInput.trim() : projectTitle.trim();
    const assignedEmployees: ProjectAssignedEmployee[] = selectedEmployeeIds
      .map((id) => accountsById.get(id))
      .filter((acc): acc is StaffAccount => Boolean(acc))
      .map((acc) => ({
        id: acc.id,
        fullName: acc.fullName,
        username: acc.username,
        employeeId: acc.employeeId,
      }));

    const payload: ProjectFormInput = {
      title: finalTitle,
      work: projectWork,
      assignedRole: projectRole,
      assignedEmployees,
      status: projectStatus,
      description: projectDescription,
      imageUrl: projectImageUrl,
    };

    setProjectSaving(true);
    try {
      const result = editingProject
        ? await updateProject(editingProject.id, payload)
        : await createProject(payload);
      if (!result.ok) {
        setProjectFormError(result.message);
        return;
      }
      if (!editingProject && activeProjectDraftId) {
        consumeDraftProject(activeProjectDraftId);
        setActiveProjectDraftId(null);
      }
      setNotice({ kind: 'success', text: result.message });
      setExpandedTitle(finalTitle.toLowerCase());
      setShowProjectModal(false);
      setEditingProject(null);
    } finally {
      setProjectSaving(false);
    }
  };

  const handleRemoveUserFromRow = async (row: AssignedRow) => {
    setBusyId(row.rowKey);
    try {
      const result = await removeEmployeeFromProject(row.projectId, row.employee.id);
      setNotice({ kind: result.ok ? 'success' : 'error', text: result.message });
      setConfirmRemoveRowKey(null);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteFullProject = async (projectId: string) => {
    setBusyId(projectId);
    try {
      const result = await deleteProject(projectId);
      setNotice({ kind: result.ok ? 'success' : 'error', text: result.message });
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateRating = async (value: number) => {
    if (!selectedProfile) return;
    setRatingBusy(true);
    try {
      const result = await updateUserRating(selectedProfile.target.id, value);
      setNotice({ kind: result.ok ? 'success' : 'error', text: result.message });
    } finally {
      setRatingBusy(false);
    }
  };

  const toggleEmployeeSelection = (id: string) => {
    setSelectedEmployeeIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const inputClass =
    'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-900/70 dark:text-white dark:placeholder-slate-500';
  const labelClass =
    'mb-1.5 block text-xs font-semibold tracking-wide text-slate-600 dark:text-slate-300';

  if (!currentUser) {
    return (
      <section className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <div className="card-3d-surface rounded-2xl border border-slate-200/80 bg-white/90 p-10 text-center dark:border-slate-800 dark:bg-slate-900/80">
          <FolderKanban className="mx-auto h-10 w-10 text-slate-400" />
          <h1 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">
            Sign in to view projects
          </h1>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
            Log in with your SI - 26 account to access assigned project lists.
          </p>
          <button
            type="button"
            onClick={() => onNavigate?.('home')}
            className="header-btn-3d mt-5 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100"
          >
            Go to Login
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-6xl px-4 pt-6 pb-24 sm:px-6">
      {/* Compact Page Heading */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div
            className="plinth-3d flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 text-white"
            style={{ ['--tile-glow' as string]: 'rgba(79, 70, 229, 0.35)' }}
          >
            <FolderKanban className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
              Projects
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {projectGroups.length} project {projectGroups.length === 1 ? 'list' : 'lists'}
              {canManage ? ' across all teams' : ' assigned to you'}
            </p>
          </div>
        </div>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setFilterProjectName('');
              setFilterStatus('');
              setFilterCreator('');
              setFilterRole('');
            }}
            className="header-btn-3d inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
            Clear filters
          </button>
        )}
      </div>

      {/* Inline Notice Banner */}
      {notice && (
        <div
          role="status"
          className={`mb-4 flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs font-semibold ${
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
            aria-label="Dismiss notice"
            className="cursor-pointer rounded p-0.5 opacity-70 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Two-Row Search & Filters Grid ONLY */}
      <div className="card-3d-surface mb-5 rounded-2xl border border-slate-200/85 bg-white/90 p-3.5 dark:border-slate-800 dark:bg-slate-900/80">
        {/* Row 1: Search + Project Name */}
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search project, employee, HR, work, or role..."
              aria-label="Search projects"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder-slate-400 transition-colors focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700/80 dark:bg-slate-950/50 dark:text-white dark:placeholder-slate-500 dark:focus:bg-slate-900"
            />
          </div>
          <select
            value={filterProjectName}
            onChange={(e) => setFilterProjectName(e.target.value)}
            aria-label="Filter by project name"
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-900 transition-colors focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700/80 dark:bg-slate-950/50 dark:text-white dark:focus:bg-slate-900"
          >
            <option value="">All Project Names</option>
            {filterProjectNameOptions.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>

        {/* Row 2: Status + Creator + Role */}
        <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            aria-label="Filter by status"
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-900 transition-colors focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700/80 dark:bg-slate-950/50 dark:text-white dark:focus:bg-slate-900"
          >
            <option value="">All Statuses</option>
            {STATUS_OPTIONS.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>

          <select
            value={filterCreator}
            onChange={(e) => setFilterCreator(e.target.value)}
            aria-label="Filter by creator"
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-900 transition-colors focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700/80 dark:bg-slate-950/50 dark:text-white dark:focus:bg-slate-900"
          >
            <option value="">All Creators (HR / Admin)</option>
            {creatorOptions.map((creator) => (
              <option key={creator.id} value={creator.id}>
                {creator.name}
              </option>
            ))}
          </select>

          <select
            value={filterRole}
            onChange={(e) => setFilterRole(e.target.value)}
            aria-label="Filter by role"
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-900 transition-colors focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700/80 dark:bg-slate-950/50 dark:text-white dark:focus:bg-slate-900"
          >
            <option value="">All Roles</option>
            {PROJECT_WORK_ROLES.map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Compact Project Name Grid (5–6 cards fit cleanly on screen) */}
      {projectGroups.length === 0 ? (
        <div className="card-3d-surface rounded-2xl border border-dashed border-slate-300 bg-white/70 p-10 text-center dark:border-slate-700 dark:bg-slate-900/50">
          <Briefcase className="mx-auto h-9 w-9 text-slate-400" />
          <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-300">
            No matching projects found
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {canManage
              ? 'Use the + button at the bottom right to add a project.'
              : 'You have not been assigned to any projects matching these filters.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {projectGroups.map((group) => {
            const key = group.title.toLowerCase();
            const isExpanded = expandedTitle === key;
            const creatorIsClickable =
              Boolean(group.creatorAccount) && group.creatorAccount?.role !== 'admin';

            return (
              <Fragment key={key}>
                <div
                  className={`card-3d-surface group relative flex flex-col justify-between overflow-hidden rounded-2xl border transition-all ${
                    isExpanded
                      ? 'border-blue-500/60 bg-white ring-2 ring-blue-500/15 dark:border-blue-500/50 dark:bg-slate-900'
                      : 'border-slate-200/90 bg-white/95 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/85 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="p-4">
                    {/* Project Name + Expand Toggle */}
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setExpandedTitle(isExpanded ? null : key)}
                        className="min-w-0 flex-1 cursor-pointer text-left focus-visible:outline-none"
                      >
                        <h2 className="truncate text-[15px] font-bold tracking-tight text-slate-900 transition-colors group-hover:text-blue-600 dark:text-white dark:group-hover:text-blue-400">
                          {group.title}
                        </h2>
                        {/* First Created Date & Time directly below Project Name */}
                        <p className="mt-1 text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
                          {formatDateTime(group.earliestAt)}
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => setExpandedTitle(isExpanded ? null : key)}
                        aria-expanded={isExpanded}
                        aria-label={`${isExpanded ? 'Hide' : 'Show'} assigned list for ${group.title}`}
                        className={`inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition-colors ${
                          isExpanded
                            ? 'border-blue-200 bg-blue-50 text-blue-600 dark:border-blue-500/40 dark:bg-blue-950/60 dark:text-blue-300'
                            : 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:text-white'
                        }`}
                      >
                        <ChevronDown
                          className={`h-4 w-4 transition-transform duration-200 ${
                            isExpanded ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                    </div>

                    {/* Creator Row (clickable HR popup) + Member Count */}
                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800/80">
                      {creatorIsClickable && group.creatorAccount ? (
                        <button
                          type="button"
                          onClick={() => setSelectedProfileId(group.creatorAccount!.id)}
                          className="flex min-w-0 cursor-pointer items-center gap-2 rounded-lg text-left transition-colors hover:text-blue-600 focus-visible:outline-none dark:hover:text-blue-400"
                          title={`View ${group.creatorName} profile`}
                        >
                          <AvatarThumb
                            src={group.creatorAccount.avatarUrl}
                            name={group.creatorName}
                            role={group.creatorRole}
                            sizeClass="h-6 w-6"
                            textClass="text-[10px]"
                          />
                          <span className="truncate whitespace-nowrap text-xs font-semibold text-slate-700 hover:text-blue-600 dark:text-slate-200 dark:hover:text-blue-400">
                            {group.creatorName}
                          </span>
                        </button>
                      ) : (
                        <div className="flex min-w-0 items-center gap-2">
                          <AvatarThumb
                            src={group.creatorAccount?.avatarUrl ?? ''}
                            name={group.creatorName}
                            role={group.creatorRole}
                            sizeClass="h-6 w-6"
                            textClass="text-[10px]"
                          />
                          <span className="truncate whitespace-nowrap text-xs font-semibold text-slate-700 dark:text-slate-200">
                            {group.creatorName}
                          </span>
                        </div>
                      )}

                      <span className="shrink-0 whitespace-nowrap text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
                        {group.rows.length} {group.rows.length === 1 ? 'member' : 'members'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Expanded Full Assigned Users List (spans all columns below the grid flow) */}
                {isExpanded && (
                  <div className="card-3d-surface col-span-full overflow-hidden rounded-2xl border border-blue-200/80 bg-white dark:border-blue-500/30 dark:bg-slate-900/95">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-slate-50/70 px-4 py-3 sm:px-5 dark:border-slate-800 dark:bg-slate-800/40">
                      <div className="flex min-w-0 items-center gap-3">
                        {group.coverUrl && (
                          <img
                            src={group.coverUrl}
                            alt={group.title}
                            className="h-10 w-14 shrink-0 rounded-lg border border-slate-200 object-cover dark:border-slate-700"
                          />
                        )}
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-bold text-slate-900 dark:text-white">
                            {group.title}
                          </h3>
                          <p className="text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                            {formatDateTime(group.earliestAt)} · {group.rows.length}{' '}
                            {group.rows.length === 1 ? 'assignment' : 'assignments'}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setExpandedTitle(null)}
                        aria-label="Collapse project list"
                        className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:text-white"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="thin-scroll overflow-x-auto">
                      <table className="w-full min-w-[640px] text-left text-sm">
                        <thead className="border-b border-slate-200/80 bg-slate-50/40 text-[11px] font-bold tracking-wider text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
                          <tr>
                            <th className="w-12 py-2.5 pr-2 pl-5">#</th>
                            <th className="py-2.5 px-3">User</th>
                            <th className="py-2.5 px-3">Work</th>
                            <th className="py-2.5 px-3">Role</th>
                            <th className="w-28 py-2.5 pr-5 pl-3 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                          {group.rows.map((row, idx) => {
                            const modifiable = canModifyProject(row.project);
                            const isConfirming = confirmRemoveRowKey === row.rowKey;
                            const isRowBusy =
                              busyId === row.rowKey || busyId === row.projectId;
                            const rolePage = PROJECT_ROLE_TO_PAGE[row.project.assignedRole];
                            const clickableUser =
                              row.account && row.account.role !== 'admin';
                            const displayName =
                              row.account?.fullName || row.employee.fullName;

                            return (
                              <tr
                                key={row.rowKey}
                                className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/35"
                              >
                                <td className="py-3 pr-2 pl-5 text-xs font-bold text-slate-400 tabular-nums dark:text-slate-500">
                                  {idx + 1}
                                </td>
                                <td className="py-3 px-3">
                                  {clickableUser && row.account ? (
                                    <button
                                      type="button"
                                      onClick={() => setSelectedProfileId(row.account!.id)}
                                      className="flex cursor-pointer items-center gap-2.5 rounded-lg text-left transition-colors hover:text-blue-600 focus-visible:outline-none dark:hover:text-blue-400"
                                      title={`View ${displayName}`}
                                    >
                                      <AvatarThumb
                                        src={row.account.avatarUrl}
                                        name={displayName}
                                        role={row.account.role}
                                        sizeClass="h-8 w-8"
                                      />
                                      <span className="whitespace-nowrap text-sm font-semibold text-slate-900 hover:text-blue-600 dark:text-white dark:hover:text-blue-400">
                                        {displayName}
                                      </span>
                                    </button>
                                  ) : (
                                    <div className="flex items-center gap-2.5">
                                      <AvatarThumb
                                        src={row.account?.avatarUrl ?? ''}
                                        name={displayName}
                                        role={row.account?.role}
                                        sizeClass="h-8 w-8"
                                      />
                                      <span className="whitespace-nowrap text-sm font-semibold text-slate-900 dark:text-white">
                                        {displayName}
                                      </span>
                                    </div>
                                  )}
                                </td>
                                <td className="py-3 px-3 whitespace-nowrap text-xs font-medium text-slate-700 dark:text-slate-300">
                                  {row.project.work}
                                </td>
                                <td className="py-3 px-3 whitespace-nowrap">
                                  <a
                                    href={`#${rolePage}`}
                                    onClick={(e) => {
                                      e.preventDefault();
                                      onNavigate?.(rolePage);
                                    }}
                                    className="text-xs font-bold text-blue-600 underline decoration-blue-400/50 underline-offset-2 transition-colors hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
                                  >
                                    {row.project.assignedRole}
                                  </a>
                                </td>
                                <td className="py-3 pr-5 pl-3 text-right">
                                  {modifiable ? (
                                    isConfirming ? (
                                      <div className="inline-flex items-center gap-1">
                                        <button
                                          type="button"
                                          disabled={isRowBusy}
                                          onClick={() => void handleRemoveUserFromRow(row)}
                                          className="cursor-pointer rounded-md bg-rose-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-rose-500 disabled:opacity-50"
                                        >
                                          Remove
                                        </button>
                                        <button
                                          type="button"
                                          disabled={isRowBusy}
                                          onClick={() => setConfirmRemoveRowKey(null)}
                                          className="cursor-pointer rounded-md border border-slate-300 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:text-slate-900 dark:border-slate-600 dark:text-slate-300"
                                        >
                                          Cancel
                                        </button>
                                      </div>
                                    ) : (
                                      <div className="inline-flex items-center gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => openEditProjectModal(row.project)}
                                          aria-label={`Edit ${row.project.title}`}
                                          title="Edit project entry"
                                          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:border-blue-500/40 dark:hover:text-blue-300"
                                        >
                                          <Edit3 className="h-3.5 w-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setConfirmRemoveRowKey(row.rowKey)}
                                          aria-label={`Remove ${displayName} from ${row.project.title}`}
                                          title="Remove from list"
                                          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:border-rose-500/40 dark:hover:text-rose-400"
                                        >
                                          <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                      </div>
                                    )
                                  ) : (
                                    <span className="text-[11px] text-slate-400 dark:text-slate-600">
                                      View only
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </Fragment>
            );
          })}
        </div>
      )}

      {/* Floating Bottom-Right Speed-Dial Menu (HR & Admin only) */}
      {canManage && (
        <div
          ref={speedDialRef}
          className="fixed right-5 bottom-5 z-40 flex flex-col items-end gap-2.5 sm:right-7 sm:bottom-7"
        >
          {speedDialOpen && (
            <div className="flex flex-col items-end gap-2 pb-1">
              <button
                type="button"
                onClick={openAddEmployeeModal}
                className="header-btn-3d flex cursor-pointer items-center gap-2.5 rounded-full border border-slate-200/90 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 shadow-lg transition-transform hover:-translate-x-0.5 hover:border-emerald-300 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-emerald-500/50 dark:hover:text-emerald-300"
              >
                <span>Add Employee</span>
                <UserPlus className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              </button>

              <button
                type="button"
                onClick={openAddWorkModal}
                className="header-btn-3d flex cursor-pointer items-center gap-2.5 rounded-full border border-slate-200/90 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 shadow-lg transition-transform hover:-translate-x-0.5 hover:border-amber-300 hover:text-amber-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-amber-500/50 dark:hover:text-amber-300"
              >
                <span>Add Work</span>
                <ListPlus className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              </button>

              <button
                type="button"
                onClick={openCreateProjectModal}
                className="header-btn-3d flex cursor-pointer items-center gap-2.5 rounded-full border border-slate-200/90 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 shadow-lg transition-transform hover:-translate-x-0.5 hover:border-blue-300 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-blue-500/50 dark:hover:text-blue-300"
              >
                <span>Add Project</span>
                <FolderPlus className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setSpeedDialOpen((prev) => !prev)}
            aria-expanded={speedDialOpen}
            aria-label="Open add menu"
            title="Add project, work, or employee"
            className="plinth-3d inline-flex h-14 w-14 cursor-pointer items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 text-white shadow-[0_14px_30px_-8px_rgba(79,70,229,0.6)] transition-transform duration-200 hover:scale-105 active:scale-95"
            style={{ ['--tile-glow' as string]: 'rgba(79, 70, 229, 0.5)' }}
          >
            <Plus
              className={`h-6 w-6 transition-transform duration-200 ${
                speedDialOpen ? 'rotate-45' : ''
              }`}
            />
          </button>
        </div>
      )}

      {/* User / HR Profile Snapshot Modal */}
      {selectedProfile && (
        <UserSnapshotModal
          target={selectedProfile.target}
          primaryMetricLabel={selectedProfile.primaryLabel}
          primaryMetricValue={selectedProfile.primaryValue}
          secondaryMetricLabel={selectedProfile.secondaryLabel}
          secondaryMetricValue={selectedProfile.secondaryValue}
          canRate={isAdmin}
          busy={ratingBusy}
          onRate={(val) => void handleUpdateRating(val)}
          onClose={() => setSelectedProfileId(null)}
        />
      )}

      {/* Add / Edit Project Modal */}
      {showProjectModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          onClick={() => setShowProjectModal(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="project-modal-title"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="card-3d-surface thin-scroll max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2
                  id="project-modal-title"
                  className="text-lg font-bold text-slate-900 dark:text-white"
                >
                  {editingProject ? 'Edit Project' : 'Add Project'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Assign employees, work item, role, and cover photo.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={projectAutoFilling || projectSaving}
                  onClick={() => void handleAutoFillProject()}
                  className="header-btn-3d inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-3 py-2 text-xs font-bold text-white shadow-sm transition-opacity hover:opacity-95 disabled:opacity-60"
                >
                  {projectAutoFilling ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  Auto Fill
                </button>
                <button
                  type="button"
                  onClick={() => setShowProjectModal(false)}
                  aria-label="Close modal"
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {projectFormError && (
              <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-300">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{projectFormError}</span>
              </div>
            )}

            <form onSubmit={(e) => void handleSaveProject(e)} className="space-y-4">
              {/* Project Name */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-xs font-semibold tracking-wide text-slate-600 dark:text-slate-300">
                    Project Name
                  </label>
                  <button
                    type="button"
                    onClick={() => setUseNewProjectName((prev) => !prev)}
                    className="cursor-pointer text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
                  >
                    {useNewProjectName ? 'Pick existing name' : '+ New project name'}
                  </button>
                </div>
                {useNewProjectName ? (
                  <input
                    type="text"
                    required
                    value={newProjectTitleInput}
                    onChange={(e) => setNewProjectTitleInput(e.target.value)}
                    placeholder="e.g. Campus Audit Batch 2"
                    className={inputClass}
                  />
                ) : (
                  <select
                    required
                    value={projectTitle}
                    onChange={(e) => setProjectTitle(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">Select project name...</option>
                    {projectNames.map((pn) => {
                      const selectable = isProjectNameSelectable(pn.createdById);
                      return (
                        <option key={pn.id} value={pn.name} disabled={!selectable}>
                          {pn.name}
                          {!selectable ? ` (${pn.createdByName})` : ''}
                        </option>
                      );
                    })}
                  </select>
                )}
              </div>

              {/* Work & Role */}
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>Work</label>
                  <select
                    required
                    value={projectWork}
                    onChange={(e) => setProjectWork(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">Select work...</option>
                    {workList.map((w) => (
                      <option key={w.id} value={w.name}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Role</label>
                  <select
                    required
                    value={projectRole}
                    onChange={(e) => setProjectRole(e.target.value as ProjectWorkRole)}
                    className={inputClass}
                  >
                    <option value="">Select role...</option>
                    {PROJECT_WORK_ROLES.map((role) => (
                      <option key={role} value={role}>
                        {role}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Employees Multi-Select Dropdown */}
              <div ref={empDropdownRef} className="relative">
                <label className={labelClass}>
                  Employees ({selectedEmployeeIds.length} selected)
                </label>
                <button
                  type="button"
                  onClick={() => setEmpDropdownOpen((prev) => !prev)}
                  className={`${inputClass} flex cursor-pointer items-center justify-between text-left`}
                >
                  <span className="truncate">
                    {selectedEmployeeIds.length === 0
                      ? 'Select employees...'
                      : selectedEmployeeIds
                          .map((id) => accountsById.get(id)?.fullName)
                          .filter(Boolean)
                          .join(', ')}
                  </span>
                  <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                </button>
                {empDropdownOpen && (
                  <div className="absolute z-20 mt-1.5 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900">
                    <div className="border-b border-slate-100 p-2 dark:border-slate-800">
                      <input
                        type="search"
                        value={empSearch}
                        onChange={(e) => setEmpSearch(e.target.value)}
                        placeholder="Filter employees..."
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                    </div>
                    <div className="thin-scroll max-h-52 overflow-y-auto p-1.5">
                      {filteredDropdownEmployees.map((emp) => {
                        const checked = selectedEmployeeIds.includes(emp.id);
                        return (
                          <button
                            key={emp.id}
                            type="button"
                            onClick={() => toggleEmployeeSelection(emp.id)}
                            className={`flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                              checked
                                ? 'bg-blue-50 text-blue-800 dark:bg-blue-950/50 dark:text-blue-200'
                                : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <AvatarThumb
                                src={emp.avatarUrl}
                                name={emp.fullName}
                                role={emp.role}
                                sizeClass="h-6 w-6"
                                textClass="text-[10px]"
                              />
                              <span className="truncate whitespace-nowrap font-semibold">
                                {emp.fullName}
                              </span>
                            </div>
                            {checked && (
                              <Check className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Status */}
              <div>
                <label className={labelClass}>Status</label>
                <select
                  value={projectStatus}
                  onChange={(e) => setProjectStatus(e.target.value as ProjectStatus)}
                  className={inputClass}
                >
                  {STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              {/* Description */}
              <div>
                <label className={labelClass}>Notes / Description</label>
                <textarea
                  rows={2}
                  value={projectDescription}
                  onChange={(e) => setProjectDescription(e.target.value)}
                  placeholder="Brief scope or deliverables..."
                  className={inputClass}
                />
              </div>

              {/* Cover Photo / Image */}
              <div>
                <label className={labelClass}>Project Photo</label>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex h-16 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800">
                    {projectImageUrl ? (
                      <img
                        src={projectImageUrl}
                        alt="Project preview"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <ImagePlus className="h-5 w-5 text-slate-400" />
                    )}
                  </div>
                  <div className="flex flex-1 flex-wrap items-center gap-2">
                    <label className="header-btn-3d inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {projectUploadingImg ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Upload className="h-3.5 w-3.5" />
                      )}
                      Upload
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="sr-only"
                        onChange={(e: ChangeEvent<HTMLInputElement>) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            void handleImageUpload(
                              file,
                              setProjectUploadingImg,
                              setProjectImageUrl,
                              setProjectFormError,
                            );
                          }
                          e.target.value = '';
                        }}
                      />
                    </label>
                    {WORK_COVER_OPTIONS.map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setProjectImageUrl(opt.src)}
                        className="h-9 w-12 cursor-pointer overflow-hidden rounded-lg border border-slate-200 transition-transform hover:scale-105 dark:border-slate-700"
                        title={opt.label}
                      >
                        <img
                          src={opt.src}
                          alt={opt.label}
                          className="h-full w-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                {editingProject ? (
                  <button
                    type="button"
                    disabled={busyId === editingProject.id}
                    onClick={() => {
                      void handleDeleteFullProject(editingProject.id).then(() =>
                        setShowProjectModal(false),
                      );
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowProjectModal(false)}
                    className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={projectSaving}
                    className="header-btn-3d inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-900 px-5 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-60 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100"
                  >
                    {projectSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {editingProject ? 'Save Changes' : 'Save Project'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Work Modal (includes existing Work List with delete icons) */}
      {showWorkModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          onClick={() => setShowWorkModal(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="work-modal-title"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="card-3d-surface thin-scroll max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2
                  id="work-modal-title"
                  className="text-lg font-bold text-slate-900 dark:text-white"
                >
                  Add Work
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Add a new work item or manage existing entries.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={workAutoFilling || workSaving}
                  onClick={() => void handleAutoFillWork()}
                  className="header-btn-3d inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-3 py-2 text-xs font-bold text-white shadow-sm transition-opacity hover:opacity-95 disabled:opacity-60"
                >
                  {workAutoFilling ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  Auto Fill
                </button>
                <button
                  type="button"
                  onClick={() => setShowWorkModal(false)}
                  aria-label="Close modal"
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {workFormError && (
              <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-300">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{workFormError}</span>
              </div>
            )}

            <form onSubmit={(e) => void handleSaveWork(e)} className="space-y-4">
              <div>
                <label className={labelClass}>Work Name</label>
                <input
                  type="text"
                  required
                  value={workNameInput}
                  onChange={(e) => setWorkNameInput(e.target.value)}
                  placeholder="e.g. Campus Photo Verification"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Description</label>
                <textarea
                  rows={2}
                  value={workDescInput}
                  onChange={(e) => setWorkDescInput(e.target.value)}
                  placeholder="Short description of this work item..."
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Work Image</label>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex h-16 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800">
                    {workImageUrl ? (
                      <img
                        src={workImageUrl}
                        alt="Work preview"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <ImagePlus className="h-5 w-5 text-slate-400" />
                    )}
                  </div>
                  <div className="flex flex-1 flex-wrap items-center gap-2">
                    <label className="header-btn-3d inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {workUploadingImg ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Upload className="h-3.5 w-3.5" />
                      )}
                      Upload
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="sr-only"
                        onChange={(e: ChangeEvent<HTMLInputElement>) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            void handleImageUpload(
                              file,
                              setWorkUploadingImg,
                              setWorkImageUrl,
                              setWorkFormError,
                            );
                          }
                          e.target.value = '';
                        }}
                      />
                    </label>
                    {WORK_COVER_OPTIONS.map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setWorkImageUrl(opt.src)}
                        className="h-9 w-12 cursor-pointer overflow-hidden rounded-lg border border-slate-200 transition-transform hover:scale-105 dark:border-slate-700"
                        title={opt.label}
                      >
                        <img
                          src={opt.src}
                          alt={opt.label}
                          className="h-full w-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowWorkModal(false)}
                  className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={workSaving}
                  className="header-btn-3d inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-900 px-5 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-60 dark:bg-white dark:text-slate-900"
                >
                  {workSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save Work
                </button>
              </div>
            </form>

            {/* Existing Work List inside Add Work modal for easy removal */}
            {workList.length > 0 && (
              <div className="mt-5 border-t border-slate-200/80 pt-4 dark:border-slate-800">
                <p className="mb-2.5 text-xs font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                  Existing Work List ({workList.length})
                </p>
                <div className="thin-scroll max-h-44 space-y-2 overflow-y-auto pr-1">
                  {workList.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 dark:border-slate-800 dark:bg-slate-950/40"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            className="h-7 w-10 shrink-0 rounded-md object-cover"
                          />
                        ) : (
                          <div className="flex h-7 w-10 shrink-0 items-center justify-center rounded-md bg-slate-200/70 text-slate-500 dark:bg-slate-800">
                            <Briefcase className="h-3.5 w-3.5" />
                          </div>
                        )}
                        <span className="truncate text-xs font-semibold text-slate-800 dark:text-slate-200">
                          {item.name}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleDeleteWork(item.id)}
                        aria-label={`Remove ${item.name}`}
                        className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Add Employee Modal */}
      {showEmployeeModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          onClick={() => setShowEmployeeModal(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="employee-modal-title"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="card-3d-surface thin-scroll max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2
                  id="employee-modal-title"
                  className="text-lg font-bold text-slate-900 dark:text-white"
                >
                  Add Employee
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Add a new team member to the SI - 26 directory.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={empAutoFilling || empSaving}
                  onClick={() => void handleAutoFillEmployee()}
                  className="header-btn-3d inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-3 py-2 text-xs font-bold text-white shadow-sm transition-opacity hover:opacity-95 disabled:opacity-60"
                >
                  {empAutoFilling ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  Auto Fill
                </button>
                <button
                  type="button"
                  onClick={() => setShowEmployeeModal(false)}
                  aria-label="Close modal"
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {empFormError && (
              <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-300">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{empFormError}</span>
              </div>
            )}

            <form onSubmit={(e) => void handleSaveEmployee(e)} className="space-y-4">
              {/* Photo Row */}
              <div className="flex flex-wrap items-center gap-4">
                <AvatarThumb
                  src={empForm.avatarUrl}
                  name={empForm.fullName || 'New Employee'}
                  role="employee"
                  sizeClass="h-16 w-16"
                  textClass="text-lg"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <label className="header-btn-3d inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    {empUploadingImg ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" />
                    )}
                    Upload Photo
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      onChange={(e: ChangeEvent<HTMLInputElement>) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          void handleImageUpload(
                            file,
                            setEmpUploadingImg,
                            (url) => setEmpForm((prev) => ({ ...prev, avatarUrl: url })),
                            setEmpFormError,
                          );
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setEmpForm((prev) => ({
                        ...prev,
                        avatarUrl: resolveEmployeePortrait(undefined),
                      }))
                    }
                    className="cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    Cycle Portrait
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>Full Name</label>
                  <input
                    type="text"
                    required
                    value={empForm.fullName}
                    onChange={(e) =>
                      setEmpForm((prev) => ({ ...prev, fullName: e.target.value }))
                    }
                    placeholder="e.g. Rahul Verma"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Employee ID</label>
                  <input
                    type="text"
                    value={empForm.employeeId}
                    onChange={(e) =>
                      setEmpForm((prev) => ({ ...prev, employeeId: e.target.value }))
                    }
                    placeholder={nextEmployeeCode}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Department</label>
                  <input
                    type="text"
                    value={empForm.department}
                    onChange={(e) =>
                      setEmpForm((prev) => ({ ...prev, department: e.target.value }))
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Designation</label>
                  <input
                    type="text"
                    value={empForm.designation}
                    onChange={(e) =>
                      setEmpForm((prev) => ({ ...prev, designation: e.target.value }))
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Email</label>
                  <input
                    type="email"
                    value={empForm.email}
                    onChange={(e) =>
                      setEmpForm((prev) => ({ ...prev, email: e.target.value }))
                    }
                    placeholder="name@si26.org"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Phone</label>
                  <input
                    type="text"
                    value={empForm.phone}
                    onChange={(e) =>
                      setEmpForm((prev) => ({ ...prev, phone: e.target.value }))
                    }
                    placeholder="+91 98XXXXXXXX"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Location</label>
                  <input
                    type="text"
                    value={empForm.location}
                    onChange={(e) =>
                      setEmpForm((prev) => ({ ...prev, location: e.target.value }))
                    }
                    placeholder="City, State"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Blood Group</label>
                  <input
                    type="text"
                    value={empForm.bloodGroup}
                    onChange={(e) =>
                      setEmpForm((prev) => ({ ...prev, bloodGroup: e.target.value }))
                    }
                    placeholder="O+"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className={labelClass}>Password (defaults to Full Name)</label>
                <input
                  type="text"
                  value={empForm.password}
                  onChange={(e) =>
                    setEmpForm((prev) => ({ ...prev, password: e.target.value }))
                  }
                  placeholder="Optional custom password"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Short Bio</label>
                <textarea
                  rows={2}
                  value={empForm.bio}
                  onChange={(e) =>
                    setEmpForm((prev) => ({ ...prev, bio: e.target.value }))
                  }
                  placeholder="Brief background or focus area..."
                  className={inputClass}
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowEmployeeModal(false)}
                  className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={empSaving}
                  className="header-btn-3d inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-900 px-5 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-60 dark:bg-white dark:text-slate-900"
                >
                  {empSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save Employee
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
