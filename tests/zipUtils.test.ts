import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import {
  detectFrameworkFromFiles,
  exportProjectAsZip,
  importProjectFromZip,
  sanitizeArchivePath,
} from '../src/lib/zipUtils.ts';
import type { WorkspaceProject } from '../src/types/workspace.ts';

describe('zipUtils', () => {
  it('rejects directory traversal paths', () => {
    expect(sanitizeArchivePath('../../etc/passwd')).toBeNull();
    expect(sanitizeArchivePath('src/App.tsx')).toBe('src/App.tsx');
    expect(sanitizeArchivePath('/index.html')).toBe('index.html');
  });

  it('detects React, Game, and HTML frameworks accurately', () => {
    expect(detectFrameworkFromFiles({ 'src/App.tsx': 'export default function App() {}' })).toBe('react');
    expect(
      detectFrameworkFromFiles({
        'index.html': '<canvas id="c"></canvas>',
        'game.js': 'const ctx = c.getContext("2d"); requestAnimationFrame(loop);',
      }),
    ).toBe('game');
    expect(detectFrameworkFromFiles({ 'index.html': '<h1>Hello</h1>' })).toBe('html');
  });

  it('round-trips a project through ZIP export and import', async () => {
    const project: WorkspaceProject = {
      id: 'test-1',
      name: 'Demo React App',
      description: 'Test archive export',
      framework: 'react',
      entryFile: 'src/App.tsx',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      files: {
        'index.html': '<div id="root"></div>',
        'src/App.tsx': 'export default function App() { return <p>Hello</p>; }',
      },
    };

    const blob = await exportProjectAsZip(project);
    const buffer = await blob.arrayBuffer();
    const fakeFile = {
      name: 'demo-react-app.zip',
      arrayBuffer: async () => buffer,
    } as unknown as File;

    // JSZip accepts ArrayBuffer directly via loadAsync; validate via File-like shim if needed.
    const parsedZip = await JSZip.loadAsync(buffer);
    expect(parsedZip.file('src/App.tsx')).not.toBeNull();
    expect(parsedZip.file('README.md')).not.toBeNull();

    const imported = await importProjectFromZip(fakeFile);
    expect(imported.framework).toBe('react');
    expect(imported.files['src/App.tsx']).toContain('Hello');
  });
});
