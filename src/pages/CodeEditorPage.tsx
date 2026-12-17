import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import Editor, { type OnMount } from '@monaco-editor/react';
import type * as MonacoType from 'monaco-editor';
import {
  Check,
  Download,
  FileCode2,
  FilePlus2,
  FolderOpen,
  PanelRightClose,
  PanelRightOpen,
  Save,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { LivePreview } from '../components/LivePreview.tsx';
import { detectMonacoLanguage, ensureMonacoConfigured } from '../lib/monacoSetup.ts';
import type { NavPage, WorkspaceProject, WorkspaceSettings } from '../types/workspace.ts';

interface CodeEditorPageProps {
  project: WorkspaceProject | null;
  settings: WorkspaceSettings;
  onSaveProject: (updated: WorkspaceProject) => Promise<void>;
  onExportProject: (project: WorkspaceProject) => void;
  onNavigate: (page: NavPage) => void;
}

ensureMonacoConfigured();

export function CodeEditorPage({
  project,
  settings,
  onSaveProject,
  onExportProject,
  onNavigate,
}: CodeEditorPageProps) {
  const [draftFiles, setDraftFiles] = useState<Record<string, string>>({});
  const [openTabs, setOpenTabs] = useState<string[]>([]);
  const [activeFile, setActiveFile] = useState<string>('');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [showPreview, setShowPreview] = useState(true);
  const [newFileOpen, setNewFileOpen] = useState(false);
  const [newFileName, setNewFileName] = useState('');
  const [fileError, setFileError] = useState<string | null>(null);

  const editorRef = useRef<MonacoType.editor.IStandaloneCodeEditor | null>(null);

  useEffect(() => {
    if (!project) {
      setDraftFiles({});
      setOpenTabs([]);
      setActiveFile('');
      setDirty(false);
      return;
    }

    const keys = Object.keys(project.files).sort();
    const initialFile = project.files[project.entryFile] !== undefined
      ? project.entryFile
      : keys[0] || '';
    setDraftFiles({ ...project.files });
    setOpenTabs(initialFile ? [initialFile] : []);
    setActiveFile(initialFile);
    setDirty(false);
    setFileError(null);
  }, [project?.id]);

  const handleSave = useCallback(async () => {
    if (!project || saving) return;
    setSaving(true);
    try {
      await onSaveProject({
        ...project,
        files: draftFiles,
        updatedAt: new Date().toISOString(),
      });
      setDirty(false);
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 1800);
    } finally {
      setSaving(false);
    }
  }, [project, draftFiles, saving, onSaveProject]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void handleSave();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSave]);

  const handleEditorMount: OnMount = (editor) => {
    editorRef.current = editor;
  };

  const handleOpenFile = (filePath: string) => {
    setActiveFile(filePath);
    if (!openTabs.includes(filePath)) {
      setOpenTabs((prev) => [...prev, filePath]);
    }
  };

  const handleCloseTab = (filePath: string) => {
    const nextTabs = openTabs.filter((t) => t !== filePath);
    setOpenTabs(nextTabs);
    if (activeFile === filePath) {
      setActiveFile(nextTabs[nextTabs.length - 1] || '');
    }
  };

  const handleFileContentChange = (value: string | undefined) => {
    if (!activeFile || value === undefined) return;
    setDraftFiles((prev) => ({ ...prev, [activeFile]: value }));
    setDirty(true);
  };

  const handleCreateFile = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = newFileName.replace(/\\/g, '/').replace(/^\/+/, '').trim();
    if (!cleaned || cleaned.includes('..')) {
      setFileError('Enter a valid relative file path (e.g., src/utils.ts).');
      return;
    }
    if (draftFiles[cleaned] !== undefined) {
      setFileError('A file with that path already exists.');
      return;
    }
    setFileError(null);
    setDraftFiles((prev) => ({ ...prev, [cleaned]: '' }));
    setOpenTabs((prev) => [...prev, cleaned]);
    setActiveFile(cleaned);
    setNewFileName('');
    setNewFileOpen(false);
    setDirty(true);
  };

  const handleDeleteFile = (filePath: string) => {
    const remainingKeys = Object.keys(draftFiles).filter((k) => k !== filePath);
    if (remainingKeys.length === 0) {
      setFileError('A project must keep at least one source file.');
      return;
    }
    setFileError(null);
    const nextFiles = { ...draftFiles };
    delete nextFiles[filePath];
    setDraftFiles(nextFiles);
    const nextTabs = openTabs.filter((t) => t !== filePath);
    setOpenTabs(nextTabs);
    if (activeFile === filePath) {
      setActiveFile(nextTabs[0] || remainingKeys.sort()[0] || '');
    }
    setDirty(true);
  };

  const triggerFindReplace = () => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    void editor.getAction('editor.action.startFindReplaceAction')?.run();
  };

  const triggerFormat = () => {
    const editor = editorRef.current;
    if (!editor) return;
    void editor.getAction('editor.action.formatDocument')?.run();
  };

  if (!project) {
    return (
      <div className="flex h-full min-h-[520px] items-center justify-center p-6">
        <div className="max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-[#111827]">
          <FolderOpen className="mx-auto h-9 w-9 text-slate-400" />
          <h1 className="mt-4 font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            No active project selected
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Open an existing project from the Project Library or generate a new one with AI.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('library')}
              className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700"
            >
              Browse Library
            </button>
            <button
              type="button"
              onClick={() => onNavigate('generator')}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              AI Generator
            </button>
          </div>
        </div>
      </div>
    );
  }

  const sortedFilePaths = Object.keys(draftFiles).sort();

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col overflow-hidden">
      {/* Editor Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2 dark:border-slate-800 dark:bg-[#0E1420]">
        <div className="flex items-center gap-3 min-w-0">
          <span className="truncate font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            {project.name}
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {dirty ? 'Unsaved changes' : savedNotice ? 'Saved' : 'Up to date'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={triggerFindReplace}
            title="Search and Replace (Ctrl+H)"
            className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Search className="h-3.5 w-3.5" />
            <span>Find / Replace</span>
          </button>

          <button
            type="button"
            onClick={triggerFormat}
            title="Format Document"
            className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Format</span>
          </button>

          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition-colors ${
              savedNotice
                ? 'bg-emerald-600'
                : dirty
                  ? 'bg-sky-600 hover:bg-sky-700'
                  : 'bg-slate-700 hover:bg-slate-600'
            }`}
          >
            {savedNotice ? <Check className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
            <span>{saving ? 'Saving...' : savedNotice ? 'Saved' : 'Save'}</span>
          </button>

          <button
            type="button"
            onClick={() => onExportProject({ ...project, files: draftFiles })}
            className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export ZIP</span>
          </button>

          <button
            type="button"
            onClick={() => setShowPreview((p) => !p)}
            className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {showPreview ? (
              <PanelRightClose className="h-3.5 w-3.5" />
            ) : (
              <PanelRightOpen className="h-3.5 w-3.5" />
            )}
            <span>{showPreview ? 'Hide Preview' : 'Show Preview'}</span>
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="flex flex-1 overflow-hidden">
        {/* File Explorer */}
        <aside className="flex w-52 shrink-0 flex-col border-r border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#0B0F17]">
          <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2 dark:border-slate-800">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Explorer
            </span>
            <button
              type="button"
              onClick={() => {
                setNewFileOpen((o) => !o);
                setFileError(null);
              }}
              title="New file"
              aria-label="Create new file"
              className="rounded p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
            </button>
          </div>

          {newFileOpen && (
            <form onSubmit={handleCreateFile} className="border-b border-slate-200 p-2 dark:border-slate-800">
              <input
                type="text"
                value={newFileName}
                onChange={(e) => setNewFileName(e.target.value)}
                placeholder="src/helpers.ts"
                autoFocus
                className="w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              <div className="mt-1.5 flex justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setNewFileOpen(false)}
                  className="rounded px-2 py-0.5 text-[11px] text-slate-500 hover:text-slate-800 dark:text-slate-400"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded bg-sky-600 px-2 py-0.5 text-[11px] font-medium text-white hover:bg-sky-700"
                >
                  Add
                </button>
              </div>
            </form>
          )}

          {fileError && (
            <div className="border-b border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
              {fileError}
            </div>
          )}

          <ul className="flex-1 space-y-0.5 overflow-y-auto p-2">
            {sortedFilePaths.map((filePath) => {
              const selected = activeFile === filePath;
              return (
                <li key={filePath} className="group flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleOpenFile(filePath)}
                    className={`flex flex-1 items-center gap-2 overflow-hidden rounded-md px-2 py-1.5 text-left font-mono text-xs transition-colors ${
                      selected
                        ? 'bg-sky-600/15 font-medium text-sky-700 dark:text-sky-300'
                        : 'text-slate-700 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <FileCode2 className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{filePath}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteFile(filePath)}
                    title={`Delete ${filePath}`}
                    aria-label={`Delete ${filePath}`}
                    className="rounded p-1 text-slate-400 opacity-0 transition-opacity hover:text-red-500 group-hover:opacity-100 focus:opacity-100"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        {/* Monaco Code Pane */}
        <div className="flex min-w-0 flex-1 flex-col bg-white dark:bg-[#1E1E1E]">
          {/* Open File Tabs */}
          <div className="flex items-center overflow-x-auto border-b border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-[#111827]">
            {openTabs.map((tabPath) => {
              const isTabActive = tabPath === activeFile;
              return (
                <div
                  key={tabPath}
                  className={`flex items-center border-r border-slate-200 dark:border-slate-800 ${
                    isTabActive
                      ? 'bg-white text-slate-900 dark:bg-[#1E1E1E] dark:text-slate-100'
                      : 'text-slate-600 hover:bg-slate-200/50 dark:text-slate-400 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveFile(tabPath)}
                    className="whitespace-nowrap px-3 py-2 font-mono text-xs"
                  >
                    {tabPath}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCloseTab(tabPath)}
                    aria-label={`Close ${tabPath}`}
                    className="mr-1.5 rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Editor Surface */}
          <div className="flex-1 overflow-hidden">
            {activeFile ? (
              <Editor
                height="100%"
                path={activeFile}
                language={detectMonacoLanguage(activeFile)}
                value={draftFiles[activeFile] ?? ''}
                theme={settings.theme === 'dark' ? 'vs-dark' : 'vs'}
                onMount={handleEditorMount}
                onChange={handleFileContentChange}
                options={{
                  fontSize: settings.editorFontSize,
                  tabSize: settings.tabSize,
                  wordWrap: settings.wordWrap,
                  minimap: { enabled: false },
                  fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
                  automaticLayout: true,
                  scrollBeyondLastLine: false,
                  padding: { top: 12 },
                }}
              />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-slate-500 dark:text-slate-400">
                Select a file from the Explorer to begin editing.
              </div>
            )}
          </div>
        </div>

        {/* Sandboxed Live Preview Pane */}
        {showPreview && (
          <div className="hidden w-[44%] min-w-[340px] max-w-[680px] border-l border-slate-200 p-2 md:block dark:border-slate-800 dark:bg-[#0B0F17]">
            <LivePreview
              framework={project.framework}
              files={draftFiles}
              title={project.name}
              autoRefresh={settings.autoRunPreview}
            />
          </div>
        )}
      </div>
    </div>
  );
}
