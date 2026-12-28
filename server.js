const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");

const HOST = process.env.HOST || "127.0.0.1";
const PORT = Number(process.env.PORT || 3000);
const PUBLIC_ROOT = path.resolve(__dirname, "public");
const ROUTES = new Map([
  ["/", { file: "index.html", type: "text/html; charset=utf-8" }],
  ["/style.css", { file: "style.css", type: "text/css; charset=utf-8" }],
  ["/app.js", { file: "app.js", type: "text/javascript; charset=utf-8" }]
]);
const ASSET_TYPES = new Map([
  [".png", "image/png"], [".jpg", "image/jpeg"], [".jpeg", "image/jpeg"],
  [".webp", "image/webp"], [".svg", "image/svg+xml; charset=utf-8"],
  [".ico", "image/x-icon"]
]);

function securityHeaders() {
  return {
    "Content-Security-Policy": "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "X-Frame-Options": "DENY",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "Cache-Control": "no-store"
  };
}

function send(response, status, type, body, extra = {}) {
  response.writeHead(status, { ...securityHeaders(), "Content-Type": type, ...extra });
  response.end(body);
}

function resolveRequest(pathname) {
  if (ROUTES.has(pathname)) return { ...ROUTES.get(pathname), filePath: path.join(PUBLIC_ROOT, ROUTES.get(pathname).file) };
  if (!pathname.startsWith("/assets/")) return null;
  let decoded;
  try { decoded = decodeURIComponent(pathname); } catch { return null; }
  if (decoded.includes("\\") || decoded.includes("\0")) return null;
  const relative = decoded.slice(1);
  const filePath = path.resolve(PUBLIC_ROOT, relative);
  if (!filePath.startsWith(`${path.resolve(PUBLIC_ROOT)}${path.sep}`)) return null;
  const type = ASSET_TYPES.get(path.extname(filePath).toLowerCase());
  return type ? { filePath, type } : null;
}

function createServer() {
  return http.createServer(async (request, response) => {
    if (request.method !== "GET" && request.method !== "HEAD") {
      send(response, 405, "text/plain; charset=utf-8", "Method Not Allowed", { Allow: "GET, HEAD" });
      return;
    }
    let pathname;
    try { pathname = new URL(request.url || "/", `http://${HOST}`).pathname; }
    catch { send(response, 400, "text/plain; charset=utf-8", "Bad Request"); return; }
    const route = resolveRequest(pathname);
    if (!route) { send(response, 404, "text/plain; charset=utf-8", "Not Found"); return; }
    try {
      const content = await fs.readFile(route.filePath);
      response.writeHead(200, { ...securityHeaders(), "Content-Type": route.type, "Content-Length": content.length });
      response.end(request.method === "HEAD" ? undefined : content);
    } catch (error) {
      if (error.code === "ENOENT" || error.code === "EISDIR") send(response, 404, "text/plain; charset=utf-8", "Not Found");
      else {
        console.error("Static file error:", error.message);
        send(response, 500, "text/plain; charset=utf-8", "Internal Server Error");
      }
    }
  });
}

if (require.main === module) {
  const server = createServer();
  server.listen(PORT, HOST, () => console.log(`BYTE is available at http://${HOST}:${PORT}`));
  const shutdown = (signal) => server.close(() => { console.log(`BYTE stopped (${signal}).`); process.exit(0); });
  process.once("SIGINT", () => shutdown("SIGINT"));
  process.once("SIGTERM", () => shutdown("SIGTERM"));
}

module.exports = { createServer, resolveRequest, HOST, PORT };
