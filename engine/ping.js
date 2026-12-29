"use strict";

function handlePing(request, response) {
  if (request.method !== "GET") {
    response.writeHead(405, {
      Allow: "GET",
      "Cache-Control": "no-store"
    });
    response.end();
    return;
  }

  response.writeHead(204, {
    "Cache-Control": "no-store"
  });
  response.end();
}

module.exports = { handlePing };