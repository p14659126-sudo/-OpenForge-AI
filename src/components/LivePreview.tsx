import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Maximize2,
  Minimize2,
  Monitor,
  RefreshCw,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { buildPreviewDocument } from '../lib/previewBuilder.ts';
import type { PreviewConsoleEntry, ProjectFramework } from '../types/workspace.ts';

interface LivePreviewProps {
  framework: ProjectFramework;
  files: Record<string, string>;
  title?: string;
  autoRefresh?: boolean;
  onFocusCanvas?: () => void;
}

export function LivePreview({
  framework,
  files,
  title = 'Live Preview',
  autoRefresh = true,
}: LivePreviewProps) {
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [fullscreen, setFullscreen] = useState(false);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [errors, setErrors] = useState<PreviewConsoleEntry[]>([]);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  // Snapshot files when autoRefresh is disabled until user explicitly clicks Refresh.
  const [manualFiles, setManualFiles] = useState<Record<string, string>>(files);
  useEffect(() => {
    if (autoRefresh) {
      setManualFiles(files);
    }
  }, [autoRefresh, files]);

  const activeFiles = autoRefresh ? files : manualFiles;

  const built = useMemo(() => {
    const vendorOrigin =
      typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
    return buildPreviewDocument({
      framework,
      files: activeFiles,
      vendorOrigin,
    });
  }, [framework, activeFiles]);

  useEffect(() => {
    if (built.compileError) {
      setErrors([
        {
          id: `compile-${Date.now()}`,
          level: 'error',
          message: built.compileError,
          timestamp: new Date().toLocaleTimeString(),
        },
      ]);
    } else {
      setErrors([]);
    }
  }, [built.compileError, refreshNonce]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!iframeRef.current || event.source !== iframeRef.current.contentWindow) return;
      const payload = event.data as {
        source?: string;
        level?: 'error' | 'warn' | 'info';
        message?: string;
        line?: number;
        column?: number;
      } | null;
      if (!payload || payload.source !== 'openforge-preview' || !payload.message) return;

      setErrors((prev) => [
        ...prev.slice(-14),
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          level: payload.level || 'error',
          message: payload.message || 'Runtime error',
          line: payload.line,
          column: payload.column,
          timestamp: new Date().toLocaleTimeString(),
        },
      ]);
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  useEffect(() => {
    if (!fullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFullscreen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fullscreen]);

  const handleManualRefresh = () => {
    setManualFiles(files);
    setErrors([]);
    setRefreshNonce((n) => n + 1);
  };

  const handleFocusFrame = () => {
    iframeRef.current?.focus();
    iframeRef.current?.contentWindow?.focus();
  };

  return (
    <div
      className={
        fullscreen
          ? 'fixed inset-0 z-50 flex flex-col bg-slate-100 dark:bg-[#0B0F17]'
          : 'flex h-full min-h-[420px] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]'
      }
    >
      {/* Preview Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-[#0F1521]">
        <div className="flex items-center gap-3 min-w-0">
          <span className="truncate text-xs font-medium text-slate-700 dark:text-slate-200">
            {title}
          </span>
          <span className="hidden sm:inline text-xs text-slate-400 dark:text-slate-500">
            Sandboxed iframe
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div
            className="flex items-center rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900"
            role="group"
            aria-label="Preview viewport size"
          >
            <button
              type="button"
              onClick={() => setViewport('desktop')}
              title="Desktop viewport"
              aria-pressed={viewport === 'desktop'}
              className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                viewport === 'desktop'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <Monitor className="h-3.5 w-3.5" />
              <span>Desktop</span>
            </button>
            <button
              type="button"
              onClick={() => setViewport('mobile')}
              title="Mobile viewport (390px)"
              aria-pressed={viewport === 'mobile'}
              className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                viewport === 'mobile'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>Mobile</span>
            </button>
          </div>

          {framework === 'game' && (
            <button
              type="button"
              onClick={handleFocusFrame}
              className="whitespace-nowrap shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Focus Keys
            </button>
          )}

          <button
            type="button"
            onClick={handleManualRefresh}
            title="Reload preview"
            className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => setFullscreen((f) => !f)}
            title={fullscreen ? 'Exit full screen' : 'Full screen preview'}
            aria-label={fullscreen ? 'Exit full screen' : 'Full screen preview'}
            className="flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {fullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Sandboxed Iframe Stage */}
      <div className="flex flex-1 items-center justify-center overflow-auto bg-slate-200/70 p-2 dark:bg-[#070A10]">
        <div
          className={`h-full overflow-hidden bg-white transition-[width] duration-150 dark:bg-[#0B0F17] ${
            viewport === 'mobile'
              ? 'w-[390px] max-w-full rounded-xl border border-slate-300 shadow-lg dark:border-slate-700'
              : 'w-full rounded-md border border-slate-200 dark:border-slate-800'
          }`}
        >
          <iframe
            key={`${refreshNonce}-${framework}`}
            ref={iframeRef}
            title={title}
            sandbox="allow-scripts"
            srcDoc={built.html}
            className="h-full min-h-[340px] w-full border-0 bg-[#0B0F17]"
          />
        </div>
      </div>

      {/* Runtime Error Console */}
      {errors.length > 0 && (
        <div
          role="region"
          aria-label="Preview runtime errors"
          className="max-h-36 overflow-y-auto border-t border-red-200 bg-red-50/90 px-3 py-2 text-xs dark:border-red-900/60 dark:bg-[#190E12]"
        >
          <div className="mb-1 flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-medium text-red-700 dark:text-red-300">
              <AlertTriangle className="h-3.5 w-3.5" />
              <span>Runtime / Compile Errors ({errors.length})</span>
            </span>
            <button
              type="button"
              onClick={() => setErrors([])}
              className="flex items-center gap-1 text-red-600 hover:text-red-800 dark:text-red-300 dark:hover:text-red-100"
            >
              <Trash2 className="h-3 w-3" />
              <span>Clear</span>
            </button>
          </div>
          <ul className="space-y-1 font-mono text-[11px] text-red-800 dark:text-red-200">
            {errors.map((entry) => (
              <li key={entry.id} className="break-words">
                <span className="text-red-500 dark:text-red-400">[{entry.timestamp}] </span>
                {entry.message}
                {entry.line !== undefined ? ` (line ${entry.line}${entry.column ? `:${entry.column}` : ''})` : ''}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
