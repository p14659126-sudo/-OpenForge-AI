# Contributing to OpenForge AI

Thank you for helping improve OpenForge AI.

## Development Workflow

1. Fork the repository and create a topic branch from `main`.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Copy `.env.example` to `.env` and add your local keys if testing AI or GitHub integrations.
4. Start the development server:
   ```bash
   npm run dev
   ```
5. Before opening a pull request, run type checking, automated tests, and the production build:
   ```bash
   npm run lint
   npm test
   npm run build
   ```

## Coding Standards

- Write strict TypeScript with explicit types and clean error handling.
- Never place API keys, tokens, or OAuth secrets in client-side code (`src/`).
- Keep UI components accessible (`aria-*`, keyboard navigation, focus rings).
- Add Vitest unit tests under `tests/` for new utilities or server helpers.
