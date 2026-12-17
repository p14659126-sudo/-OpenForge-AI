import { useState } from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal.tsx';
import type { HealthStatus, ProjectFramework, WorkspaceSettings } from '../types/workspace.ts';

interface SettingsPageProps {
  settings: WorkspaceSettings;
  health: HealthStatus;
  projectCount: number;
  onUpdateSettings: (next: WorkspaceSettings) => Promise<void>;
  onResetStarters: () => Promise<void>;
  onClearAllProjects: () => Promise<void>;
}

export function SettingsPage({
  settings,
  health,
  projectCount,
  onUpdateSettings,
  onResetStarters,
  onClearAllProjects,
}: SettingsPageProps) {
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [busyClear, setBusyClear] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const update = (patch: Partial<WorkspaceSettings>) => {
    void onUpdateSettings({ ...settings, ...patch });
  };

  const handleConfirmClear = async () => {
    setBusyClear(true);
    try {
      await onClearAllProjects();
      setConfirmClearOpen(false);
      setNotice('Cleared all local projects from IndexedDB.');
    } finally {
      setBusyClear(false);
    }
  };

  const handleRestoreStarters = async () => {
    await onResetStarters();
    setNotice('Starter projects restored to your local workspace.');
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Settings
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Customize appearance, Monaco editor preferences, preview behavior, and local IndexedDB storage.
        </p>
      </div>

      {notice && (
        <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
          {notice}
        </div>
      )}

      {/* Appearance */}
      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Appearance</h2>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-sm font-medium text-slate-800 dark:text-slate-200">
              Color Theme
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Switch between dark developer workspace and high-contrast light mode.
            </div>
          </div>
          <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => update({ theme: 'dark' })}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium ${
                settings.theme === 'dark'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Dark
            </button>
            <button
              type="button"
              onClick={() => update({ theme: 'light' })}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium ${
                settings.theme === 'light'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Light
            </button>
          </div>
        </div>
      </section>

      {/* Editor & Preview Preferences */}
      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Editor &amp; Preview
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="setting-font-size"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              Editor Font Size (px)
            </label>
            <select
              id="setting-font-size"
              value={settings.editorFontSize}
              onChange={(e) => update({ editorFontSize: Number(e.target.value) })}
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-[#0B0F17] dark:text-slate-100"
            >
              {[12, 13, 14, 15, 16, 18].map((sz) => (
                <option key={sz} value={sz}>
                  {sz}px
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="setting-tab-size"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              Tab Width
            </label>
            <select
              id="setting-tab-size"
              value={settings.tabSize}
              onChange={(e) => update({ tabSize: Number(e.target.value) })}
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-[#0B0F17] dark:text-slate-100"
            >
              <option value={2}>2 spaces</option>
              <option value={4}>4 spaces</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="setting-word-wrap"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              Word Wrap
            </label>
            <select
              id="setting-word-wrap"
              value={settings.wordWrap}
              onChange={(e) => update({ wordWrap: e.target.value as 'on' | 'off' })}
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-[#0B0F17] dark:text-slate-100"
            >
              <option value="off">Off</option>
              <option value="on">On</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="setting-default-framework"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              Default AI Generator Framework
            </label>
            <select
              id="setting-default-framework"
              value={settings.defaultFramework}
              onChange={(e) =>
                update({ defaultFramework: e.target.value as ProjectFramework })
              }
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-[#0B0F17] dark:text-slate-100"
            >
              <option value="react">React + TypeScript</option>
              <option value="html">HTML / CSS / JS</option>
              <option value="game">2D Canvas Game</option>
            </select>
          </div>
        </div>

        <label className="flex items-center gap-2.5 pt-2 text-sm text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            checked={settings.autoRunPreview}
            onChange={(e) => update({ autoRunPreview: e.target.checked })}
            className="rounded border-slate-300"
          />
          <span>Automatically refresh live preview as code changes</span>
        </label>
      </section>

      {/* Server Environment Summary (Read-Only) */}
      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Server Configuration Overview
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          API keys and OAuth secrets are managed exclusively on the server via environment variables.
        </p>
        <div className="grid gap-3 text-sm sm:grid-cols-2">
          <div className="rounded-lg border border-slate-200 p-3.5 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400">Gemini AI Provider</div>
            <div className="mt-1 font-medium text-slate-900 dark:text-slate-100">
              {health.aiConfigured ? 'Configured on server' : 'Not configured (GEMINI_API_KEY)'}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 p-3.5 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400">GitHub OAuth App</div>
            <div className="mt-1 font-medium text-slate-900 dark:text-slate-100">
              {health.githubOAuthConfigured
                ? 'Configured on server'
                : 'Not configured (GITHUB_CLIENT_ID / SECRET)'}
            </div>
          </div>
        </div>
      </section>

      {/* Local Storage Management */}
      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Local IndexedDB Storage
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Currently storing {projectCount} project{projectCount === 1 ? '' : 's'} locally in your browser.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleRestoreStarters()}
              className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Restore Starter Projects</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmClearOpen(true)}
              disabled={projectCount === 0}
              className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-red-300 px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/40"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear All Projects</span>
            </button>
          </div>
        </div>
      </section>

      <ConfirmModal
        open={confirmClearOpen}
        title="Clear all local projects?"
        description={`This will permanently remove all ${projectCount} projects from your browser's IndexedDB database. Export any projects you want to keep as ZIP files first.`}
        confirmLabel="Clear All Projects"
        destructive
        busy={busyClear}
        onConfirm={() => void handleConfirmClear()}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
}
