import { useState, type FormEvent } from 'react';
import { AlertCircle, Check, Code2, FileCode2, Loader2, RefreshCw, Wand2 } from 'lucide-react';
import { LivePreview } from '../components/LivePreview.tsx';
import type { ProjectFramework, WorkspaceProject } from '../types/workspace.ts';

interface AiGeneratorPageProps {
  defaultFramework: ProjectFramework;
  aiConfigured: boolean;
  onSaveGeneratedProject: (project: {
    name: string;
    description: string;
    framework: ProjectFramework;
    entryFile: string;
    files: Record<string, string>;
  }) => Promise<WorkspaceProject>;
  onOpenProjectInEditor: (id: string) => void;
}

interface GeneratedResultState {
  name: string;
  description: string;
  framework: ProjectFramework;
  entryFile: string;
  summary: string;
  files: Record<string, string>;
}

const PROMPT_SUGGESTIONS: Array<{ label: string; framework: ProjectFramework; prompt: string }> = [
  {
    label: 'Markdown Note Workbench',
    framework: 'react',
    prompt:
      'Build a clean split-pane Markdown note editor in React with folder tags, word/character count, live formatted preview, and instant search filtering.',
  },
  {
    label: 'JSON Formatter & Diff Tool',
    framework: 'html',
    prompt:
      'Create a developer utility in HTML, CSS, and JavaScript that validates, formats, minifies, and compares two JSON payloads side by side with clear syntax error reporting.',
  },
  {
    label: '2D Asteroid Defender',
    framework: 'game',
    prompt:
      'Build a 2D HTML5 Canvas space defense game with mouse/keyboard aiming, wave progression, shield energy bar, particle explosions, and a clean restart loop.',
  },
];

export function AiGeneratorPage({
  defaultFramework,
  aiConfigured,
  onSaveGeneratedProject,
  onOpenProjectInEditor,
}: AiGeneratorPageProps) {
  const [framework, setFramework] = useState<ProjectFramework>(defaultFramework);
  const [thinkingLevel, setThinkingLevel] = useState<'low' | 'medium' | 'high'>('medium');
  const [prompt, setPrompt] = useState('');
  const [refineInstruction, setRefineInstruction] = useState('');
  const [loading, setLoading] = useState(false);
  const [refining, setRefining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generated, setGenerated] = useState<GeneratedResultState | null>(null);
  const [selectedFile, setSelectedFile] = useState<string>('');
  const [viewMode, setViewMode] = useState<'preview' | 'code'>('preview');
  const [savedProjectId, setSavedProjectId] = useState<string | null>(null);

  const handleGenerate = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = prompt.trim();
    if (trimmed.length < 5) {
      setError('Please enter a description of at least 5 characters.');
      return;
    }

    setError(null);
    setLoading(true);
    setSavedProjectId(null);

    try {
      const resp = await fetch('/api/ai/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: trimmed,
          framework,
          thinkingLevel,
        }),
      });

      const data = (await resp.json()) as {
        error?: string;
        project?: {
          name: string;
          description: string;
          framework: ProjectFramework;
          entryFile: string;
          summary: string;
          files: Array<{ path: string; content: string }>;
        };
      };

      if (!resp.ok || !data.project) {
        throw new Error(data.error || `Generation failed (${resp.status})`);
      }

      const filesMap: Record<string, string> = {};
      for (const f of data.project.files) {
        filesMap[f.path] = f.content;
      }

      setGenerated({
        name: data.project.name,
        description: data.project.description,
        framework: data.project.framework,
        entryFile: data.project.entryFile,
        summary: data.project.summary,
        files: filesMap,
      });

      const fileKeys = Object.keys(filesMap);
      setSelectedFile(
        filesMap[data.project.entryFile] ? data.project.entryFile : fileKeys[0] || '',
      );
      setViewMode('preview');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate project.');
    } finally {
      setLoading(false);
    }
  };

  const handleRefine = async (e: FormEvent) => {
    e.preventDefault();
    if (!generated) return;
    const trimmed = refineInstruction.trim();
    if (trimmed.length < 3) return;

    setError(null);
    setRefining(true);
    setSavedProjectId(null);

    try {
      const resp = await fetch('/api/ai/refine', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instruction: trimmed,
          framework: generated.framework,
          files: generated.files,
        }),
      });

      const data = (await resp.json()) as {
        error?: string;
        project?: {
          name: string;
          description: string;
          framework: ProjectFramework;
          entryFile: string;
          summary: string;
          files: Array<{ path: string; content: string }>;
        };
      };

      if (!resp.ok || !data.project) {
        throw new Error(data.error || `Refinement failed (${resp.status})`);
      }

      const filesMap: Record<string, string> = {};
      for (const f of data.project.files) {
        filesMap[f.path] = f.content;
      }

      setGenerated({
        name: data.project.name,
        description: data.project.description,
        framework: data.project.framework,
        entryFile: data.project.entryFile,
        summary: data.project.summary,
        files: filesMap,
      });
      setRefineInstruction('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update project.');
    } finally {
      setRefining(false);
    }
  };

  const handleSaveAndOpen = async () => {
    if (!generated) return;
    const created = await onSaveGeneratedProject({
      name: generated.name,
      description: generated.description,
      framework: generated.framework,
      entryFile: generated.entryFile,
      files: generated.files,
    });
    setSavedProjectId(created.id);
    onOpenProjectInEditor(created.id);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            AI Project Generator
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Describe the web app or 2D game you want to build. All AI requests execute securely through the backend API.
          </p>
        </div>
        {!aiConfigured && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200">
            Configure <code className="font-mono">GEMINI_API_KEY</code> in Settings &gt; Secrets to run AI generation.
          </div>
        )}
      </div>

      {/* Prompt Configuration Form */}
      <form
        onSubmit={handleGenerate}
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Target Stack
            </span>
            <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-900">
              {(
                [
                  { id: 'react', label: 'React + TypeScript' },
                  { id: 'html', label: 'HTML / CSS / JS' },
                  { id: 'game', label: '2D Canvas Game' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFramework(opt.id)}
                  className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    framework === opt.id
                      ? 'bg-sky-600 text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="thinking-level-select"
              className="block text-xs font-medium text-slate-500 dark:text-slate-400"
            >
              Reasoning Depth
            </label>
            <select
              id="thinking-level-select"
              value={thinkingLevel}
              onChange={(e) => setThinkingLevel(e.target.value as 'low' | 'medium' | 'high')}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus-visible:outline-2 focus-visible:outline-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <option value="low">Fast (Low)</option>
              <option value="medium">Balanced (Medium)</option>
              <option value="high">Thorough (High)</option>
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="ai-prompt-input"
            className="block text-xs font-medium text-slate-500 dark:text-slate-400"
          >
            Project Specification
          </label>
          <textarea
            id="ai-prompt-input"
            rows={4}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Example: Build a Pomodoro focus timer with customizable work/break intervals, session log table, and audio-free visual progress ring..."
            className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#0B0F17] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-sky-500"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">Try a prompt:</span>
            {PROMPT_SUGGESTIONS.map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => {
                  setFramework(s.framework);
                  setPrompt(s.prompt);
                }}
                className="whitespace-nowrap shrink-0 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700 transition-colors hover:border-sky-500/50 hover:text-sky-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-sky-400"
              >
                {s.label}
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={loading || refining}
            className="flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-700 focus-visible:outline-2 focus-visible:outline-sky-500 disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Generating Project...</span>
              </>
            ) : (
              <>
                <Wand2 className="h-4 w-4" />
                <span>Generate Project</span>
              </>
            )}
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-red-300 bg-red-50 px-3.5 py-2.5 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </form>

      {/* Generated Output Workspace */}
      {generated && (
        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-4 md:flex-row md:items-center dark:border-slate-800">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                {generated.name}
              </h2>
              <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
                {generated.summary}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => setViewMode('preview')}
                  className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium ${
                    viewMode === 'preview'
                      ? 'bg-sky-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Live Preview
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('code')}
                  className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium ${
                    viewMode === 'code'
                      ? 'bg-sky-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Inspect Files ({Object.keys(generated.files).length})
                </button>
              </div>

              <button
                type="button"
                onClick={handleSaveAndOpen}
                className="flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
              >
                {savedProjectId ? <Check className="h-4 w-4" /> : <Code2 className="h-4 w-4" />}
                <span>Save &amp; Open in Code Editor</span>
              </button>
            </div>
          </div>

          {viewMode === 'preview' ? (
            <div className="h-[520px]">
              <LivePreview
                framework={generated.framework}
                files={generated.files}
                title={generated.name}
              />
            </div>
          ) : (
            <div className="grid h-[480px] overflow-hidden rounded-lg border border-slate-200 md:grid-cols-[220px_1fr] dark:border-slate-800">
              <div className="overflow-y-auto border-b border-slate-200 bg-slate-50 p-2 md:border-r md:border-b-0 dark:border-slate-800 dark:bg-[#0B0F17]">
                <div className="px-2 py-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                  Generated Files
                </div>
                <ul className="space-y-0.5">
                  {Object.keys(generated.files)
                    .sort()
                    .map((filePath) => (
                      <li key={filePath}>
                        <button
                          type="button"
                          onClick={() => setSelectedFile(filePath)}
                          className={`flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left font-mono text-xs transition-colors ${
                            selectedFile === filePath
                              ? 'bg-sky-600/15 font-medium text-sky-700 dark:text-sky-300'
                              : 'text-slate-700 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800'
                          }`}
                        >
                          <FileCode2 className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{filePath}</span>
                        </button>
                      </li>
                    ))}
                </ul>
              </div>
              <pre className="h-full overflow-auto bg-white p-4 font-mono text-xs leading-relaxed text-slate-800 dark:bg-[#0D1117] dark:text-slate-200">
                {generated.files[selectedFile] || ''}
              </pre>
            </div>
          )}

          {/* Follow-up AI Refinement Bar */}
          <form onSubmit={handleRefine} className="flex flex-col gap-2 pt-2 sm:flex-row">
            <input
              type="text"
              value={refineInstruction}
              onChange={(e) => setRefineInstruction(e.target.value)}
              placeholder="Refine generated project (e.g., Add keyboard shortcuts, export CSV button, or dark contrast mode)..."
              className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#0B0F17] dark:text-slate-100"
            />
            <button
              type="submit"
              disabled={refining || !refineInstruction.trim()}
              className="flex items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              <RefreshCw className={`h-4 w-4 ${refining ? 'animate-spin' : ''}`} />
              <span>{refining ? 'Updating...' : 'Refine with AI'}</span>
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
