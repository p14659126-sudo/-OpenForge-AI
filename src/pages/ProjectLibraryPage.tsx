import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Check,
  Copy,
  Download,
  Edit3,
  FolderOpen,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal.tsx';
import { importProjectFromZip } from '../lib/zipUtils.ts';
import type { ProjectFramework, WorkspaceProject } from '../types/workspace.ts';

interface ProjectLibraryPageProps {
  projects: WorkspaceProject[];
  activeProjectId: string | null;
  onSelectProject: (id: string, openEditor?: boolean) => void;
  onCreateProject: (params: {
    name: string;
    description: string;
    framework: ProjectFramework;
    entryFile?: string;
    files?: Record<string, string>;
    source?: WorkspaceProject['source'];
  }) => Promise<WorkspaceProject>;
  onRenameProject: (id: string, newName: string) => Promise<void>;
  onDuplicateProject: (project: WorkspaceProject) => Promise<void>;
  onDeleteProject: (id: string) => Promise<void>;
  onExportProject: (project: WorkspaceProject) => void;
}

export function ProjectLibraryPage({
  projects,
  activeProjectId,
  onSelectProject,
  onCreateProject,
  onRenameProject,
  onDuplicateProject,
  onDeleteProject,
  onExportProject,
}: ProjectLibraryPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterFramework, setFilterFramework] = useState<'all' | ProjectFramework>('all');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newFramework, setNewFramework] = useState<ProjectFramework>('react');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<WorkspaceProject | null>(null);
  const [busyDelete, setBusyDelete] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusSuccess, setStatusSuccess] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filtered = projects.filter((p) => {
    if (filterFramework !== 'all' && p.framework !== filterFramework) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      p.description.toLowerCase().includes(q)
    );
  });

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      setStatusError('Project name cannot be empty.');
      return;
    }
    setStatusError(null);
    const created = await onCreateProject({
      name: trimmed,
      description: newDescription.trim() || 'Custom workspace project.',
      framework: newFramework,
      source: 'blank',
    });
    setNewName('');
    setNewDescription('');
    setShowCreateForm(false);
    setStatusSuccess(`Created "${created.name}".`);
    onSelectProject(created.id, true);
  };

  const handleRenameSubmit = async (id: string) => {
    const trimmed = editingName.trim();
    if (!trimmed) return;
    await onRenameProject(id, trimmed);
    setEditingId(null);
    setEditingName('');
  };

  const handleZipUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setStatusError(null);
    setStatusSuccess(null);
    try {
      const imported = await importProjectFromZip(file);
      const saved = await onCreateProject({
        name: imported.name,
        description: imported.description,
        framework: imported.framework,
        entryFile: imported.entryFile,
        files: imported.files,
        source: 'imported',
      });
      setStatusSuccess(
        `Imported "${saved.name}" (${Object.keys(saved.files).length} files).`,
      );
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Failed to import ZIP archive.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusyDelete(true);
    try {
      await onDeleteProject(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setBusyDelete(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Project Library
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Manage locally persisted IndexedDB projects, import ZIP archives, duplicate templates, or export bundles.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".zip,application/zip"
            onChange={(e) => void handleZipUpload(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Upload className="h-4 w-4" />
            <span>Import ZIP</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowCreateForm((v) => !v);
              setStatusError(null);
            }}
            className="flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700"
          >
            <Plus className="h-4 w-4" />
            <span>New Project</span>
          </button>
        </div>
      </div>

      {statusError && (
        <div
          role="alert"
          className="rounded-lg border border-red-300 bg-red-50 px-4 py-2.5 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
        >
          {statusError}
        </div>
      )}

      {statusSuccess && (
        <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
          {statusSuccess}
        </div>
      )}

      {/* Create Blank Project Drawer */}
      {showCreateForm && (
        <form
          onSubmit={handleCreateSubmit}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Create New Project
            </h2>
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="rounded p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400">
                Project Name
              </label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g., Metrics Workbench"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#0B0F17] dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400">
                Framework
              </label>
              <select
                value={newFramework}
                onChange={(e) => setNewFramework(e.target.value as ProjectFramework)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B0F17] dark:text-slate-100"
              >
                <option value="react">React + TypeScript</option>
                <option value="html">HTML / CSS / JS</option>
                <option value="game">2D Canvas Game</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400">
                Description
              </label>
              <input
                type="text"
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="Short summary..."
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#0B0F17] dark:text-slate-100"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 dark:border-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700"
            >
              Create &amp; Open
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search projects by name or description..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-800 dark:bg-[#111827] dark:text-slate-100"
          />
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-[#111827]">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'react', label: 'React' },
              { id: 'html', label: 'HTML / JS' },
              { id: 'game', label: '2D Games' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterFramework(tab.id)}
              className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                filterFramework === tab.id
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Project List */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-700 dark:bg-[#111827]">
          <FolderOpen className="mx-auto h-8 w-8 text-slate-400" />
          <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
            {projects.length === 0 ? 'Your Project Library is empty' : 'No matching projects'}
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {projects.length === 0
              ? 'Create a new project or import an existing project ZIP archive.'
              : 'Try clearing your search filter or switching project types.'}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-[#0E1420] dark:text-slate-400">
                  <th className="px-4 py-3">Project</th>
                  <th className="px-4 py-3">Framework</th>
                  <th className="px-4 py-3 text-right">Files</th>
                  <th className="px-4 py-3">Updated</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filtered.map((project) => {
                  const isEditing = editingId === project.id;
                  const isActive = project.id === activeProjectId;
                  return (
                    <tr
                      key={project.id}
                      className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-3">
                        {isEditing ? (
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={editingName}
                              onChange={(e) => setEditingName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') void handleRenameSubmit(project.id);
                                if (e.key === 'Escape') setEditingId(null);
                              }}
                              autoFocus
                              className="rounded border border-sky-500 bg-white px-2 py-1 text-sm text-slate-900 focus:outline-none dark:bg-slate-900 dark:text-slate-100"
                            />
                            <button
                              type="button"
                              onClick={() => void handleRenameSubmit(project.id)}
                              aria-label="Save name"
                              className="rounded bg-sky-600 p-1 text-white"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              aria-label="Cancel rename"
                              className="rounded border border-slate-300 p-1 text-slate-500 dark:border-slate-700"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => onSelectProject(project.id, true)}
                                className="font-semibold text-slate-900 hover:text-sky-600 dark:text-slate-100 dark:hover:text-sky-400"
                              >
                                {project.name}
                              </button>
                              {isActive && (
                                <span className="text-xs font-medium text-sky-600 dark:text-sky-400">
                                  Active
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 line-clamp-1 text-xs text-slate-500 dark:text-slate-400">
                              {project.description}
                            </p>
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                        {project.framework === 'react'
                          ? 'React + TS'
                          : project.framework === 'game'
                            ? '2D Game'
                            : 'HTML / JS'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                        {Object.keys(project.files).length}
                      </td>
                      <td className="px-4 py-3 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        {new Date(project.updatedAt).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onSelectProject(project.id, true)}
                            className="whitespace-nowrap shrink-0 rounded-md bg-slate-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-800 dark:bg-sky-600 dark:hover:bg-sky-700"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(project.id);
                              setEditingName(project.name);
                            }}
                            title="Rename project"
                            aria-label={`Rename ${project.name}`}
                            className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void onDuplicateProject(project)}
                            title="Duplicate project"
                            aria-label={`Duplicate ${project.name}`}
                            className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onExportProject(project)}
                            title="Export ZIP"
                            aria-label={`Export ${project.name} as ZIP`}
                            className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(project)}
                            title="Delete project"
                            aria-label={`Delete ${project.name}`}
                            className="rounded-md border border-slate-200 p-1.5 text-red-600 hover:bg-red-50 dark:border-slate-700 dark:text-red-400 dark:hover:bg-red-950/40"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete project?"
        description={
          deleteTarget
            ? `Permanently delete "${deleteTarget.name}" and all ${Object.keys(deleteTarget.files).length} source files from local IndexedDB storage? This cannot be undone.`
            : ''
        }
        confirmLabel="Delete Project"
        destructive
        busy={busyDelete}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
