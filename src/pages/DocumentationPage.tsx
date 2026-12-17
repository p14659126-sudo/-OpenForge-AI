export function DocumentationPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-8 p-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Documentation
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Setup, usage guide, architecture overview, and troubleshooting reference for OpenForge AI.
        </p>
      </div>

      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
          1. Local Installation &amp; Environment Setup
        </h2>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          OpenForge AI runs on Node.js 22+ with an Express backend serving Vite in development or static build assets in production.
        </p>
        <pre className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-4 font-mono text-xs text-slate-800 dark:border-slate-800 dark:bg-[#0B0F17] dark:text-slate-200">{`git clone <your-repo-url>
cd openforge-ai
npm install
cp .env.example .env
# Add GEMINI_API_KEY and optional GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET
npm run dev`}</pre>
      </section>

      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
          2. User Guide
        </h2>
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          <li>
            <strong className="text-slate-900 dark:text-slate-100">AI Generator:</strong> Choose React + TypeScript, HTML/CSS/JS, or 2D Canvas Game, describe your application, inspect generated files, test the live preview, or request follow-up refinements.
          </li>
          <li>
            <strong className="text-slate-900 dark:text-slate-100">Code Editor:</strong> Edit files in Monaco with syntax highlighting, multi-file tabs, file creation/deletion, Find &amp; Replace, formatting, and <code className="font-mono">Ctrl/Cmd+S</code> persistence to IndexedDB.
          </li>
          <li>
            <strong className="text-slate-900 dark:text-slate-100">Game Studio:</strong> Play 2D Canvas templates immediately, click Focus Keys to route keyboard input into the sandboxed game iframe, or clone any template into your workspace.
          </li>
          <li>
            <strong className="text-slate-900 dark:text-slate-100">Project Library:</strong> Search, filter, rename, duplicate, delete with confirmation, import <code className="font-mono">.zip</code> archives, and export portable ZIP packages.
          </li>
          <li>
            <strong className="text-slate-900 dark:text-slate-100">GitHub Integration:</strong> Sign in with GitHub OAuth, create repositories after explicit confirmation, commit and push all project files, and inspect branch commit history.
          </li>
        </ul>
      </section>

      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
          3. Architecture Overview
        </h2>
        <div className="grid gap-4 text-sm text-slate-600 md:grid-cols-2 dark:text-slate-400">
          <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
            <h3 className="font-semibold text-slate-900 dark:text-slate-100">Client Runtime</h3>
            <p className="mt-1.5 text-xs leading-relaxed">
              Built with React 19, TypeScript, Tailwind CSS, Monaco Editor (local workers), JSZip, and IndexedDB for offline-first local project storage.
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
            <h3 className="font-semibold text-slate-900 dark:text-slate-100">Sandboxed Live Preview</h3>
            <p className="mt-1.5 text-xs leading-relaxed">
              Transpiles TypeScript and JSX in-browser via Sucrase, maps local ES module imports with browser import maps, and runs inside an isolated <code className="font-mono">sandbox=&quot;allow-scripts&quot;</code> iframe.
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
            <h3 className="font-semibold text-slate-900 dark:text-slate-100">Server AI Proxy</h3>
            <p className="mt-1.5 text-xs leading-relaxed">
              <code className="font-mono">server.ts</code> invokes <code className="font-mono">@google/genai</code> Interactions API strictly server-side with structured JSON schemas so API keys never reach the browser.
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
            <h3 className="font-semibold text-slate-900 dark:text-slate-100">GitHub OAuth &amp; Git Data API</h3>
            <p className="mt-1.5 text-xs leading-relaxed">
              OAuth state/nonce verification, <code className="font-mono">HttpOnly</code> session cookies, Origin checks on mutations, and real Git blob/tree/commit API calls.
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
          4. Troubleshooting
        </h2>
        <dl className="space-y-3 text-sm">
          <div>
            <dt className="font-semibold text-slate-900 dark:text-slate-100">
              AI generation returns a missing key or authentication error
            </dt>
            <dd className="mt-0.5 text-slate-600 dark:text-slate-400">
              Verify <code className="font-mono">GEMINI_API_KEY</code> is set in your server environment or AI Studio Settings &gt; Secrets.
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-slate-900 dark:text-slate-100">
              GitHub OAuth popup fails with redirect_uri mismatch
            </dt>
            <dd className="mt-0.5 text-slate-600 dark:text-slate-400">
              Ensure the exact <code className="font-mono">/auth/callback</code> URL shown on the GitHub page is registered in your GitHub OAuth App settings and <code className="font-mono">APP_URL</code> matches your deployment URL.
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-slate-900 dark:text-slate-100">
              Keyboard controls do not move the player in Game Studio
            </dt>
            <dd className="mt-0.5 text-slate-600 dark:text-slate-400">
              Click inside the game canvas or click &quot;Focus Keys&quot; in the preview toolbar so the sandboxed iframe receives keyboard events.
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
