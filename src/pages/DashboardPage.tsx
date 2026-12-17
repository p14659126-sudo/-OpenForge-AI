import {
  ArrowRight,
  Code2,
  Download,
  FolderPlus,
  Gamepad2,
  Plus,
  Wand2,
} from 'lucide-react';
import type { NavPage, WorkspaceProject } from '../types/workspace.ts';

interface DashboardPageProps {
  projects: WorkspaceProject[];
  activeProjectId: string | null;
  aiConfigured: boolean;
  githubConnected: boolean;
  onNavigate: (page: NavPage) => void;
  onSelectProject: (id: string, openEditor?: boolean) => void;
  onCreateBlankProject: () => void;
  onExportProject: (project: WorkspaceProject) => void;
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

function frameworkLabel(fw: WorkspaceProject['framework']): string {
  if (fw === 'react') return 'React + TS';
  if (fw === 'game') return '2D Canvas Game';
  return 'HTML / CSS / JS';
}

export function DashboardPage({
  projects,
  activeProjectId,
  aiConfigured,
  githubConnected,
  onNavigate,
  onSelectProject,
  onCreateBlankProject,
  onExportProject,
}: DashboardPageProps) {
  const reactCount = projects.filter((p) => p.framework === 'react').length;
  const gameCount = projects.filter((p) => p.framework === 'game').length;
  const recentProjects = projects.slice(0, 6);

  return (
    <div className="mx-auto max-w-6xl space-y-8 p-6">
      {/* Hero / Workspace Summary */}
      <section className="flex flex-col justify-between gap-6 rounded-xl border border-slate-200 bg-white p-6 md:flex-row md:items-center dark:border-slate-800 dark:bg-[#111827]">
        <div className="max-w-2xl space-y-2">
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Build, preview, and ship web apps and 2D games locally
          </h1>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Generate multi-file projects with Gemini AI, inspect and edit source code in Monaco,
            test inside a sandboxed browser runtime, export ZIP archives, or push commits to GitHub.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-500 dark:text-slate-400">
            <span>AI Backend: {aiConfigured ? 'Configured' : 'Requires GEMINI_API_KEY'}</span>
            <span aria-hidden="true">·</span>
            <span>GitHub OAuth: {githubConnected ? 'Connected' : 'Not connected'}</span>
            <span aria-hidden="true">·</span>
            <span>Storage: IndexedDB (Browser Local)</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('generator')}
            className="flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-700 focus-visible:outline-2 focus-visible:outline-sky-500"
          >
            <Wand2 className="h-4 w-4" />
            <span>Generate App</span>
          </button>
          <button
            type="button"
            onClick={onCreateBlankProject}
            className="flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-sky-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Plus className="h-4 w-4" />
            <span>New Project</span>
          </button>
        </div>
      </section>

      {/* Real Workspace Metrics Row */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4" aria-label="Workspace statistics">
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Saved Projects</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {projects.length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">React Projects</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {reactCount}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">2D Canvas Games</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {gameCount}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Source Files</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {projects.reduce((acc, p) => acc + Object.keys(p.files).length, 0)}
          </div>
        </div>
      </section>

      {/* Quick Start Actions */}
      <section className="grid gap-4 md:grid-cols-3" aria-label="Quick start tools">
        <button
          type="button"
          onClick={() => onNavigate('generator')}
          className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-sky-500/60 dark:border-slate-800 dark:bg-[#111827] dark:hover:border-sky-500/50"
        >
          <div>
            <Wand2 className="h-5 w-5 text-sky-600 dark:text-sky-400" />
            <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
              AI Project Generator
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Describe a web tool, landing page, React app, or arcade game and generate editable multi-file code.
            </p>
          </div>
          <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-sky-600 dark:text-sky-400">
            <span>Open Generator</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('games')}
          className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-sky-500/60 dark:border-slate-800 dark:bg-[#111827] dark:hover:border-sky-500/50"
        >
          <div>
            <Gamepad2 className="h-5 w-5 text-sky-600 dark:text-sky-400" />
            <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
              2D Game Studio
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Play, inspect, and clone Canvas 2D arcade, breakout, snake, and platformer templates.
            </p>
          </div>
          <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-sky-600 dark:text-sky-400">
            <span>Launch Game Studio</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('editor')}
          className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-sky-500/60 dark:border-slate-800 dark:bg-[#111827] dark:hover:border-sky-500/50"
        >
          <div>
            <Code2 className="h-5 w-5 text-sky-600 dark:text-sky-400" />
            <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
              Monaco Code Editor
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Edit files with syntax highlighting, multi-file tabs, search & replace, and live desktop/mobile preview.
            </p>
          </div>
          <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-sky-600 dark:text-sky-400">
            <span>Open Code Editor</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </button>
      </section>

      {/* Recent Projects Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Recent Projects
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('library')}
            className="text-xs font-medium text-sky-600 hover:underline dark:text-sky-400"
          >
            View all in Library
          </button>
        </div>

        {recentProjects.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center dark:border-slate-700 dark:bg-[#111827]">
            <FolderPlus className="h-8 w-8 text-slate-400 dark:text-slate-500" />
            <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
              No projects in your workspace yet
            </h3>
            <p className="mt-1 max-w-md text-sm text-slate-600 dark:text-slate-400">
              Create a blank project, generate one with AI, or clone a 2D game template from the Game Studio.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('generator')}
                className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700"
              >
                Generate with AI
              </button>
              <button
                type="button"
                onClick={onCreateBlankProject}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Create Blank Project
              </button>
            </div>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {recentProjects.map((project) => {
              const isCurrent = project.id === activeProjectId;
              const fileCount = Object.keys(project.files).length;
              return (
                <article
                  key={project.id}
                  className={`flex flex-col justify-between rounded-xl border bg-white p-5 transition-colors dark:bg-[#111827] ${
                    isCurrent
                      ? 'border-sky-500/70'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="truncate text-base font-semibold text-slate-900 dark:text-slate-100">
                        {project.name}
                      </h3>
                      {isCurrent && (
                        <span className="shrink-0 text-xs font-medium text-sky-600 dark:text-sky-400">
                          Active
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>{frameworkLabel(project.framework)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{fileCount} files</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatDate(project.updatedAt)}</span>
                    </div>
                    <p className="mt-2.5 line-clamp-2 text-sm text-slate-600 dark:text-slate-400">
                      {project.description}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => onSelectProject(project.id, true)}
                      className="whitespace-nowrap shrink-0 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 dark:bg-sky-600 dark:hover:bg-sky-700"
                    >
                      Open in Editor
                    </button>
                    <button
                      type="button"
                      onClick={() => onExportProject(project)}
                      title="Export project ZIP"
                      className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>ZIP</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
