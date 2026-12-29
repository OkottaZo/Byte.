"use strict";

const UPLOAD_SIZE_BYTES = 8 * 1024 * 1024;

function calculateMegabitsPerSecond(byteCount, durationMs) {
  if (durationMs <= 0) {
    throw new Error("Transfer completed too quickly to time.");
  }

  return (byteCount * 8) / (durationMs * 1000);
}

async function measureLatency() {
  const startedAt = performance.now();
  const response = await fetch("/api/ping", { cache: "no-store" });

  if (!response.ok) {
    throw new Error(`Ping request failed with status ${response.status}`);
  }

  return performance.now() - startedAt;
}

async function measureLatencySamples(sampleCount = 5, intervalMs = 150) {
  if (!Number.isInteger(sampleCount) || sampleCount < 2) {
    throw new RangeError("At least two latency samples are required.");
  }

  const samples = [];

  for (let index = 0; index < sampleCount; index += 1) {
    samples.push(await measureLatency());

    if (index < sampleCount - 1) {
      await new Promise((resolve) => setTimeout(resolve, intervalMs));
    }
  }

  return samples;
}

function calculateJitter(samples) {
  if (!Array.isArray(samples) || samples.length < 2) {
    throw new RangeError("At least two latency samples are required.");
  }

  let totalDifference = 0;

  for (let index = 1; index < samples.length; index += 1) {
    totalDifference += Math.abs(samples[index] - samples[index - 1]);
  }

  return totalDifference / (samples.length - 1);
}

async function measureDownload() {
  const startedAt = performance.now();
  const response = await fetch("/api/download", { cache: "no-store" });

  if (!response.ok) {
    throw new Error(`Download request failed with status ${response.status}`);
  }

  const body = await response.arrayBuffer();
  return calculateMegabitsPerSecond(body.byteLength, performance.now() - startedAt);
}

async function measureUpload() {
  const payload = new Uint8Array(UPLOAD_SIZE_BYTES).fill(0x42);
  const startedAt = performance.now();
  const response = await fetch("/api/upload", {
    method: "POST",
    cache: "no-store",
    body: payload
  });

  if (!response.ok) {
    throw new Error(`Upload request failed with status ${response.status}`);
  }

  return calculateMegabitsPerSecond(payload.byteLength, performance.now() - startedAt);
}

window.byteMeasurements = {
  measureLatencySamples,
  calculateJitter,
  measureDownload,
  measureUpload
};