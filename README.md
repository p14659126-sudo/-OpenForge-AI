# OpenForge AI

OpenForge AI is an open-source, AI-powered web application and 2D browser game development workspace built with React, TypeScript, Tailwind CSS, Monaco Editor, IndexedDB, and an Express API server.

## Features

- **AI Project Generator**: Describe web apps or 2D browser games and generate multi-file HTML/CSS/JS, React + TypeScript, or HTML5 Canvas projects via a secure server-side Gemini AI proxy (`@google/genai` Interactions API). Includes follow-up AI refinement.
- **Monaco Code Editor**: Multi-file tabs, file explorer (create/delete files), syntax highlighting, Search & Replace, document formatting, `Ctrl/Cmd+S` local persistence, and split-pane live preview.
- **Sandboxed Live Preview**: Real-time in-browser compilation for HTML/JS and React TSX (using Sucrase and ES module import maps), desktop/mobile viewport switching, fullscreen mode, and a runtime/compile error console inside a `sandbox="allow-scripts"` iframe.
- **2D Game Studio**: Four playable HTML5 Canvas 2D templates (*Orbital Dodge*, *Brick Breaker*, *Grid Snake*, *Sky Jumper*) with keyboard controls, score/restart loops, one-click cloning into the Code Editor, and AI custom game generation.
- **Local Project Management**: Persists projects and workspace settings in browser IndexedDB with search, framework filtering, renaming, duplication, confirmed deletion, and portable `.zip` import/export via JSZip.
- **GitHub OAuth Integration**: Real OAuth 2.0 popup authentication, repository listing, confirmed repository creation, atomic multi-file commits/pushes via the GitHub Git Data API, and commit history inspection.
- **Dual Theme**: Modern dark developer workspace with optional high-contrast light mode.

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, `@monaco-editor/react`, `monaco-editor`, `sucrase`, `jszip`, `lucide-react`
- **Backend**: Node.js 22+, Express, `cookie-parser`, `@google/genai`
- **Storage**: Browser IndexedDB
- **Testing**: Vitest

## Project Structure

```text
openforge-ai/
├── .github/
│   ├── ISSUE_TEMPLATE/
│   │   ├── bug_report.md
│   │   └── feature_request.md
│   ├── pull_request_template.md
│   └── workflows/
│       └── ci.yml
├── public/vendor/          # Local React 19 & Lucide ESM bundles for sandboxed previews
├── server/
│   ├── geminiService.ts    # Server-side @google/genai Interactions API integration
│   ├── githubService.ts    # GitHub REST & Git Data API client
│   └── oauthHelpers.ts     # CSRF state/nonce, session store, OAuth callback helpers
├── src/
│   ├── components/         # LivePreview, SidebarNav, ConfirmModal
│   ├── lib/                # IndexedDB storage, previewBuilder, zipUtils, monacoSetup, templates
│   ├── pages/              # Dashboard, AI Generator, Code Editor, Game Studio, Library, GitHub, Docs, Settings
│   ├── types/              # Strict TypeScript domain interfaces
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── tests/                  # Vitest automated unit tests
├── server.ts               # Express + Vite middleware / production static server
├── .env.example
└── package.json
```

## Installation & Setup

### Prerequisites

- **Node.js** `>= 22.0.0`
- **npm** `>= 10.0.0`

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Set the required server-side variables in `.env`:

- `GEMINI_API_KEY`: Your Gemini API key (used exclusively on the server for AI project generation).
- `APP_URL`: Public origin URL of the app (defaults to `http://localhost:3000` locally).
- `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` *(optional, required for GitHub OAuth)*: Create a GitHub OAuth App with callback URL `<APP_URL>/auth/callback`.

### 3. Run in Development

```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

### 4. Production Build & Start

```bash
npm run build
NODE_ENV=production npm start
```

## Running Tests & Linting

```bash
npm run lint
npm test
npm run build
```

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) before submitting a pull request.

## Security

Please report security issues privately following [SECURITY.md](SECURITY.md).

## License

Released under the [MIT License](LICENSE).
