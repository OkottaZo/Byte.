# BYTE

BYTE is a lightweight browser-to-server connection test built with HTML, CSS, browser JavaScript, and Node.js native modules. It measures real bytes transferred between the browser and the BYTE server. **When run on localhost, results describe the local computer-to-server path, not the internet connection.**

## Current measurements

- Download: one 8 MiB response, timed in the browser until the full response body is read.
- Upload: one 8 MiB request, timed through the server acknowledgement.
- Latency: median of five HTTP round-trip samples, with a 150 ms pause between samples.
- Jitter: average absolute difference between neighboring HTTP round-trip samples. This project-defined HTTP variation is not packet-level jitter.
- No packet-loss result is shown. TCP retransmission hides packet loss from this HTTP interface.

No measurement values are simulated. A remote BYTE host is required to measure the internet path. The default server binds to localhost.

## Technology

HTML5, CSS3, browser JavaScript, Node.js native `http`, `fs`, and `path`, and Node's built-in `node:test` runner. There are no third-party runtime dependencies.

## Structure

```text
public/
  assets/                   Twin-drill logo and optional local images
  app.js                    Button flow and display updates
  measurement-client.js     Browser-side transfer timing and calculations
  index.html                Main page
  style.css                 Responsive styling
engine/
  download.js               Bounded fixed-size download payload
  ping.js                   Minimal HTTP latency response
  upload.js                 Size-limited upload receiver
server.js                   Native HTTP server and route table
NETWORK_ENGINE_SPEC.md      Measurement contract and limitations
tests/server.test.js        Static and API route tests
```

## Run locally

Requires Node.js 18 or later. From the project directory:

```powershell
npm.cmd start
```

Open <http://127.0.0.1:3000>. Stop with Ctrl+C. Run checks with:

```powershell
npm.cmd test
```

Optional watch mode:

```powershell
npm.cmd run dev
```

## Deployment and security limits

The server defaults to `127.0.0.1`. Do not expose it as a public measurement service without adding HTTPS, request-origin protections, rate/concurrency limits, resource monitoring, and a suitable host with enough network capacity. Current upload requests are capped at exactly 8 MiB and discarded after receipt. The 8 MiB download payload is held in memory. Results depend on the route to the BYTE host, browser scheduling, and host capacity; a localhost run is not an internet speed test.

The interface uses CSP and other response headers, but those headers alone do not establish that the app is secure. The HTTP design cannot accurately report packet loss.
