import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  GitBranch,
  GitCommitHorizontal,
  Loader2,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  UploadCloud,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal.tsx';
import type {
  GitHubAuthStatus,
  GitHubCommitSummary,
  GitHubRepoSummary,
  WorkspaceProject,
} from '../types/workspace.ts';

interface GitHubPageProps {
  activeProject: WorkspaceProject | null;
  githubOAuthConfigured: boolean;
  authStatus: GitHubAuthStatus;
  onRefreshAuthStatus: () => Promise<void>;
}

export function GitHubPage({
  activeProject,
  githubOAuthConfigured,
  authStatus,
  onRefreshAuthStatus,
}: GitHubPageProps) {
  const [connecting, setConnecting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [repos, setRepos] = useState<GitHubRepoSummary[]>([]);
  const [loadingRepos, setLoadingRepos] = useState(false);
  const [selectedRepoFullName, setSelectedRepoFullName] = useState('');
  const [commits, setCommits] = useState<GitHubCommitSummary[]>([]);
  const [loadingCommits, setLoadingCommits] = useState(false);

  const [newRepoName, setNewRepoName] = useState('');
  const [newRepoDescription, setNewRepoDescription] = useState('');
  const [newRepoPrivate, setNewRepoPrivate] = useState(false);
  const [confirmCreateRepoOpen, setConfirmCreateRepoOpen] = useState(false);
  const [creatingRepo, setCreatingRepo] = useState(false);

  const [branch, setBranch] = useState('main');
  const [commitMessage, setCommitMessage] = useState('Add project files from OpenForge AI');
  const [pushing, setPushing] = useState(false);
  const [pushResult, setPushResult] = useState<{
    commitSha: string;
    htmlUrl: string;
    branch: string;
    filesCommitted: number;
  } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  const loadRepos = useCallback(async () => {
    setLoadingRepos(true);
    setActionError(null);
    try {
      const resp = await fetch('/api/github/repos', { credentials: 'include' });
      const data = (await resp.json()) as { repos?: GitHubRepoSummary[]; error?: string };
      if (!resp.ok || !data.repos) {
        throw new Error(data.error || 'Failed to load repositories');
      }
      setRepos(data.repos);
      if (data.repos.length > 0) {
        setSelectedRepoFullName((prev) =>
          prev && data.repos!.some((r) => r.full_name === prev) ? prev : data.repos![0].full_name,
        );
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to fetch repositories.');
    } finally {
      setLoadingRepos(false);
    }
  }, []);

  const loadCommits = useCallback(async (repo: GitHubRepoSummary) => {
    setLoadingCommits(true);
    try {
      const resp = await fetch(
        `/api/github/repos/${encodeURIComponent(repo.owner.login)}/${encodeURIComponent(repo.name)}/commits?branch=${encodeURIComponent(repo.default_branch)}`,
        { credentials: 'include' },
      );
      const data = (await resp.json()) as { commits?: GitHubCommitSummary[]; error?: string };
      if (!resp.ok) {
        throw new Error(data.error || 'Failed to load commit history.');
      }
      setCommits(data.commits || []);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to load commits.');
      setCommits([]);
    } finally {
      setLoadingCommits(false);
    }
  }, []);

  useEffect(() => {
    if (authStatus.connected) {
      void loadRepos();
    } else {
      setRepos([]);
      setCommits([]);
      setSelectedRepoFullName('');
    }
  }, [authStatus.connected, loadRepos]);

  const selectedRepo = repos.find((r) => r.full_name === selectedRepoFullName) || null;

  useEffect(() => {
    if (selectedRepo) {
      setBranch(selectedRepo.default_branch || 'main');
      void loadCommits(selectedRepo);
    }
  }, [selectedRepo?.full_name]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (!popupRef.current || event.source !== popupRef.current) return;
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setAuthError(null);
        void onRefreshAuthStatus();
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setAuthError(event.data.error || 'GitHub authentication failed.');
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [onRefreshAuthStatus]);

  const handleConnect = async () => {
    setAuthError(null);
    setConnecting(true);
    try {
      const resp = await fetch('/api/auth/url', { credentials: 'include' });
      const data = (await resp.json()) as { url?: string; error?: string };
      if (!resp.ok || !data.url) {
        throw new Error(data.error || 'Failed to initialize GitHub OAuth.');
      }

      const popup = window.open(data.url, 'oauth_popup', 'width=620,height=720');
      if (!popup) {
        setConnecting(false);
        setAuthError('Please allow popups for this site to sign in with GitHub.');
        return;
      }

      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        await onRefreshAuthStatus();
      }, 500);
    } catch (err) {
      setConnecting(false);
      setAuthError(err instanceof Error ? err.message : 'Unable to start GitHub sign-in.');
    }
  };

  const handleDisconnect = async () => {
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
    });
    setPushResult(null);
    await onRefreshAuthStatus();
  };

  const handleRequestCreateRepo = (e: FormEvent) => {
    e.preventDefault();
    if (!newRepoName.trim()) {
      setActionError('Enter a repository name before creating.');
      return;
    }
    setActionError(null);
    setConfirmCreateRepoOpen(true);
  };

  const handleConfirmCreateRepo = async () => {
    setCreatingRepo(true);
    setActionError(null);
    try {
      const resp = await fetch('/api/github/repos', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newRepoName.trim(),
          description: newRepoDescription.trim(),
          isPrivate: newRepoPrivate,
        }),
      });
      const data = (await resp.json()) as { repo?: GitHubRepoSummary; error?: string };
      if (!resp.ok || !data.repo) {
        throw new Error(data.error || 'Failed to create repository on GitHub.');
      }
      setConfirmCreateRepoOpen(false);
      setNewRepoName('');
      setNewRepoDescription('');
      await loadRepos();
      setSelectedRepoFullName(data.repo.full_name);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Repository creation failed.');
      setConfirmCreateRepoOpen(false);
    } finally {
      setCreatingRepo(false);
    }
  };

  const handlePushProject = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedRepo || !activeProject) return;
    if (!commitMessage.trim()) {
      setActionError('Enter a commit message before pushing.');
      return;
    }

    setPushing(true);
    setActionError(null);
    setPushResult(null);

    try {
      const resp = await fetch(
        `/api/github/repos/${encodeURIComponent(selectedRepo.owner.login)}/${encodeURIComponent(selectedRepo.name)}/push`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            branch: branch.trim() || 'main',
            message: commitMessage.trim(),
            files: activeProject.files,
          }),
        },
      );
      const data = (await resp.json()) as {
        result?: {
          commitSha: string;
          htmlUrl: string;
          branch: string;
          filesCommitted: number;
        };
        error?: string;
      };
      if (!resp.ok || !data.result) {
        throw new Error(data.error || `GitHub push failed (${resp.status})`);
      }

      setPushResult(data.result);
      await loadCommits(selectedRepo);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to push project files.');
    } finally {
      setPushing(false);
    }
  };

  const callbackUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/auth/callback` : '/auth/callback';

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            GitHub Integration
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Connect via OAuth 2.0, create repositories with confirmation, push project commits, and inspect commit history.
          </p>
        </div>

        {authStatus.connected && authStatus.user ? (
          <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2 dark:border-slate-800 dark:bg-[#111827]">
            <img
              src={authStatus.user.avatar_url}
              alt={`${authStatus.user.login} avatar`}
              referrerPolicy="no-referrer"
              className="h-7 w-7 rounded-full object-cover"
            />
            <div className="text-xs">
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                @{authStatus.user.login}
              </div>
              <div className="text-slate-500 dark:text-slate-400">Connected</div>
            </div>
            <button
              type="button"
              onClick={() => void handleDisconnect()}
              className="ml-2 flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Disconnect</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => void handleConnect()}
            disabled={connecting}
            className="flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
          >
            {connecting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <GitBranch className="h-4 w-4" />
            )}
            <span>{connecting ? 'Connecting...' : 'Connect GitHub Account'}</span>
          </button>
        )}
      </div>

      {authError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{authError}</span>
        </div>
      )}

      {!authStatus.connected ? (
        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            OAuth Configuration Reference
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {githubOAuthConfigured
              ? 'GitHub OAuth credentials are configured on the server. Click "Connect GitHub Account" above to sign in.'
              : 'Set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET in Settings > Secrets to enable GitHub OAuth sign-in.'}
          </p>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs dark:border-slate-800 dark:bg-[#0B0F17]">
            <div className="font-medium text-slate-700 dark:text-slate-300">
              Authorization Callback URL
            </div>
            <code className="mt-1 block break-all font-mono text-sky-600 dark:text-sky-400">
              {callbackUrl}
            </code>
          </div>
        </section>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
          {/* Left Column: Repositories + Create Repo */}
          <div className="space-y-6">
            <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Your Repositories
                </h2>
                <button
                  type="button"
                  onClick={() => void loadRepos()}
                  disabled={loadingRepos}
                  className="flex items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingRepos ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              </div>

              {loadingRepos && repos.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">Loading repositories...</p>
              ) : repos.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">
                  No repositories found. Create a new repository below.
                </p>
              ) : (
                <div className="mt-3 max-h-72 space-y-2 overflow-y-auto pr-1">
                  {repos.map((repo) => {
                    const selected = repo.full_name === selectedRepoFullName;
                    return (
                      <button
                        key={repo.id}
                        type="button"
                        onClick={() => setSelectedRepoFullName(repo.full_name)}
                        className={`flex w-full items-center justify-between rounded-lg border p-3 text-left transition-colors ${
                          selected
                            ? 'border-sky-500 bg-sky-500/10'
                            : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                              {repo.full_name}
                            </span>
                            {repo.private && (
                              <Lock className="h-3 w-3 shrink-0 text-slate-400" />
                            )}
                          </div>
                          {repo.description && (
                            <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                              {repo.description}
                            </p>
                          )}
                        </div>
                        <span className="ml-3 shrink-0 font-mono text-[11px] text-slate-400">
                          {repo.default_branch}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            <form
              onSubmit={handleRequestCreateRepo}
              className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]"
            >
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Create New Repository
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400">
                    Repository Name
                  </label>
                  <input
                    type="text"
                    value={newRepoName}
                    onChange={(e) => setNewRepoName(e.target.value)}
                    placeholder="my-openforge-project"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B0F17] dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400">
                    Description (optional)
                  </label>
                  <input
                    type="text"
                    value={newRepoDescription}
                    onChange={(e) => setNewRepoDescription(e.target.value)}
                    placeholder="Built with OpenForge AI"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B0F17] dark:text-slate-100"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between pt-1">
                <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={newRepoPrivate}
                    onChange={(e) => setNewRepoPrivate(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>Private repository</span>
                </label>

                <button
                  type="submit"
                  className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Create Repository</span>
                </button>
              </div>
            </form>
          </div>

          {/* Right Column: Push Active Project + Commit History */}
          <div className="space-y-6">
            <form
              onSubmit={handlePushProject}
              className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Commit &amp; Push Active Project
                </h2>
                {selectedRepo && (
                  <a
                    href={selectedRepo.html_url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 text-xs text-sky-600 hover:underline dark:text-sky-400"
                  >
                    <span>Open on GitHub</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>

              {!activeProject ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Select a project in the Project Library or Code Editor to push its files.
                </p>
              ) : (
                <>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs dark:border-slate-800 dark:bg-[#0B0F17]">
                    <div className="font-semibold text-slate-800 dark:text-slate-200">
                      {activeProject.name}
                    </div>
                    <div className="mt-0.5 text-slate-500 dark:text-slate-400">
                      {Object.keys(activeProject.files).length} files ready to commit
                      {selectedRepo ? ` → ${selectedRepo.full_name}` : ''}
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-[140px_1fr]">
                    <div>
                      <label className="block text-xs font-medium text-slate-500 dark:text-slate-400">
                        Branch
                      </label>
                      <input
                        type="text"
                        value={branch}
                        onChange={(e) => setBranch(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B0F17] dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-500 dark:text-slate-400">
                        Commit Message
                      </label>
                      <input
                        type="text"
                        value={commitMessage}
                        onChange={(e) => setCommitMessage(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B0F17] dark:text-slate-100"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={pushing || !selectedRepo}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
                  >
                    {pushing ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Pushing Commit to GitHub...</span>
                      </>
                    ) : (
                      <>
                        <UploadCloud className="h-4 w-4" />
                        <span>Commit &amp; Push Files</span>
                      </>
                    )}
                  </button>
                </>
              )}

              {actionError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
                >
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{actionError}</span>
                </div>
              )}

              {pushResult && (
                <div className="flex items-start gap-2 rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <div className="font-semibold">
                      Pushed {pushResult.filesCommitted} files to {pushResult.branch}
                    </div>
                    <a
                      href={pushResult.htmlUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-flex items-center gap-1 font-mono underline"
                    >
                      <span>Commit {pushResult.commitSha.slice(0, 7)}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              )}
            </form>

            {/* Commit History */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Recent Commit History
              </h2>
              {loadingCommits ? (
                <p className="mt-3 text-xs text-slate-500">Loading commits...</p>
              ) : commits.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                  {selectedRepo ? 'No commits on this branch yet.' : 'Select a repository to view commits.'}
                </p>
              ) : (
                <ul className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-1">
                  {commits.map((c) => (
                    <li
                      key={c.sha}
                      className="rounded-lg border border-slate-100 p-2.5 text-xs dark:border-slate-800"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="flex items-center gap-1.5 font-medium text-slate-900 dark:text-slate-100">
                          <GitCommitHorizontal className="h-3.5 w-3.5 shrink-0 text-sky-500" />
                          <span className="line-clamp-1">{c.message.split('\n')[0]}</span>
                        </span>
                        <a
                          href={c.html_url}
                          target="_blank"
                          rel="noreferrer"
                          className="shrink-0 font-mono text-[11px] text-sky-600 hover:underline dark:text-sky-400"
                        >
                          {c.sha.slice(0, 7)}
                        </a>
                      </div>
                      <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        {c.authorName} · {c.date ? new Date(c.date).toLocaleString() : ''}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}

      <ConfirmModal
        open={confirmCreateRepoOpen}
        title="Confirm GitHub repository creation"
        description={`Create a new ${newRepoPrivate ? 'private' : 'public'} repository named "${newRepoName.trim()}" under your GitHub account?`}
        confirmLabel="Create Repository"
        busy={creatingRepo}
        onConfirm={() => void handleConfirmCreateRepo()}
        onCancel={() => setConfirmCreateRepoOpen(false)}
      />
    </div>
  );
}
