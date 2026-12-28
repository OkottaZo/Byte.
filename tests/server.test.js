const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const { createServer } = require("../server");

const server = createServer();
let base;
const fixture = path.join(__dirname, "..", "public", "assets", "server-test.png");
const fixtureBytes = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/xioAAAAASUVORK5CYII=", "base64");

function request(route, method = "GET") {
  return new Promise((resolve, reject) => {
    const req = http.request(`${base}${route}`, { method }, (res) => {
      const chunks = [];
      res.on("data", (chunk) => chunks.push(chunk));
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    });
    req.on("error", reject);
    req.end();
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
  assert.match(res.body.toString(), /Measurement engine not connected/);
  assert.equal(res.headers["x-content-type-options"], "nosniff");
  assert.match(res.headers["content-security-policy"], /default-src 'self'/);
});
test("serves CSS and JavaScript with correct MIME types", async () => {
  const css = await request("/style.css");
  const js = await request("/app.js");
  assert.equal(css.status, 200);
  assert.match(css.headers["content-type"], /^text\/css/);
  assert.equal(js.status, 200);
  assert.match(js.headers["content-type"], /^text\/javascript/);
});
test("serves recognized image assets from the assets directory", async () => {
  const res = await request("/assets/server-test.png");
  assert.equal(res.status, 200);
  assert.equal(res.headers["content-type"], "image/png");
  assert.deepEqual(res.body, fixtureBytes);
});
test("returns 404 for missing and unsupported paths", async () => {
  assert.equal((await request("/missing")).status, 404);
  assert.equal((await request("/assets/nope.exe")).status, 404);
});
test("rejects unsupported methods and advertises supported methods", async () => {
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
