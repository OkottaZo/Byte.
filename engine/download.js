"use strict";

const DOWNLOAD_SIZE_BYTES = 8 * 1024 * 1024;
const DOWNLOAD_PAYLOAD = Buffer.alloc(DOWNLOAD_SIZE_BYTES, 0x42);

function handleDownload(request, response) {
  if (request.method !== "GET") {
    response.writeHead(405, {
      Allow: "GET",
      "Cache-Control": "no-store"
    });
    response.end();
    return;
  }

  response.writeHead(200, {
    "Content-Type": "application/octet-stream",
    "Content-Length": DOWNLOAD_PAYLOAD.length,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  response.end(DOWNLOAD_PAYLOAD);
}

module.exports = { handleDownload, DOWNLOAD_SIZE_BYTES };
