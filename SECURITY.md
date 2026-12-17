# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in OpenForge AI, please **do not** open a public GitHub issue. Instead, report it privately to the repository maintainers with:

- A description of the issue and affected component.
- Steps to reproduce or a minimal proof of concept.
- Potential impact.

## Security Architecture Notes

- `GEMINI_API_KEY` and `GITHUB_CLIENT_SECRET` are accessed strictly on the Node.js server (`server.ts`, `server/*.ts`) and never bundled into client assets.
- User-generated preview code executes inside an isolated `<iframe sandbox="allow-scripts">` without `allow-same-origin`.
- GitHub OAuth tokens are stored server-side behind `HttpOnly; Secure; SameSite=None` session cookies with single-use CSRF state validation and `Origin` checks on mutations.
