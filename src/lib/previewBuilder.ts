import { transform } from 'sucrase';
import type { ProjectFramework } from '../types/workspace.ts';

export interface PreviewBuildResult {
  html: string;
  compileError: string | null;
}

function utf8ToBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function normalizePath(path: string): string {
  return path.replace(/\\/g, '/').replace(/^\/+/, '').trim();
}

function resolveRelativePath(fromFile: string, specifier: string): string {
  const fromParts = normalizePath(fromFile).split('/');
  fromParts.pop(); // remove filename
  const specParts = specifier.split('/');
  for (const part of specParts) {
    if (!part || part === '.') continue;
    if (part === '..') {
      fromParts.pop();
    } else {
      fromParts.push(part);
    }
  }
  return fromParts.join('/');
}

function findMatchingModulePath(
  candidate: string,
  moduleSet: Set<string>,
): string | null {
  if (moduleSet.has(candidate)) return candidate;
  const exts = ['.tsx', '.ts', '.jsx', '.js', '.mjs'];
  for (const ext of exts) {
    if (moduleSet.has(candidate + ext)) return candidate + ext;
  }
  for (const ext of exts) {
    if (moduleSet.has(`${candidate}/index${ext}`)) return `${candidate}/index${ext}`;
  }
  return null;
}

function rewriteRelativeImports(
  code: string,
  fromFile: string,
  moduleSet: Set<string>,
): string {
  // Strip CSS side-effect imports since CSS files are bundled into <style> tags.
  let out = code.replace(
    /^\s*import\s+['"]\.{1,2}\/[^'"]+\.(?:css|scss)['"]\s*;?\s*$/gm,
    '',
  );

  // Rewrite relative ES module imports/exports (`from './x'` or `import './x'`).
  out = out.replace(
    /(\bfrom\s+|^\s*import\s+)(['"])(\.{1,2}\/[^'"]+)\2/gm,
    (full, prefix: string, quote: string, spec: string) => {
      if (/\.(css|scss)$/i.test(spec)) return '';
      const resolved = resolveRelativePath(fromFile, spec);
      const matched = findMatchingModulePath(resolved, moduleSet);
      if (!matched) return full;
      return `${prefix}${quote}@app/${matched}${quote}`;
    },
  );

  return out;
}

const RUNTIME_BRIDGE_SCRIPT = `<script>
(function () {
  function sendError(level, message, line, column) {
    try {
      window.parent.postMessage({
        source: 'openforge-preview',
        level: level,
        message: String(message || 'Unknown runtime error'),
        line: typeof line === 'number' ? line : undefined,
        column: typeof column === 'number' ? column : undefined
      }, '*');
    } catch (_) {}
  }

  window.addEventListener('error', function (event) {
    var msg = event.message || (event.error && event.error.message) || 'Script execution error';
    sendError('error', msg, event.lineno, event.colno);
  });

  window.addEventListener('unhandledrejection', function (event) {
    var reason = event.reason;
    var msg = reason && reason.message ? reason.message : String(reason || 'Unhandled promise rejection');
    sendError('error', 'Unhandled Rejection: ' + msg);
  });

  var origError = console.error;
  console.error = function () {
    try {
      var parts = Array.prototype.slice.call(arguments).map(function (arg) {
        if (arg instanceof Error) return arg.message;
        if (typeof arg === 'object' && arg !== null) {
          try { return JSON.stringify(arg); } catch (_) { return String(arg); }
        }
        return String(arg);
      });
      sendError('error', parts.join(' '));
    } catch (_) {}
    return origError.apply(console, arguments);
  };
})();
</script>`;

function buildCompileErrorHtml(errorMessage: string): string {
  const safe = errorMessage
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <style>
    body {
      margin: 0;
      padding: 24px;
      background: #0b0f17;
      color: #f1f5f9;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    }
    .card {
      border: 1px solid #7f1d1d;
      background: #1a1014;
      border-radius: 8px;
      padding: 16px 20px;
    }
    h1 {
      margin: 0 0 8px 0;
      font-size: 14px;
      color: #fca5a5;
    }
    pre {
      margin: 0;
      white-space: pre-wrap;
      word-break: break-word;
      font-size: 12px;
      line-height: 1.5;
      color: #fecaca;
    }
  </style>
</head>
<body>
  <div class="card">
    <h1>Preview Compilation Error</h1>
    <pre>${safe}</pre>
  </div>
</body>
</html>`;
}

function buildHtmlOrGamePreview(files: Record<string, string>): PreviewBuildResult {
  const normalized: Record<string, string> = {};
  for (const [k, v] of Object.entries(files)) {
    normalized[normalizePath(k)] = v;
  }

  let html =
    normalized['index.html'] ||
    '<!doctype html><html><head><meta charset="utf-8"></head><body><div id="app"></div></body></html>';

  const usedAssets = new Set<string>();

  // Replace local <link rel="stylesheet" href="..."> with inline <style>
  html = html.replace(
    /<link\b[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*\/?>/gi,
    (fullTag, href: string) => {
      const cleanHref = normalizePath(href.replace(/^\.\//, ''));
      if (normalized[cleanHref] !== undefined) {
        usedAssets.add(cleanHref);
        return `<style data-source="${cleanHref}">\n${normalized[cleanHref]}\n</style>`;
      }
      return fullTag;
    },
  );

  // Replace local <script src="..."></script> with inline <script>
  try {
    html = html.replace(
      /<script\b([^>]*)src=["']([^"']+)["']([^>]*)><\/script>/gi,
      (fullTag, beforeAttrs: string, src: string, afterAttrs: string) => {
        const cleanSrc = normalizePath(src.replace(/^\.\//, ''));
        if (normalized[cleanSrc] === undefined) return fullTag;
        usedAssets.add(cleanSrc);
        let code = normalized[cleanSrc];
        if (cleanSrc.endsWith('.ts')) {
          code = transform(code, { transforms: ['typescript'] }).code;
        }
        const safeCode = code.replace(/<\/script>/gi, '<\\/script>');
        const isModule = /\btype=["']module["']/i.test(beforeAttrs + afterAttrs);
        return `<script${isModule ? ' type="module"' : ''} data-source="${cleanSrc}">\n${safeCode}\n</script>`;
      },
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { html: buildCompileErrorHtml(msg), compileError: msg };
  }

  // Inject any unreferenced CSS/JS files cleanly so edits always show up.
  const extraStyles: string[] = [];
  const extraScripts: string[] = [];
  for (const [filePath, content] of Object.entries(normalized)) {
    if (usedAssets.has(filePath)) continue;
    if (filePath.endsWith('.css')) {
      extraStyles.push(`<style data-source="${filePath}">\n${content}\n</style>`);
    } else if (filePath.endsWith('.js')) {
      const safeCode = content.replace(/<\/script>/gi, '<\\/script>');
      extraScripts.push(`<script data-source="${filePath}">\n${safeCode}\n</script>`);
    }
  }

  if (/<head[^>]*>/i.test(html)) {
    html = html.replace(/<head([^>]*)>/i, `<head$1>\n${RUNTIME_BRIDGE_SCRIPT}\n${extraStyles.join('\n')}`);
  } else {
    html = `${RUNTIME_BRIDGE_SCRIPT}\n${extraStyles.join('\n')}\n${html}`;
  }

  if (extraScripts.length > 0) {
    if (/<\/body>/i.test(html)) {
      html = html.replace(/<\/body>/i, `${extraScripts.join('\n')}\n</body>`);
    } else {
      html += `\n${extraScripts.join('\n')}`;
    }
  }

  return { html, compileError: null };
}

function buildReactPreview(
  files: Record<string, string>,
  vendorOrigin: string,
): PreviewBuildResult {
  const normalized: Record<string, string> = {};
  for (const [k, v] of Object.entries(files)) {
    normalized[normalizePath(k)] = v;
  }

  const modulePaths = Object.keys(normalized).filter((p) =>
    /\.(tsx|ts|jsx|js|mjs)$/i.test(p),
  );
  const moduleSet = new Set(modulePaths);

  const importMap: Record<string, string> = {
    react: `${vendorOrigin}/vendor/react-esm.js`,
    'react-dom': `${vendorOrigin}/vendor/react-esm.js`,
    'react-dom/client': `${vendorOrigin}/vendor/react-esm.js`,
    'react/jsx-runtime': `${vendorOrigin}/vendor/react-esm.js`,
    'lucide-react': `${vendorOrigin}/vendor/lucide-esm.js`,
  };

  for (const modPath of modulePaths) {
    try {
      const raw = normalized[modPath];
      const transformed = transform(raw, {
        transforms: ['typescript', 'jsx'],
        jsxRuntime: 'automatic',
        production: true,
        filePath: modPath,
      }).code;
      const rewritten = rewriteRelativeImports(transformed, modPath, moduleSet);
      importMap[`@app/${modPath}`] = `data:text/javascript;base64,${utf8ToBase64(rewritten)}`;
    } catch (err) {
      const msg = `Syntax error in ${modPath}: ${err instanceof Error ? err.message : String(err)}`;
      return { html: buildCompileErrorHtml(msg), compileError: msg };
    }
  }

  const styles = Object.entries(normalized)
    .filter(([p]) => p.endsWith('.css'))
    .map(([p, css]) => `<style data-source="${p}">\n${css}\n</style>`)
    .join('\n');

  const baseHtml =
    normalized['index.html'] ||
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Preview</title></head><body><div id="root"></div></body></html>';

  const hasMain = moduleSet.has('src/main.tsx') || moduleSet.has('src/main.jsx');
  const appPath =
    modulePaths.find((p) => p === 'src/App.tsx' || p === 'src/App.jsx' || p === 'App.tsx' || p === 'App.jsx') ||
    modulePaths[0];

  const bootScript = hasMain
    ? `import '@app/${moduleSet.has('src/main.tsx') ? 'src/main.tsx' : 'src/main.jsx'}';`
    : appPath
      ? `
import React from 'react';
import { createRoot } from 'react-dom/client';
import App from '@app/${appPath}';
const rootEl = document.getElementById('root') || document.body.appendChild(document.createElement('div'));
createRoot(rootEl).render(React.createElement(App));`
      : '';

  const importMapJson = JSON.stringify({ imports: importMap }).replace(/</g, '\\u003c');

  // Remove any Vite src="/src/main.tsx" entry tag from index.html so it doesn't 404 inside srcDoc.
  let html = baseHtml.replace(
    /<script\b[^>]*src=["']\/?src\/main\.(?:tsx|jsx|ts|js)["'][^>]*><\/script>/gi,
    '',
  );

  const headInject = `${RUNTIME_BRIDGE_SCRIPT}
<script type="importmap">${importMapJson}</script>
${styles}`;

  if (/<head[^>]*>/i.test(html)) {
    html = html.replace(/<head([^>]*)>/i, `<head$1>\n${headInject}`);
  } else {
    html = `<head>${headInject}</head>\n${html}`;
  }

  const mountTag = `<script type="module">\n${bootScript}\n</script>`;
  if (/<\/body>/i.test(html)) {
    html = html.replace(/<\/body>/i, `${mountTag}\n</body>`);
  } else {
    html += `\n${mountTag}`;
  }

  return { html, compileError: null };
}

export function buildPreviewDocument(params: {
  framework: ProjectFramework;
  files: Record<string, string>;
  vendorOrigin: string;
}): PreviewBuildResult {
  if (params.framework === 'react') {
    return buildReactPreview(params.files, params.vendorOrigin);
  }
  return buildHtmlOrGamePreview(params.files);
}
