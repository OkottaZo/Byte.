const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const { createServer } = require("../server");
const { DOWNLOAD_SIZE_BYTES } = require("../engine/download");
const { UPLOAD_SIZE_BYTES } = require("../engine/upload");

const server = createServer();
let base;
const fixture = path.join(__dirname, "..", "public", "assets", "server-test.png");
const fixtureBytes = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/xioAAAAASUVORK5CYII=", "base64");

function request(route, method = "GET", body) {
  return new Promise((resolve, reject) => {
    const headers = body ? { "Content-Length": body.length } : {};
    const req = http.request(`${base}${route}`, { method, headers }, (res) => {
      const chunks = [];
      res.on("data", (chunk) => chunks.push(chunk));
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    });
    req.on("error", reject);
    req.end(body);
  });
}

before(async () => {
  await fs.mkdir(path.dirname(fixture), { recursive: true });
  await fs.writeFile(fixture, fixtureBytes);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  if (server.listening) await new Promise((resolve) => server.close(resolve));
  await fs.rm(fixture, { force: true });
});

test("serves the HTML page with security headers", async () => {
  const res = await request("/");
  assert.equal(res.status, 200);
  assert.match(res.headers["content-type"], /^text\/html/);
  assert.match(res.body.toString(), /Connection overview/);
  assert.equal(res.headers["x-content-type-options"], "nosniff");
  assert.match(res.headers["content-security-policy"], /default-src 'self'/);
});

test("serves the asset logo as the favicon", async () => {
  const res = await request("/assets/byte-emblem.png");
  const page = await request("/");
  assert.equal(res.status, 200);
  assert.equal(res.headers["content-type"], "image/png");
  assert.equal(res.body.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  assert.match(page.body.toString(), /rel="icon" type="image\/png" href="\/assets\/byte-emblem\.png"/);
});

test("serves CSS and browser JavaScript with correct MIME types", async () => {
  const css = await request("/style.css");
  const app = await request("/app.js");
  const client = await request("/measurement-client.js");
  assert.equal(css.status, 200);
  assert.match(css.headers["content-type"], /^text\/css/);
  assert.equal(app.status, 200);
  assert.match(app.headers["content-type"], /^text\/javascript/);
  assert.equal(client.status, 200);
  assert.match(client.headers["content-type"], /^text\/javascript/);
});

test("serves recognized image assets from the assets directory", async () => {
  const res = await request("/assets/server-test.png");
  assert.equal(res.status, 200);
  assert.equal(res.headers["content-type"], "image/png");
  assert.deepEqual(res.body, fixtureBytes);
});

test("ping endpoint returns an uncached empty response", async () => {
  const res = await request("/api/ping");
  assert.equal(res.status, 204);
  assert.equal(res.headers["cache-control"], "no-store");
  assert.equal(res.body.length, 0);
});

test("download endpoint sends the exact payload size", async () => {
  const res = await request("/api/download");
  assert.equal(res.status, 200);
  assert.equal(res.headers["content-type"], "application/octet-stream");
  assert.equal(Number(res.headers["content-length"]), DOWNLOAD_SIZE_BYTES);
  assert.equal(res.body.length, DOWNLOAD_SIZE_BYTES);
  assert.equal(res.body[0], 0x42);
});

test("upload endpoint accepts exactly the configured payload size", async () => {
  const payload = Buffer.alloc(UPLOAD_SIZE_BYTES, 0x42);
  const res = await request("/api/upload", "POST", payload);
  assert.equal(res.status, 204);
  assert.equal(res.headers["cache-control"], "no-store");
});

test("upload endpoint rejects short and oversized bodies", async () => {
  const short = await request("/api/upload", "POST", Buffer.alloc(10));
  const long = await request("/api/upload", "POST", Buffer.alloc(UPLOAD_SIZE_BYTES + 1));
  assert.equal(short.status, 400);
  assert.equal(long.status, 413);
});

test("measurement routes reject unsupported methods", async () => {
  const download = await request("/api/download", "POST");
  const upload = await request("/api/upload", "GET");
  const ping = await request("/api/ping", "POST");
  assert.equal(download.status, 405);
  assert.equal(download.headers.allow, "GET");
  assert.equal(upload.status, 405);
  assert.equal(upload.headers.allow, "POST");
  assert.equal(ping.status, 405);
  assert.equal(ping.headers.allow, "GET");
});

test("returns 404 for missing and unsupported paths", async () => {
  assert.equal((await request("/missing")).status, 404);
  assert.equal((await request("/assets/nope.exe")).status, 404);
});

test("rejects unsupported static methods", async () => {
  const res = await request("/", "POST");
  assert.equal(res.status, 405);
  assert.equal(res.headers.allow, "GET, HEAD");
});

test("blocks path traversal and serves HEAD without a body", async () => {
  assert.equal((await request("/assets/%2e%2e/server.js")).status, 404);
  const head = await request("/", "HEAD");
  assert.equal(head.status, 200);
  assert.equal(head.body.length, 0);
});

test("starts and shuts down cleanly", async () => {
  assert.equal(server.listening, true);
  await new Promise((resolve) => server.close(resolve));
  assert.equal(server.listening, false);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
