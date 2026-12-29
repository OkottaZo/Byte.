# BYTE measurement contract

This file describes the implemented browser-to-server test and its limits.

## Where work lives

- `engine/ping.js`, `engine/download.js`, and `engine/upload.js` implement the narrow HTTP endpoints.
- `server.js` routes those paths before its static-file allowlist.
- `public/measurement-client.js` performs browser requests and calculations using `performance.now()`.
- `public/app.js` sequences the checks and updates the page. It contains no transfer-generation or timing algorithm.

## HTTP endpoints

| Method and path | Purpose | Successful response |
| --- | --- | --- |
| `GET /api/ping` | One minimal round trip | `204`, no body, no-store |
| `GET /api/download` | Deliver the fixed download test payload | `200 application/octet-stream`, exactly 8 MiB, no-store |
| `POST /api/upload` | Receive and discard the upload test payload | `204`, exactly 8 MiB accepted |

Other methods receive `405`. Upload bodies larger than 8 MiB receive `413`; shorter bodies receive `400`. The upload endpoint counts streamed bytes and does not store them.

## Browser measurements

- **Download Mbps:** start the monotonic browser timer before `fetch`; stop after `response.arrayBuffer()` has read the full payload. Calculate `bytesReceived * 8 / (durationMs / 1000) / 1_000_000`.
- **Upload Mbps:** prepare an 8 MiB `Uint8Array`, start the timer, POST it, and stop when the server acknowledgement arrives. Calculate `bytesSent * 8 / (durationMs / 1000) / 1_000_000`.
- **Latency:** collect five real `/api/ping` round trips with 150 ms pauses. Display the median sample.
- **Jitter:** display the mean absolute difference between adjacent latency samples: `sum(abs(sample[i] - sample[i - 1])) / (sampleCount - 1)`. This is the project's HTTP round-trip variation definition; it is not a one-way packet-delay measurement.

The UI runs download, upload, then latency samples in sequence. It shows actual values only after each request completes. The page currently has no cancellation control.

## Data shapes

`measureDownload()` and `measureUpload()` return a Mbps number. `measureLatencySamples()` returns an array of milliseconds. `calculateJitter(samples)` returns a jitter value in milliseconds.

## Limits and next engineering work

- With the default `127.0.0.1` binding, all transfers use loopback. These values do not measure the internet path. Deploy to a remote BYTE host to test that path.
- An 8 MiB sample is a learning baseline, not a calibrated speed-test protocol. Host bandwidth, browser scheduling, connection setup, and sample size affect results.
- TCP hides loss by retransmitting packets. Do not derive packet loss from these HTTP results. A future packet-loss measurement needs an appropriate datagram or browser-supported transport and a separate contract.
- Before public deployment, add HTTPS, origin/CSRF protections for upload, rate/concurrency limits, response-size/resource limits, and monitoring. The current server is a local development service.
- Loaded latency and connection-quality scoring are not implemented.

No third-party speed-test service is used, and measurement values are not simulated.
