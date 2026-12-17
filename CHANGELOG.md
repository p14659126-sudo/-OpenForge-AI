# Changelog

All notable changes to OpenForge AI will be documented in this file.

## [1.0.0] - 2026-12-16

### Added
- Full-stack Express + Vite workspace server (`server.ts`) with server-side `@google/genai` project generation and refinement endpoints.
- Monaco Code Editor with multi-file tabs, file explorer, search & replace, formatting, and IndexedDB persistence.
- Sandboxed Live Preview supporting HTML/CSS/JS, React + TypeScript (via Sucrase and import maps), desktop/mobile viewports, fullscreen toggle, and runtime error console.
- 2D Game Studio with four playable HTML5 Canvas templates (*Orbital Dodge*, *Brick Breaker*, *Grid Snake*, *Sky Jumper*) and template cloning.
- Project Library with create, rename, duplicate, confirmed delete, and JSZip import/export.
- GitHub OAuth 2.0 integration for repository listing, confirmed repository creation, atomic multi-file pushes, and commit history display.
- Documentation and Settings pages with dark/light theme support.
- Automated Vitest test suite and GitHub Actions CI workflow.
