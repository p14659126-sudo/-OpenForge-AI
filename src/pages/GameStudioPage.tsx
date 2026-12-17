import { useState, type FormEvent } from 'react';
import { Code2, Gamepad2, Keyboard, Loader2, Wand2 } from 'lucide-react';
import { LivePreview } from '../components/LivePreview.tsx';
import { GAME_TEMPLATES, type GameTemplate } from '../lib/templates.ts';
import type { ProjectFramework, WorkspaceProject } from '../types/workspace.ts';

interface GameStudioPageProps {
  onCloneGameTemplate: (template: GameTemplate) => Promise<WorkspaceProject>;
  onSaveGeneratedGame: (project: {
    name: string;
    description: string;
    framework: ProjectFramework;
    entryFile: string;
    files: Record<string, string>;
  }) => Promise<WorkspaceProject>;
  onOpenInEditor: (id: string) => void;
}

export function GameStudioPage({
  onCloneGameTemplate,
  onSaveGeneratedGame,
  onOpenInEditor,
}: GameStudioPageProps) {
  const [selectedTemplate, setSelectedTemplate] = useState<GameTemplate>(GAME_TEMPLATES[0]);
  const [customPrompt, setCustomPrompt] = useState('');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cloning, setCloning] = useState(false);

  const handleCloneAndEdit = async () => {
    setCloning(true);
    try {
      const created = await onCloneGameTemplate(selectedTemplate);
      onOpenInEditor(created.id);
    } finally {
      setCloning(false);
    }
  };

  const handleGenerateCustomGame = async (e: FormEvent) => {
    e.preventDefault();
    const promptText = customPrompt.trim();
    if (promptText.length < 5) {
      setError('Describe the 2D game mechanics you want to generate.');
      return;
    }

    setError(null);
    setGenerating(true);
    try {
      const resp = await fetch('/api/ai/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: promptText,
          framework: 'game',
          thinkingLevel: 'medium',
        }),
      });
      const data = (await resp.json()) as {
        error?: string;
        project?: {
          name: string;
          description: string;
          framework: ProjectFramework;
          entryFile: string;
          files: Array<{ path: string; content: string }>;
        };
      };
      if (!resp.ok || !data.project) {
        throw new Error(data.error || 'Failed to generate 2D game.');
      }
      const files: Record<string, string> = {};
      for (const f of data.project.files) {
        files[f.path] = f.content;
      }
      const saved = await onSaveGeneratedGame({
        name: data.project.name,
        description: data.project.description,
        framework: 'game',
        entryFile: data.project.entryFile,
        files,
      });
      setCustomPrompt('');
      onOpenInEditor(saved.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Game generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            2D Game Studio
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Test playable HTML5 Canvas 2D templates with keyboard controls, score tracking, and instant cloning into the Code Editor.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleCloneAndEdit()}
          disabled={cloning}
          className="flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-700 disabled:opacity-60"
        >
          <Code2 className="h-4 w-4" />
          <span>{cloning ? 'Cloning...' : 'Clone Template to Editor'}</span>
        </button>
      </div>

      {/* Main Game Studio Grid */}
      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
        {/* Template Selector */}
        <div className="space-y-3">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Canvas 2D Templates
          </div>
          <div className="space-y-2.5">
            {GAME_TEMPLATES.map((tpl) => {
              const active = tpl.id === selectedTemplate.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setSelectedTemplate(tpl)}
                  className={`w-full rounded-xl border p-4 text-left transition-colors ${
                    active
                      ? 'border-sky-500 bg-sky-500/10 dark:bg-sky-500/10'
                      : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-[#111827] dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {tpl.name}
                    </span>
                    <Gamepad2 className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {tpl.genre}
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {tpl.description}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
              <Keyboard className="h-4 w-4 text-sky-600 dark:text-sky-400" />
              <span>Controls</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {selectedTemplate.controls}
            </p>
            <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-500">
              Click inside the game canvas (or click Focus Keys) to send keyboard input directly to the game loop.
            </p>
          </div>
        </div>

        {/* Playable Live Preview */}
        <div className="h-[580px]">
          <LivePreview
            framework="game"
            files={selectedTemplate.files}
            title={selectedTemplate.name}
          />
        </div>
      </div>

      {/* Custom AI Game Generator Strip */}
      <form
        onSubmit={handleGenerateCustomGame}
        className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]"
      >
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="flex-1">
            <label
              htmlFor="custom-game-prompt"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Generate a Custom 2D Game with AI
            </label>
            <input
              id="custom-game-prompt"
              type="text"
              value={customPrompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
              placeholder="Example: Top-down maze runner where you collect keys and avoid patrolling drones..."
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#0B0F17] dark:text-slate-100"
            />
          </div>
          <button
            type="submit"
            disabled={generating}
            className="mt-auto flex items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
          >
            {generating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Building Game...</span>
              </>
            ) : (
              <>
                <Wand2 className="h-4 w-4" />
                <span>Generate &amp; Edit</span>
              </>
            )}
          </button>
        </div>
        {error && (
          <p role="alert" className="mt-2.5 text-xs text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
      </form>
    </div>
  );
}
