"use strict";

const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const { handlePing } = require("./engine/ping");
const { handleDownload } = require("./engine/download");
const { handleUpload } = require("./engine/upload");

const HOST = process.env.HOST || "127.0.0.1";
const PORT = Number(process.env.PORT || 3000);
const PUBLIC_ROOT = path.resolve(__dirname, "public");

const ROUTES = new Map([
  ["/", { file: "index.html", type: "text/html; charset=utf-8" }],
  ["/style.css", { file: "style.css", type: "text/css; charset=utf-8" }],
  ["/app.js", { file: "app.js", type: "text/javascript; charset=utf-8" }],
  ["/measurement-client.js", {
    file: "measurement-client.js",
    type: "text/javascript; charset=utf-8"
  }]
]);

const ASSET_TYPES = new Map([
  [".png", "image/png"],
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".webp", "image/webp"],
  [".svg", "image/svg+xml; charset=utf-8"],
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

function send(response, status, type, body, extraHeaders = {}) {
  response.writeHead(status, {
    ...securityHeaders(),
    "Content-Type": type,
    ...extraHeaders
  });
  response.end(body);
}

function resolveRequest(pathname) {
  const route = ROUTES.get(pathname);
  if (route) {
    return {
      ...route,
      filePath: path.join(PUBLIC_ROOT, route.file)
    };
  }

  if (!pathname.startsWith("/assets/")) return null;

  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    return null;
  }

  if (decodedPath.includes("\\") || decodedPath.includes("\0")) return null;

  const filePath = path.resolve(PUBLIC_ROOT, decodedPath.slice(1));
  const publicPrefix = `${PUBLIC_ROOT}${path.sep}`;
  if (!filePath.startsWith(publicPrefix)) return null;

  const type = ASSET_TYPES.get(path.extname(filePath).toLowerCase());
  return type ? { filePath, type } : null;
}

function createServer() {
  return http.createServer(async (request, response) => {
    let pathname;

    try {
      pathname = new URL(request.url || "/", `http://${HOST}`).pathname;
    } catch {
      send(response, 400, "text/plain; charset=utf-8", "Bad Request");
      return;
    }

    if (pathname === "/api/upload") {
      await handleUpload(request, response);
      return;
    }

    if (pathname === "/api/download") {
      handleDownload(request, response);
      return;
    }

    if (pathname === "/api/ping") {
      handlePing(request, response);
      return;
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      send(response, 405, "text/plain; charset=utf-8", "Method Not Allowed", {
        Allow: "GET, HEAD"
      });
      return;
    }

    const route = resolveRequest(pathname);
    if (!route) {
      send(response, 404, "text/plain; charset=utf-8", "Not Found");
      return;
    }

    try {
      const content = await fs.readFile(route.filePath);
      const body = request.method === "HEAD" ? undefined : content;
      send(response, 200, route.type, body, { "Content-Length": content.length });
    } catch (error) {
      if (error.code === "ENOENT" || error.code === "EISDIR") {
        send(response, 404, "text/plain; charset=utf-8", "Not Found");
        return;
      }

      console.error("Static file error:", error.message);
      send(response, 500, "text/plain; charset=utf-8", "Internal Server Error");
    }
  });
}

if (require.main === module) {
  const server = createServer();

  server.listen(PORT, HOST, () => {
    console.log(`BYTE is available at http://${HOST}:${PORT}`);
  });

  function shutdown(signal) {
    server.close(() => {
      console.log(`BYTE stopped (${signal}).`);
      process.exit(0);
    });
  }

  process.once("SIGINT", () => shutdown("SIGINT"));
  process.once("SIGTERM", () => shutdown("SIGTERM"));
}

module.exports = { createServer, resolveRequest, HOST, PORT };