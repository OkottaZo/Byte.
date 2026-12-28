# BYTE

BYTE is a lightweight connection performance website. This phase provides the interface, a local static server, and a documented contract for a future measurement engine. **Actual download, upload, latency, jitter, and packet-loss measurements are not implemented.** No values are simulated.

## Current features

- Responsive burgundy and crimson interface with explicit engine-unavailable status.
- Idle gauge and unavailable metric placeholders; the test button remains disabled.
- Native Node.js HTTP server for the page, local scripts/styles, and approved image formats under `public/assets/`.
- Restrictive response headers, built-in automated tests, and an engine integration specification.
- No third-party runtime dependencies.

## Technology

HTML5, CSS3, browser JavaScript, Node.js native `http`, `fs`, and `path`, and the built-in `node:test` runner.

## Structure

```text
public/                 Browser interface and static files
  assets/               Optional local image assets
  app.js                UI bootstrap; engine intentionally unconnected
  index.html            Main page
  style.css             Responsive styling
server.js               Native static HTTP server
NETWORK_ENGINE_SPEC.md  Future engine and UI contract
 tests/server.test.js   Static server tests
```

## Run locally

Requires Node.js 18 or later. From the project directory:

```powershell
npm.cmd start
```

Open <http://127.0.0.1:3000>. Stop with Ctrl+C. By default the server binds only to `127.0.0.1`; `HOST` and `PORT` can be set intentionally for development.

Run automated tests:

```powershell
npm.cmd test
```

Optional live reload:

```powershell
npm.cmd run dev
```

## Limitations and security notes

The engine is deliberately absent. The static server is a small local development server, not a production deployment system. It has no TLS, authentication, rate limiting, logging policy, or operational monitoring. CSP and other headers reduce some browser attack surface but do not establish that the application is secure. Only GET and HEAD are supported; static paths are allowlisted by route or constrained to recognized image formats within `public/assets/`. No remote scripts, CDNs, APIs, or image resources are requested.

## Engine location

Start with the future client/server boundaries and endpoint/data contract in [`NETWORK_ENGINE_SPEC.md`](NETWORK_ENGINE_SPEC.md). Keep measurement code in its own module and have `public/app.js` render validated results and status events; do not place transfer or calculation logic in presentation code.
