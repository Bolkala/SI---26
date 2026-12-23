const GITHUB_API_BASE = 'https://api.github.com';

export const SI26_ROOT_FOLDER = 'SI-26';
export const SI26_SUBFOLDERS = ['draft', 'app data', 'images', 'videos', 'backup'] as const;
export type Si26Subfolder = (typeof SI26_SUBFOLDERS)[number];

const OWNER_RE = /^[a-zA-Z0-9-]+$/;
const REPO_RE = /^[a-zA-Z0-9._-]+$/;
const BRANCH_RE = /^[a-zA-Z0-9._/-]+$/;
const SAFE_SEGMENT_RE = /^[a-zA-Z0-9._ ()-]+$/;

export interface GithubRepoConfig {
  owner: string;
  repo: string;
  branch: string;
}

export interface GithubRepoSummary {
  id: number;
  name: string;
  fullName: string;
  owner: string;
  private: boolean;
  defaultBranch: string;
  htmlUrl: string;
}

function githubHeaders(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'SI-26-App',
  };
}

export function validateRepoConfig(input: {
  owner?: unknown;
  repo?: unknown;
  branch?: unknown;
}): GithubRepoConfig {
  const owner = typeof input.owner === 'string' ? input.owner.trim() : '';
  const repo = typeof input.repo === 'string' ? input.repo.trim() : '';
  const branch = typeof input.branch === 'string' && input.branch.trim() ? input.branch.trim() : 'main';

  if (!owner || !OWNER_RE.test(owner) || owner.length > 64) {
    throw new Error('Invalid GitHub repository owner.');
  }
  if (!repo || !REPO_RE.test(repo) || repo === '.' || repo === '..' || repo.length > 100) {
    throw new Error('Invalid GitHub repository name.');
  }
  if (!BRANCH_RE.test(branch) || branch.includes('..') || branch.startsWith('/') || branch.endsWith('/')) {
    throw new Error('Invalid GitHub branch name.');
  }
  return { owner, repo, branch };
}

export function isValidSubfolder(folder: string): folder is Si26Subfolder {
  return (SI26_SUBFOLDERS as readonly string[]).includes(folder);
}

export function sanitizeFileName(raw: string, fallback = 'file'): string {
  const base = raw.split(/[\\/]/).pop() ?? fallback;
  const cleaned = base
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^\.+/, '')
    .replace(/^_+|_+$/g, '')
    .slice(0, 120);
  if (!cleaned || cleaned === '.' || cleaned === '..') {
    return fallback;
  }
  return cleaned;
}

export function buildSi26Path(folder: string, ...parts: string[]): string {
  if (!isValidSubfolder(folder)) {
    throw new Error('Invalid SI-26 subfolder.');
  }
  const safeParts = parts
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      if (p.includes('..') || p.includes('\\') || p.includes('/') || p.includes('\0')) {
        throw new Error('Invalid path segment.');
      }
      if (!SAFE_SEGMENT_RE.test(p)) {
        return sanitizeFileName(p, 'item');
      }
      return p;
    });
  return [SI26_ROOT_FOLDER, folder, ...safeParts].join('/');
}

export function validateExistingSi26Path(rawPath: string): string {
  const cleaned = rawPath.replace(/\\/g, '/').replace(/^\/+/, '').trim();
  if (!cleaned || cleaned.includes('\0') || cleaned.includes('..')) {
    throw new Error('Invalid SI-26 file path.');
  }
  if (!cleaned.startsWith(`${SI26_ROOT_FOLDER}/`)) {
    throw new Error('Path must reside inside SI-26/.');
  }
  const rest = cleaned.slice(`${SI26_ROOT_FOLDER}/`.length);
  const parts = rest.split('/').filter(Boolean);
  if (parts.length < 1 || !isValidSubfolder(parts[0])) {
    throw new Error('Path must target a valid SI-26 subfolder.');
  }
  return `${SI26_ROOT_FOLDER}/${parts.join('/')}`;
}

function encodeGithubPath(repoPath: string): string {
  return repoPath
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

export function buildRawProxyUrl(cfg: GithubRepoConfig, repoPath: string): string {
  const qs = new URLSearchParams({
    owner: cfg.owner,
    repo: cfg.repo,
    branch: cfg.branch,
    path: repoPath,
  });
  return `/api/github/raw?${qs.toString()}`;
}

export function guessMimeType(repoPath: string): string {
  const lower = repoPath.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.mp4')) return 'video/mp4';
  if (lower.endsWith('.webm')) return 'video/webm';
  if (lower.endsWith('.mov')) return 'video/quicktime';
  if (lower.endsWith('.json')) return 'application/json';
  return 'image/jpeg';
}

export async function fetchGithubUser(token: string): Promise<{
  login: string;
  name: string;
  avatarUrl: string;
}> {
  const resp = await fetch(`${GITHUB_API_BASE}/user`, {
    headers: githubHeaders(token),
  });
  if (!resp.ok) {
    throw new Error(`Failed to fetch GitHub user (${resp.status})`);
  }
  const data = (await resp.json()) as {
    login?: string;
    name?: string | null;
    avatar_url?: string;
  };
  return {
    login: data.login || '',
    name: data.name || data.login || '',
    avatarUrl: data.avatar_url || '',
  };
}

export async function listGithubRepos(token: string): Promise<GithubRepoSummary[]> {
  const resp = await fetch(`${GITHUB_API_BASE}/user/repos?per_page=100&sort=updated&affiliation=owner,collaborator`, {
    headers: githubHeaders(token),
  });
  if (!resp.ok) {
    throw new Error(`Failed to list repositories (${resp.status})`);
  }
  const list = (await resp.json()) as Array<{
    id: number;
    name: string;
    full_name: string;
    owner?: { login?: string };
    private: boolean;
    default_branch?: string;
    html_url: string;
  }>;
  return list.map((r) => ({
    id: r.id,
    name: r.name,
    fullName: r.full_name,
    owner: r.owner?.login || '',
    private: Boolean(r.private),
    defaultBranch: r.default_branch || 'main',
    htmlUrl: r.html_url,
  }));
}

export async function createGithubRepo(
  token: string,
  name: string,
  isPrivate = true,
): Promise<GithubRepoSummary> {
  const cleanName = name.trim().replace(/[^a-zA-Z0-9._-]+/g, '-').slice(0, 100);
  if (!cleanName || !REPO_RE.test(cleanName)) {
    throw new Error('Enter a valid GitHub repository name.');
  }
  const resp = await fetch(`${GITHUB_API_BASE}/user/repos`, {
    method: 'POST',
    headers: {
      ...githubHeaders(token),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: cleanName,
      private: isPrivate,
      auto_init: true,
      description: 'SI-26 app data, media, drafts, Survey Reports, and 2-day backups.',
    }),
  });
  const data = (await resp.json()) as {
    id?: number;
    name?: string;
    full_name?: string;
    owner?: { login?: string };
    private?: boolean;
    default_branch?: string;
    html_url?: string;
    message?: string;
  };
  if (!resp.ok || !data.name || !data.owner?.login) {
    throw new Error(data.message || `Failed to create repository (${resp.status})`);
  }
  return {
    id: data.id || 0,
    name: data.name,
    fullName: data.full_name || `${data.owner.login}/${data.name}`,
    owner: data.owner.login,
    private: Boolean(data.private),
    defaultBranch: data.default_branch || 'main',
    htmlUrl: data.html_url || '',
  };
}

interface GithubFileMeta {
  sha: string;
  content?: string;
  encoding?: string;
  download_url?: string | null;
  html_url?: string;
  size?: number;
}

export async function getGithubFile(
  token: string,
  cfg: GithubRepoConfig,
  repoPath: string,
): Promise<GithubFileMeta | null> {
  const url = `${GITHUB_API_BASE}/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${encodeGithubPath(repoPath)}?ref=${encodeURIComponent(cfg.branch)}`;
  const resp = await fetch(url, {
    headers: githubHeaders(token),
  });
  if (resp.status === 404) {
    return null;
  }
  if (!resp.ok) {
    throw new Error(`GitHub read failed (${resp.status})`);
  }
  const data = (await resp.json()) as GithubFileMeta;
  if (Array.isArray(data)) {
    return null;
  }
  return data;
}

export async function getGithubFileRawBuffer(
  token: string,
  cfg: GithubRepoConfig,
  repoPath: string,
): Promise<{ buffer: Buffer; mimeType: string } | null> {
  const safePath = validateExistingSi26Path(repoPath);
  const url = `${GITHUB_API_BASE}/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${encodeGithubPath(safePath)}?ref=${encodeURIComponent(cfg.branch)}`;
  const resp = await fetch(url, {
    headers: {
      ...githubHeaders(token),
      Accept: 'application/vnd.github.raw+json',
    },
  });
  if (resp.status === 404) {
    return null;
  }
  if (!resp.ok) {
    throw new Error(`GitHub raw read failed (${resp.status})`);
  }
  const arrayBuf = await resp.arrayBuffer();
  return {
    buffer: Buffer.from(arrayBuf),
    mimeType: guessMimeType(safePath),
  };
}

export async function putGithubFile(
  token: string,
  cfg: GithubRepoConfig,
  repoPath: string,
  base64Content: string,
  commitMessage: string,
): Promise<{ sha: string; htmlUrl: string; path: string }> {
  const safePath = validateExistingSi26Path(repoPath);
  const cleanBase64 = base64Content.replace(/\s+/g, '');
  const apiUrl = `${GITHUB_API_BASE}/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${encodeGithubPath(safePath)}`;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const existing = await getGithubFile(token, cfg, safePath);
    const body: Record<string, string> = {
      message: commitMessage,
      content: cleanBase64,
      branch: cfg.branch,
    };
    if (existing?.sha) {
      body['sha'] = existing.sha;
    }

    const resp = await fetch(apiUrl, {
      method: 'PUT',
      headers: {
        ...githubHeaders(token),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (resp.status === 409 && attempt === 0) {
      continue;
    }
    const data = (await resp.json()) as {
      content?: { sha?: string; html_url?: string; path?: string };
      message?: string;
    };
    if (!resp.ok) {
      throw new Error(data.message || `GitHub write failed (${resp.status})`);
    }
    return {
      sha: data.content?.sha || '',
      htmlUrl: data.content?.html_url || '',
      path: data.content?.path || safePath,
    };
  }
  throw new Error('GitHub write conflicted after retry.');
}

export async function deleteGithubFile(
  token: string,
  cfg: GithubRepoConfig,
  repoPath: string,
  commitMessage: string,
): Promise<boolean> {
  const safePath = validateExistingSi26Path(repoPath);
  const existing = await getGithubFile(token, cfg, safePath);
  if (!existing?.sha) {
    return false;
  }
  const apiUrl = `${GITHUB_API_BASE}/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${encodeGithubPath(safePath)}`;
  const resp = await fetch(apiUrl, {
    method: 'DELETE',
    headers: {
      ...githubHeaders(token),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      message: commitMessage,
      sha: existing.sha,
      branch: cfg.branch,
    }),
  });
  if (resp.status === 404) {
    return false;
  }
  if (!resp.ok) {
    const data = (await resp.json().catch(() => ({}))) as { message?: string };
    throw new Error(data.message || `GitHub delete failed (${resp.status})`);
  }
  return true;
}

export async function putGithubJson(
  token: string,
  cfg: GithubRepoConfig,
  repoPath: string,
  payload: unknown,
  commitMessage: string,
): Promise<{ sha: string; htmlUrl: string; path: string }> {
  const b64 = Buffer.from(JSON.stringify(payload, null, 2), 'utf8').toString('base64');
  return putGithubFile(token, cfg, repoPath, b64, commitMessage);
}

export async function getGithubJson<T>(
  token: string,
  cfg: GithubRepoConfig,
  repoPath: string,
): Promise<T | null> {
  const raw = await getGithubFileRawBuffer(token, cfg, repoPath);
  if (!raw) return null;
  try {
    return JSON.parse(raw.buffer.toString('utf8')) as T;
  } catch {
    return null;
  }
}

export async function ensureGithubSi26Folders(
  token: string,
  cfg: GithubRepoConfig,
): Promise<{ folders: string[] }> {
  const created: string[] = [];
  for (const sub of SI26_SUBFOLDERS) {
    const keepPath = buildSi26Path(sub, '.gitkeep');
    const existing = await getGithubFile(token, cfg, keepPath);
    if (!existing) {
      await putGithubFile(
        token,
        cfg,
        keepPath,
        Buffer.from('', 'utf8').toString('base64'),
        `chore(SI-26): initialize ${sub} folder`,
      );
    }
    created.push(`${SI26_ROOT_FOLDER}/${sub}`);
  }
  return { folders: created };
}

export async function listGithubDirNames(
  token: string,
  cfg: GithubRepoConfig,
  folder: Si26Subfolder,
): Promise<string[]> {
  const dirPath = `${SI26_ROOT_FOLDER}/${folder}`;
  const url = `${GITHUB_API_BASE}/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${encodeGithubPath(dirPath)}?ref=${encodeURIComponent(cfg.branch)}`;
  const resp = await fetch(url, { headers: githubHeaders(token) });
  if (!resp.ok) return [];
  const data = (await resp.json()) as unknown;
  if (!Array.isArray(data)) return [];
  return data
    .filter((entry): entry is { name?: string; type?: string } => Boolean(entry && typeof entry === 'object'))
    .filter((entry) => entry.type === 'file' && entry.name && entry.name !== '.gitkeep')
    .map((entry) => String(entry.name));
}

export function extractSi26PathFromUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    if (trimmed.startsWith('/api/github/raw')) {
      const parsed = new URL(trimmed, 'http://localhost');
      const p = parsed.searchParams.get('path');
      return p ? validateExistingSi26Path(p) : null;
    }
    const parsed = new URL(trimmed);
    if (parsed.pathname === '/api/github/raw') {
      const p = parsed.searchParams.get('path');
      return p ? validateExistingSi26Path(p) : null;
    }
  } catch {
    return null;
  }
  return null;
}
