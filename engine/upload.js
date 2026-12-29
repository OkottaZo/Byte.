"use strict";

const UPLOAD_SIZE_BYTES = 8 * 1024 * 1024;

async function handleUpload(request, response) {
  if (request.method !== "POST") {
    response.writeHead(405, {
      Allow: "POST",
      "Cache-Control": "no-store"
    });
    response.end();
    return;
  }

  let bytesReceived = 0;

  try {
    for await (const chunk of request) {
      bytesReceived += chunk.length;

      if (bytesReceived > UPLOAD_SIZE_BYTES) {
        response.writeHead(413, {
          "Cache-Control": "no-store"
        });
        response.end("Upload is larger than the allowed test payload.");
        return;
      }
    }
  } catch (error) {
    if (!response.headersSent) {
      response.writeHead(400, {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store"
      });
      response.end("Upload could not be read.");
    }
    return;
  }

  if (bytesReceived !== UPLOAD_SIZE_BYTES) {
    response.writeHead(400, {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store"
    });
    response.end("Upload did not match the expected test payload size.");
    return;
  }

  response.writeHead(204, {
    "Cache-Control": "no-store"
  });
  response.end();
}

module.exports = { handleUpload, UPLOAD_SIZE_BYTES };
