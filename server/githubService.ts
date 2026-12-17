const GITHUB_API_BASE = 'https://api.github.com';
const SAFE_SEGMENT_RE = /^[A-Za-z0-9._-]+$/;

export class GitHubApiError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 500) {
    super(message);
    this.name = 'GitHubApiError';
    this.statusCode = statusCode;
  }
}

export interface GitHubUser {
  login: string;
  name: string | null;
  avatar_url: string;
  html_url: string;
}

export interface GitHubRepoSummary {
  id: number;
  name: string;
  full_name: string;
  private: boolean;
  html_url: string;
  description: string | null;
  default_branch: string;
  updated_at: string;
  owner: {
    login: string;
  };
}

export interface GitHubCommitSummary {
  sha: string;
  html_url: string;
  message: string;
  authorName: string;
  date: string;
}

function assertSafeSegment(value: string, label: string): string {
  if (!SAFE_SEGMENT_RE.test(value) || value === '.' || value === '..') {
    throw new GitHubApiError(`Invalid ${label} parameter.`, 400);
  }
  return value;
}

function sanitizeRepoFilePath(rawPath: string): string {
  const cleaned = rawPath.replace(/\\/g, '/').replace(/^\/+/, '').trim();
  if (!cleaned || cleaned.includes('..') || cleaned.includes('\0')) {
    throw new GitHubApiError(`Invalid file path: ${rawPath}`, 400);
  }
  return cleaned;
}

async function githubFetch<T>(
  token: string,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${GITHUB_API_BASE}${path}`, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'OpenForge-AI',
      ...(init.headers || {}),
    },
  });

  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { message: text };
    }
  }

  if (!response.ok) {
    const errMsg =
      typeof data === 'object' &&
      data !== null &&
      'message' in data &&
      typeof (data as { message?: unknown }).message === 'string'
        ? (data as { message: string }).message
        : `GitHub API error (${response.status})`;
    throw new GitHubApiError(errMsg, response.status);
  }

  return data as T;
}

export async function fetchGitHubUser(token: string): Promise<GitHubUser> {
  return githubFetch<GitHubUser>(token, '/user');
}

export async function listGitHubRepos(token: string): Promise<GitHubRepoSummary[]> {
  return githubFetch<GitHubRepoSummary[]>(
    token,
    '/user/repos?sort=updated&affiliation=owner,collaborator&per_page=50',
  );
}

export async function createGitHubRepo(
  token: string,
  params: { name: string; description?: string; isPrivate?: boolean },
): Promise<GitHubRepoSummary> {
  const repoName = params.name.trim();
  if (!/^[A-Za-z0-9._-]{1,100}$/.test(repoName)) {
    throw new GitHubApiError(
      'Repository name must be 1-100 characters using letters, numbers, dots, underscores, or hyphens.',
      400,
    );
  }

  return githubFetch<GitHubRepoSummary>(token, '/user/repos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: repoName,
      description: (params.description || '').trim(),
      private: Boolean(params.isPrivate),
      auto_init: true,
    }),
  });
}

export async function listRepoCommits(
  token: string,
  owner: string,
  repo: string,
  branch?: string,
): Promise<GitHubCommitSummary[]> {
  const safeOwner = assertSafeSegment(owner, 'owner');
  const safeRepo = assertSafeSegment(repo, 'repo');
  const query = branch ? `?sha=${encodeURIComponent(branch)}&per_page=20` : '?per_page=20';

  try {
    const raw = await githubFetch<
      Array<{
        sha: string;
        html_url: string;
        commit: {
          message: string;
          author?: { name?: string; date?: string };
        };
      }>
    >(token, `/repos/${safeOwner}/${safeRepo}/commits${query}`);

    return raw.map((item) => ({
      sha: item.sha,
      html_url: item.html_url,
      message: item.commit.message,
      authorName: item.commit.author?.name || 'Unknown',
      date: item.commit.author?.date || '',
    }));
  } catch (err) {
    if (err instanceof GitHubApiError && err.statusCode === 409) {
      // GitHub returns 409 "Git Repository is empty." when a repo has zero commits.
      return [];
    }
    throw err;
  }
}

export async function pushFilesToGitHubRepo(
  token: string,
  params: {
    owner: string;
    repo: string;
    branch: string;
    message: string;
    files: Record<string, string>;
  },
): Promise<{
  commitSha: string;
  htmlUrl: string;
  branch: string;
  filesCommitted: number;
}> {
  const safeOwner = assertSafeSegment(params.owner, 'owner');
  const safeRepo = assertSafeSegment(params.repo, 'repo');
  const safeBranch = params.branch.trim() || 'main';
  if (!/^[A-Za-z0-9._/-]+$/.test(safeBranch) || safeBranch.includes('..')) {
    throw new GitHubApiError('Invalid branch name.', 400);
  }
  const commitMessage = params.message.trim();
  if (!commitMessage) {
    throw new GitHubApiError('Commit message is required.', 400);
  }

  const entries = Object.entries(params.files).map(([filePath, content]) => ({
    path: sanitizeRepoFilePath(filePath),
    content,
  }));

  if (entries.length === 0) {
    throw new GitHubApiError('Cannot push an empty project.', 400);
  }

  // Check if target branch ref exists.
  let headCommitSha: string | null = null;
  let baseTreeSha: string | null = null;

  try {
    const refData = await githubFetch<{ object: { sha: string } }>(
      token,
      `/repos/${safeOwner}/${safeRepo}/git/ref/heads/${encodeURIComponent(safeBranch)}`,
    );
    headCommitSha = refData.object.sha;

    const commitData = await githubFetch<{ tree: { sha: string } }>(
      token,
      `/repos/${safeOwner}/${safeRepo}/git/commits/${headCommitSha}`,
    );
    baseTreeSha = commitData.tree.sha;
  } catch (err) {
    if (!(err instanceof GitHubApiError && (err.statusCode === 404 || err.statusCode === 409))) {
      throw err;
    }
    // Repository may be completely empty (0 commits). Initialize with first file via Contents API.
    const firstFile = entries[0];
    const initResp = await githubFetch<{ commit: { sha: string; html_url: string } }>(
      token,
      `/repos/${safeOwner}/${safeRepo}/contents/${firstFile.path.split('/').map(encodeURIComponent).join('/')}`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: entries.length === 1 ? commitMessage : `Initialize repository with ${firstFile.path}`,
          content: Buffer.from(firstFile.content, 'utf8').toString('base64'),
          branch: safeBranch,
        }),
      },
    );

    if (entries.length === 1) {
      return {
        commitSha: initResp.commit.sha,
        htmlUrl: `https://github.com/${safeOwner}/${safeRepo}/commit/${initResp.commit.sha}`,
        branch: safeBranch,
        filesCommitted: 1,
      };
    }

    headCommitSha = initResp.commit.sha;
    const commitData = await githubFetch<{ tree: { sha: string } }>(
      token,
      `/repos/${safeOwner}/${safeRepo}/git/commits/${headCommitSha}`,
    );
    baseTreeSha = commitData.tree.sha;
  }

  // Create blobs for every file so UTF-8 & large files are preserved cleanly.
  const treeItems: Array<{ path: string; mode: '100644'; type: 'blob'; sha: string }> = [];
  for (const file of entries) {
    const blob = await githubFetch<{ sha: string }>(
      token,
      `/repos/${safeOwner}/${safeRepo}/git/blobs`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: Buffer.from(file.content, 'utf8').toString('base64'),
          encoding: 'base64',
        }),
      },
    );
    treeItems.push({
      path: file.path,
      mode: '100644',
      type: 'blob',
      sha: blob.sha,
    });
  }

  const createdTree = await githubFetch<{ sha: string }>(
    token,
    `/repos/${safeOwner}/${safeRepo}/git/trees`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        base_tree: baseTreeSha || undefined,
        tree: treeItems,
      }),
    },
  );

  const createdCommit = await githubFetch<{ sha: string; html_url: string }>(
    token,
    `/repos/${safeOwner}/${safeRepo}/git/commits`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: commitMessage,
        tree: createdTree.sha,
        parents: headCommitSha ? [headCommitSha] : [],
      }),
    },
  );

  await githubFetch<{ ref: string }>(
    token,
    `/repos/${safeOwner}/${safeRepo}/git/refs/heads/${encodeURIComponent(safeBranch)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sha: createdCommit.sha,
        force: false,
      }),
    },
  );

  return {
    commitSha: createdCommit.sha,
    htmlUrl: createdCommit.html_url || `https://github.com/${safeOwner}/${safeRepo}/commit/${createdCommit.sha}`,
    branch: safeBranch,
    filesCommitted: entries.length,
  };
}
