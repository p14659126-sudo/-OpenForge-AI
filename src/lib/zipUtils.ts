import JSZip from 'jszip';
import type { ProjectFramework, WorkspaceProject } from '../types/workspace.ts';

const IGNORED_PATH_PREFIXES = ['node_modules/', '.git/', 'dist/', 'build/', '.next/'];
const ALLOWED_TEXT_EXTENSIONS = new Set([
  'html',
  'htm',
  'css',
  'scss',
  'js',
  'jsx',
  'ts',
  'tsx',
  'json',
  'md',
  'txt',
  'svg',
  'yml',
  'yaml',
  'env',
  'gitignore',
]);

export function sanitizeArchivePath(rawPath: string): string | null {
  const normalized = rawPath.replace(/\\/g, '/').replace(/^\/+/, '').trim();
  if (!normalized || normalized.includes('..') || normalized.includes('\0')) {
    return null;
  }
  return normalized;
}

export function isTextProjectFile(filePath: string): boolean {
  const fileName = filePath.split('/').pop() || '';
  if (fileName.startsWith('.') && (fileName === '.gitignore' || fileName === '.env.example')) {
    return true;
  }
  const ext = fileName.includes('.') ? fileName.split('.').pop()?.toLowerCase() || '' : '';
  return ALLOWED_TEXT_EXTENSIONS.has(ext);
}

export function detectFrameworkFromFiles(files: Record<string, string>): ProjectFramework {
  const paths = Object.keys(files);
  const hasReactEntry = paths.some(
    (p) => p.endsWith('.tsx') || p.endsWith('.jsx') || p === 'src/App.tsx' || p === 'src/App.jsx',
  );
  if (hasReactEntry) return 'react';

  const combined = Object.values(files).join('\n');
  if (/<canvas/i.test(combined) && /requestAnimationFrame|getContext\(['"]2d['"]\)/i.test(combined)) {
    return 'game';
  }
  return 'html';
}

export async function exportProjectAsZip(project: WorkspaceProject): Promise<Blob> {
  const zip = new JSZip();
  for (const [filePath, content] of Object.entries(project.files)) {
    const safePath = sanitizeArchivePath(filePath);
    if (!safePath) continue;
    zip.file(safePath, content);
  }

  if (!project.files['README.md']) {
    zip.file(
      'README.md',
      `# ${project.name}\n\n${project.description}\n\nExported from OpenForge AI.\n`,
    );
  }

  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function importProjectFromZip(file: File): Promise<{
  name: string;
  description: string;
  framework: ProjectFramework;
  entryFile: string;
  files: Record<string, string>;
}> {
  const buffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buffer);
  const rawEntries: Array<{ path: string; entry: JSZip.JSZipObject }> = [];

  zip.forEach((relativePath, zipEntry) => {
    if (zipEntry.dir) return;
    const clean = sanitizeArchivePath(relativePath);
    if (!clean) return;
    if (IGNORED_PATH_PREFIXES.some((prefix) => clean.startsWith(prefix))) return;
    if (!isTextProjectFile(clean)) return;
    rawEntries.push({ path: clean, entry: zipEntry });
  });

  if (rawEntries.length === 0) {
    throw new Error('No supported text source files found in ZIP archive.');
  }

  // Strip shared single root directory if archive was zipped as folder/index.html.
  const firstSegments = rawEntries.map((item) => item.path.split('/')[0]);
  const hasSharedRootDir =
    rawEntries.every((item) => item.path.includes('/')) &&
    firstSegments.every((seg) => seg === firstSegments[0]);

  const files: Record<string, string> = {};
  for (const item of rawEntries) {
    const finalPath = hasSharedRootDir
      ? item.path.split('/').slice(1).join('/')
      : item.path;
    if (!finalPath) continue;
    files[finalPath] = await item.entry.async('string');
  }

  const fileKeys = Object.keys(files);
  if (fileKeys.length === 0) {
    throw new Error('Archive contained no extractable source files.');
  }

  const framework = detectFrameworkFromFiles(files);
  const entryFile =
    framework === 'react'
      ? fileKeys.find((k) => k === 'src/App.tsx' || k === 'src/App.jsx') ||
        fileKeys.find((k) => k.endsWith('.tsx') || k.endsWith('.jsx')) ||
        fileKeys[0]
      : fileKeys.find((k) => k === 'index.html') || fileKeys[0];

  const baseName = file.name.replace(/\.zip$/i, '').replace(/[-_]+/g, ' ').trim();

  return {
    name: baseName || 'Imported Project',
    description: `Imported from ${file.name} (${fileKeys.length} files).`,
    framework,
    entryFile,
    files,
  };
}
