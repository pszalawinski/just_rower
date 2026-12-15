import { connectTrainer } from "./ftms.js";
import { connectHeartRateMonitor } from "./heartrate.js";
import { DEFAULT_SETTINGS, loadSettings, saveSettings, validateSettings } from "./settings.js";
import { startSimulator } from "./simulator.js";
import { getHeartRateZone, getPowerZone } from "./zones.js";

const elements = {
  trainerButton: document.querySelector("#trainer-button"),
  heartButton: document.querySelector("#heart-button"),
  simulatorButton: document.querySelector("#simulator-button"),
  trainerStatus: document.querySelector("#trainer-status"),
  heartStatus: document.querySelector("#heart-status"),
  rideState: document.querySelector("#ride-state"),
  rideIndicator: document.querySelector(".ride-indicator"),
  notice: document.querySelector("#notice"),
  settingsForm: document.querySelector("#settings-form"),
  settingsStatus: document.querySelector("#settings-status"),
  power: document.querySelector("#power-value"),
  powerZone: document.querySelector("#power-zone"),
  heartRate: document.querySelector("#heart-rate-value"),
  heartZone: document.querySelector("#heart-zone"),
  speed: document.querySelector("#speed-value"),
  speedUnit: document.querySelector("#speed-unit"),
  cadence: document.querySelector("#cadence-value"),
  distance: document.querySelector("#distance-value"),
  distanceUnit: document.querySelector("#distance-unit"),
  elapsed: document.querySelector("#elapsed-value"),
};

const connections = {
  trainer: null,
  heartRate: null,
  simulatorStop: null,
};
let pendingSensorRequest = false;
let settings = { ...DEFAULT_SETTINGS };
let latestMetrics = {};

function updateSettingsForm() {
  for (const [name, value] of Object.entries(settings)) {
    elements.settingsForm.elements.namedItem(name).value = String(value);
  }
}

function updateUnitLabels() {
  const isMiles = settings.units === "mi";
  elements.speedUnit.textContent = isMiles ? "mph" : "km/h";
  elements.distanceUnit.textContent = settings.units;
}

function showNotice(message, kind = "info") {
  elements.notice.textContent = message;
  elements.notice.dataset.kind = kind;
  elements.notice.hidden = false;
}

function clearNotice() {
  elements.notice.textContent = "";
  elements.notice.hidden = true;
}

function setSensorStatus(sensor, state) {
  const statusElement = sensor === "trainer" ? elements.trainerStatus : elements.heartStatus;
  const button = sensor === "trainer" ? elements.trainerButton : elements.heartButton;
  const labels = {
    disconnected: "Not connected",
    connecting: "Connecting…",
    connected: "Connected",
    reconnecting: "Reconnecting…",
    simulated: "Simulated",
  };

  statusElement.textContent = labels[state] ?? "Not connected";
  statusElement.dataset.state = state;
  button.textContent = state === "connected" || state === "reconnecting" ? "Disconnect" : sensor === "trainer" ? "Connect trainer" : "Connect HR";
}

function renderMetrics(metrics) {
  latestMetrics = { ...latestMetrics, ...metrics };
  if (metrics.powerW !== undefined) {
    const powerW = Math.round(metrics.powerW);
    elements.power.textContent = powerW;
    elements.powerZone.textContent = getPowerZone(powerW, settings.ftp);
  }
  if (metrics.heartRateBpm !== undefined) {
    const heartRateBpm = Math.round(metrics.heartRateBpm);
    elements.heartRate.textContent = heartRateBpm;
    elements.heartZone.textContent = getHeartRateZone(heartRateBpm, settings.maxHeartRate, settings.restingHeartRate);
  }
  if (metrics.speedKph !== undefined) {
    const speed = settings.units === "mi" ? metrics.speedKph / 1.609344 : metrics.speedKph;
    elements.speed.textContent = speed.toFixed(1);
  }
  if (metrics.cadenceRpm !== undefined) {
    elements.cadence.textContent = Math.round(metrics.cadenceRpm);
  }
  if (metrics.distanceMeters !== undefined) {
    const distance = metrics.distanceMeters / 1000;
    elements.distance.textContent = (settings.units === "mi" ? distance / 1.609344 : distance).toFixed(2);
  }
  if (metrics.elapsedSeconds !== undefined) {
    const minutes = Math.floor(metrics.elapsedSeconds / 60);
    const seconds = metrics.elapsedSeconds % 60;
    elements.elapsed.textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
}

function setRideState(message, active) {
  elements.rideState.textContent = message;
  elements.rideIndicator.dataset.active = String(active);
}

function resetMetrics() {
  latestMetrics = {};
  elements.power.textContent = "--";
  elements.heartRate.textContent = "--";
  elements.speed.textContent = "--";
  elements.cadence.textContent = "--";
  elements.distance.textContent = "--";
  elements.elapsed.textContent = "00:00";
}

async function initializeSettings() {
  try {
    const savedSettings = await loadSettings();
    const validationError = validateSettings(savedSettings);
    if (validationError) {
      throw new Error(`Saved settings are invalid: ${validationError}`);
    }
    settings = savedSettings;
    updateSettingsForm();
    updateUnitLabels();
    renderMetrics(latestMetrics);
  } catch (error) {
    updateSettingsForm();
    updateUnitLabels();
    showNotice(`Could not load saved settings. Defaults are shown; save them to continue. ${error.message}`, "error");
  }
}

async function saveSettingsFromForm(event) {
  event.preventDefault();
  const formData = new FormData(elements.settingsForm);
  const nextSettings = {
    ftp: Number(formData.get("ftp")),
    maxHeartRate: Number(formData.get("maxHeartRate")),
    restingHeartRate: Number(formData.get("restingHeartRate")),
    units: formData.get("units"),
  };
  const validationError = validateSettings(nextSettings);
  if (validationError) {
    elements.settingsStatus.textContent = validationError;
    elements.settingsStatus.dataset.state = "error";
    return;
  }

  elements.settingsForm.querySelector('button[type="submit"]').disabled = true;
  elements.settingsStatus.textContent = "Saving…";
  elements.settingsStatus.dataset.state = "saving";
  try {
    await saveSettings(nextSettings);
    settings = nextSettings;
    updateUnitLabels();
    renderMetrics(latestMetrics);
    elements.settingsStatus.textContent = "Settings saved.";
    elements.settingsStatus.dataset.state = "saved";
    clearNotice();
  } catch (error) {
    elements.settingsStatus.textContent = `Could not save settings: ${error.message}`;
    elements.settingsStatus.dataset.state = "error";
  } finally {
    elements.settingsForm.querySelector('button[type="submit"]').disabled = false;
  }
}

async function toggleSensor(sensor) {
  if (pendingSensorRequest) {
    return;
  }

  const connectionKey = sensor === "trainer" ? "trainer" : "heartRate";

  if (connections[connectionKey]) {
    connections[connectionKey].disconnect();
    connections[connectionKey] = null;
    setSensorStatus(sensor, "disconnected");
    if (!connections.trainer && !connections.heartRate && !connections.simulatorStop) {
      setRideState("Ready when you are", false);
    }
    return;
  }

  const wasSimulating = Boolean(connections.simulatorStop);
  stopSimulator(false);
  if (wasSimulating) {
    resetMetrics();
  }
  pendingSensorRequest = true;
  elements.trainerButton.disabled = true;
  elements.heartButton.disabled = true;
  elements.simulatorButton.disabled = true;
  setSensorStatus(sensor, "connecting");
  setRideState(sensor === "trainer" ? "Connecting to trainer" : "Connecting to heart-rate monitor", false);
  clearNotice();

  const onStatus = (state) => {
    setSensorStatus(sensor, state);
    if (state === "connected") {
      clearNotice();
      setRideState(sensor === "trainer" ? "Trainer connected" : "Heart-rate monitor connected", true);
    } else if (state === "reconnecting") {
      setRideState("Reconnecting to sensor", true);
    }
  };
  const onError = (message) => showNotice(message, "error");
  let hasReceivedData = false;
  const onData = (metrics) => {
    renderMetrics(metrics);
    if (!hasReceivedData) {
      setRideState("Live data received", true);
      hasReceivedData = true;
    }
  };

  try {
    connections[connectionKey] = sensor === "trainer"
      ? await connectTrainer(onData, onStatus, onError)
      : await connectHeartRateMonitor(onData, onStatus, onError);
  } catch (error) {
    setSensorStatus(sensor, "disconnected");
    if (error.name === "NotFoundError") {
      showNotice("No device was selected. Try connecting again when your sensor is ready.");
    } else {
      showNotice(error.message, "error");
    }
    if (!connections.trainer && !connections.heartRate) {
      setRideState("Ready when you are", false);
    }
  } finally {
    pendingSensorRequest = false;
    elements.trainerButton.disabled = false;
    elements.heartButton.disabled = false;
    elements.simulatorButton.disabled = false;
  }
}

function stopSimulator(reset = true) {
  if (connections.simulatorStop) {
    connections.simulatorStop();
    connections.simulatorStop = null;
  }
  elements.simulatorButton.setAttribute("aria-pressed", "false");
  elements.simulatorButton.innerHTML = '<span class="sim-icon" aria-hidden="true">▶</span>Start simulator';
  if (elements.trainerStatus.dataset.state === "simulated") {
    setSensorStatus("trainer", "disconnected");
  }
  if (elements.heartStatus.dataset.state === "simulated") {
    setSensorStatus("heartRate", "disconnected");
  }
  if (reset) {
    resetMetrics();
    setRideState("Ready when you are", false);
  }
}

function toggleSimulator() {
  if (connections.simulatorStop) {
    stopSimulator();
    return;
  }

  connections.trainer?.disconnect();
  connections.heartRate?.disconnect();
  connections.trainer = null;
  connections.heartRate = null;
  setSensorStatus("trainer", "simulated");
  setSensorStatus("heartRate", "simulated");
  clearNotice();
  resetMetrics();
  elements.simulatorButton.setAttribute("aria-pressed", "true");
  elements.simulatorButton.innerHTML = '<span class="sim-icon" aria-hidden="true">■</span>Stop simulator';
  setRideState("Simulator running", true);
  connections.simulatorStop = startSimulator(renderMetrics);
}

elements.trainerButton.addEventListener("click", () => void toggleSensor("trainer"));
elements.heartButton.addEventListener("click", () => void toggleSensor("heartRate"));
elements.simulatorButton.addEventListener("click", toggleSimulator);
elements.settingsForm.addEventListener("submit", (event) => void saveSettingsFromForm(event));
void initializeSettings();
