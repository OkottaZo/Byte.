(() => {
  "use strict";

  const startButton = document.getElementById("start-test");
  const status = document.getElementById("status");
  const downloadValue = document.getElementById("download");
  const uploadValue = document.getElementById("upload");
  const latencyValue = document.getElementById("latency");
  const jitterValue = document.getElementById("jitter");
  const gauge = document.querySelector(".gauge");
  const gaugeState = document.querySelector(".gauge-state");
  const measurementClient = window.byteMeasurements;

  function showGaugeState(label, description) {
    if (gaugeState) gaugeState.textContent = label;
    if (gauge) gauge.setAttribute("aria-label", description);
  }

  const helpersReady = measurementClient &&
    typeof measurementClient.measureDownload === "function" &&
    typeof measurementClient.measureUpload === "function" &&
    typeof measurementClient.measureLatencySamples === "function" &&
    typeof measurementClient.calculateJitter === "function";

  if (!startButton || !status || !downloadValue || !uploadValue ||
      !latencyValue || !jitterValue || !helpersReady) {
    if (status) status.textContent = "Measurement tools could not load. Refresh to retry.";
    return;
  }

  startButton.disabled = false;
  status.textContent = "Ready to measure this connection.";
  showGaugeState("READY", "Gauge ready to measure the connection.");

  startButton.addEventListener("click", async () => {
    startButton.disabled = true;
    downloadValue.textContent = "--";
    uploadValue.textContent = "--";
    latencyValue.textContent = "--";
    jitterValue.textContent = "--";

    try {
      status.textContent = "Measuring download…";
      showGaugeState("DOWNLOAD", "Receiving the download test payload.");
      const download = await measurementClient.measureDownload();
      downloadValue.textContent = download.toFixed(1);

      status.textContent = "Measuring upload…";
      showGaugeState("UPLOAD", "Sending the upload test payload.");
      const upload = await measurementClient.measureUpload();
      uploadValue.textContent = upload.toFixed(1);

      status.textContent = "Sampling HTTP latency…";
      showGaugeState("LATENCY", "Measuring five HTTP round trips.");
      const latencySamples = await measurementClient.measureLatencySamples();
      const orderedSamples = [...latencySamples].sort((a, b) => a - b);
      const medianLatency = orderedSamples[Math.floor(orderedSamples.length / 2)];
      const jitter = measurementClient.calculateJitter(latencySamples);
      latencyValue.textContent = medianLatency.toFixed(1);
      jitterValue.textContent = jitter.toFixed(1);

      status.textContent = "Connection check complete.";
      showGaugeState("COMPLETE", "Download, upload, latency, and jitter checks complete.");
    } catch (error) {
      console.error("Connection check failed:", error);
      status.textContent = "A measurement could not complete. Try again.";
      showGaugeState("READY", "Gauge ready for another connection check.");
    } finally {
      startButton.disabled = false;
    }
  });
})();
