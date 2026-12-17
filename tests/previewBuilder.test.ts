import { describe, expect, it } from 'vitest';
import { buildPreviewDocument } from '../src/lib/previewBuilder.ts';

describe('buildPreviewDocument', () => {
  it('inlines CSS and JS for HTML projects inside a sandbox document', () => {
    const result = buildPreviewDocument({
      framework: 'html',
      vendorOrigin: 'http://localhost:3000',
      files: {
        'index.html': '<!doctype html><html><head><link rel="stylesheet" href="styles.css"></head><body><h1 id="t">Hi</h1><script src="app.js"></script></body></html>',
        'styles.css': 'h1 { color: skyblue; }',
        'app.js': 'document.getElementById("t").textContent = "Ready";',
      },
    });

    expect(result.compileError).toBeNull();
    expect(result.html).toContain('<style data-source="styles.css">');
    expect(result.html).toContain('h1 { color: skyblue; }');
    expect(result.html).toContain('<script data-source="app.js">');
    expect(result.html).toContain('openforge-preview');
  });

  it('transpiles React TypeScript modules and generates a local importmap', () => {
    const result = buildPreviewDocument({
      framework: 'react',
      vendorOrigin: 'https://example.test',
      files: {
        'index.html': '<!doctype html><html><head></head><body><div id="root"></div></body></html>',
        'src/main.tsx': `import { createRoot } from 'react-dom/client';\nimport App from './App.tsx';\ncreateRoot(document.getElementById('root')!).render(<App />);`,
        'src/App.tsx': `import { Title } from './Title';\nexport default function App() { return <Title text="OpenForge" />; }`,
        'src/Title.tsx': `export function Title({ text }: { text: string }) { return <h1>{text}</h1>; }`,
      },
    });

    expect(result.compileError).toBeNull();
    expect(result.html).toContain('<script type="importmap">');
    expect(result.html).toContain('https://example.test/vendor/react-esm.js');
    expect(result.html).toContain('@app/src/App.tsx');
    expect(result.html).toContain('@app/src/Title.tsx');
  });

  it('reports syntax errors cleanly without throwing', () => {
    const result = buildPreviewDocument({
      framework: 'react',
      vendorOrigin: 'http://localhost:3000',
      files: {
        'src/App.tsx': 'export default function Broken( { return <div>; }',
      },
    });

    expect(result.compileError).toContain('Syntax error in src/App.tsx');
    expect(result.html).toContain('Preview Compilation Error');
  });
});
