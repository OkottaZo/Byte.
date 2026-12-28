(() => {
  "use strict";
  // The measurement engine is intentionally not connected. Keep this file as the
  // presentation-layer integration point; see ../NETWORK_ENGINE_SPEC.md.
  const status = document.getElementById("status");
  const startButton = document.getElementById("start-test");
  if (status && startButton) {
    startButton.disabled = true;
    status.textContent = "Measurement engine not connected.";
  }
})();
