# Network engine integration specification

This document describes a future interface. It does not implement endpoints, transfer logic, calculations, progress sampling, or results.

## Ownership and placement

- `server.js` remains responsible for serving static files only. Do not add measurement endpoints to it directly.
- Add a separate plain JavaScript module (suggested: `engine/measurement-engine.js`) for server-side measurement orchestration and protocol validation. Keep transport mechanics separate from UI rendering.
- Add a small `public/measurement-client.js` module for browser requests, cancellation, event parsing, and schema validation. `public/app.js` should own presentation state only.
- The browser owns user intent, request cancellation, accessible status messages, and rendering. The server-side engine owns measurement operations, resource limits, and the authoritative final result.

## Future HTTP contract (not currently present)

| Method and path | Purpose | Response |
| --- | --- | --- |
| `POST /api/test-sessions` | Start a measurement session | `202` with `{ "sessionId": "opaque-id", "eventsUrl": "/api/test-sessions/opaque-id/events" }` |
| `GET /api/test-sessions/{id}/events` | Receive progress and terminal events, preferably Server-Sent Events | `text/event-stream`; events below |
| `DELETE /api/test-sessions/{id}` | Request cancellation | `204` once cancellation is accepted |

The API must be added as an explicit, narrow route layer separate from static-file resolution. Validate method, content type, request size, identifier format, session ownership/lifetime, and origin/CSRF strategy before enabling it. Use TLS in any deployment beyond localhost. These are design points to resolve before shipping the engine.

## Event and result data

Use JSON UTF-8. A progress event should identify a stage and human-readable status without publishing a made-up speed or percentage. Example shape:

```json
{ "type": "progress", "stage": "download", "message": "Download phase" }
```

Terminal success event:

```json
{
  "type": "complete",
  "result": {
    "downloadMbps": 0,
    "uploadMbps": 0,
    "latencyMs": 0,
    "jitterMs": 0,
    "packetLossPercent": 0,
    "durationMs": 0
  }
}
```

The zeroes above illustrate field types only; they are not defaults or sample measurements. The implementation must return actual collected values or an explicit unavailable/error state. Validate finite numeric values and documented bounds at the boundary. Optional future fields such as `loadedLatencyMs` should be versioned or nullable with documented semantics.

Failure event:

```json
{ "type": "error", "code": "MEASUREMENT_FAILED", "message": "Measurement could not be completed." }
```

Cancellation should emit `{ "type": "cancelled" }` when the event stream is still connected. A client disconnect should also signal cancellation to the engine and release resources. Define timeouts, concurrency limits, and cleanup policy before implementation.

## JSDoc boundary examples

Documentation-only types; these functions are not implemented here:

```js
/** @typedef {{ downloadMbps: number, uploadMbps: number, latencyMs: number,
 * jitterMs: number|null, packetLossPercent: number|null, durationMs: number }} MeasurementResult */
/** @typedef {{ type: 'progress', stage: string, message: string }} ProgressEvent */
/** @typedef {{ type: 'complete', result: MeasurementResult }} CompleteEvent */
/** @typedef {{ type: 'error', code: string, message: string }} ErrorEvent */
/** @typedef {{ type: 'cancelled' }} CancelledEvent */
/** @typedef {ProgressEvent|CompleteEvent|ErrorEvent|CancelledEvent} MeasurementEvent */

/** @typedef {{ signal: AbortSignal, onEvent: (event: MeasurementEvent) => void }} MeasurementOptions */
/** @typedef {{ run: (options: MeasurementOptions) => Promise<MeasurementResult> }} MeasurementEngine */
```

## UI integration behavior

1. Keep all metric fields at `--` and the gauge in `STANDBY` until the engine is connected.
2. On a future user start action, create an `AbortController`, disable duplicate starts, and show only server-provided stage text. Do not infer progress or show guessed values.
3. Render only schema-validated fields from a complete result. Unknown optional metrics remain `--`.
4. On error, keep metrics unavailable, show a useful message, and expose a retry only if the engine contract supports it.
5. On cancellation, return to an idle state and release the browser request and server resources.

The existing `public/app.js` intentionally does none of the above beyond preserving the unavailable state.
