import { startAutosave } from "./autosave.js";
import { renderRideCharts } from "./charts.js";
import { downloadTcx } from "./export.js";
import { connectTrainer } from "./ftms.js";
import { connectHeartRateMonitor } from "./heartrate.js";
import { createRideTracker, summarizeRide } from "./ride.js";
import { DEFAULT_SETTINGS, loadSettings, saveSettings, validateSettings } from "./settings.js";
import { startSimulator } from "./simulator.js";
import { deleteRide, getSetting, loadRides, saveRide, saveSetting } from "./storage.js";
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
  rideSaveState: document.querySelector("#ride-save-state"),
  rideStartButton: document.querySelector("#ride-start-button"),
  ridePauseButton: document.querySelector("#ride-pause-button"),
  rideResumeButton: document.querySelector("#ride-resume-button"),
  rideStopButton: document.querySelector("#ride-stop-button"),
  recoveryPanel: document.querySelector("#recovery-panel"),
  recoveryDescription: document.querySelector("#recovery-description"),
  recoveryResumeButton: document.querySelector("#recovery-resume-button"),
  recoveryDiscardButton: document.querySelector("#recovery-discard-button"),
  rideDetailsForm: document.querySelector("#ride-details-form"),
  rideTitle: document.querySelector("#ride-title"),
  rideNotes: document.querySelector("#ride-notes"),
  rideDetailsStatus: document.querySelector("#ride-details-status"),
  rideSummarySection: document.querySelector("#ride-summary-section"),
  summaryDate: document.querySelector("#summary-date"),
  summaryDuration: document.querySelector("#summary-duration"),
  summaryDistance: document.querySelector("#summary-distance"),
  summaryAveragePower: document.querySelector("#summary-average-power"),
  summaryMaxPower: document.querySelector("#summary-max-power"),
  summaryAverageHeartRate: document.querySelector("#summary-average-hr"),
  summaryCadence: document.querySelector("#summary-cadence"),
  summaryElevation: document.querySelector("#summary-elevation"),
  exportTcxButton: document.querySelector("#export-tcx-button"),
  powerChart: document.querySelector("#power-chart"),
  heartRateChart: document.querySelector("#heart-rate-chart"),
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
let pendingRide = null;
let latestCompletedRide = null;
let rideStorageReady = false;
let wakeLockSentinel = null;
let wakeLockNoticeShown = false;

const rideTracker = createRideTracker({
  getMetrics: () => latestMetrics,
  onUpdate: handleRideUpdate,
});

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
    const ride = rideTracker.getRide();
    const distanceMeters = ride ? ride.distanceMeters : metrics.distanceMeters;
    const distance = distanceMeters / 1000;
    elements.distance.textContent = (settings.units === "mi" ? distance / 1.609344 : distance).toFixed(2);
  }
  const activeRide = rideTracker.getRide();
  if (metrics.elapsedSeconds !== undefined && !activeRide) {
    const minutes = Math.floor(metrics.elapsedSeconds / 60);
    const seconds = metrics.elapsedSeconds % 60;
    elements.elapsed.textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
}

function setRideState(message, active) {
  elements.rideState.textContent = message;
  elements.rideIndicator.dataset.active = String(active);
}

function formatDuration(totalSeconds) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const clock = [hours, minutes, seconds].map((value) => String(value).padStart(2, "0"));
  return hours > 0 ? clock.join(":") : clock.slice(1).join(":");
}

function updateRideControls(ride) {
  const status = ride?.status;
  const hasPendingRide = Boolean(pendingRide);
  elements.rideStartButton.disabled = !rideStorageReady
    || hasPendingRide
    || status === "in_progress"
    || status === "paused";
  elements.rideStartButton.textContent = status === "completed" ? "Start new ride" : "Start ride";
  elements.ridePauseButton.disabled = status !== "in_progress";
  elements.rideResumeButton.disabled = status !== "paused";
  elements.rideStopButton.disabled = status !== "in_progress" && status !== "paused";

  if (hasPendingRide) {
    elements.rideSaveState.textContent = "Unfinished ride needs your attention";
  } else if (status === "in_progress") {
    elements.rideSaveState.textContent = "Recording · autosaves every 30 seconds";
  } else if (status === "paused") {
    elements.rideSaveState.textContent = "Paused · saved on this device";
  } else if (status === "completed") {
    elements.rideSaveState.textContent = "Ride saved on this device";
  } else {
    elements.rideSaveState.textContent = "Ready to record";
  }
}

function renderRideSummary(ride) {
  if (!ride) {
    elements.rideSummarySection.hidden = true;
    return;
  }

  const summary = summarizeRide(ride);
  const startDate = new Date(ride.startedAt);
  const distance = summary.distanceMeters / 1000;
  const displayDistance = settings.units === "mi" ? distance / 1.609344 : distance;
  elements.summaryDate.textContent = `${ride.title || "Indoor ride"} · ${startDate.toLocaleString()}`;
  elements.summaryDuration.textContent = formatDuration(summary.durationSeconds);
  elements.summaryDistance.textContent = `${displayDistance.toFixed(2)} ${settings.units}`;
  elements.summaryAveragePower.textContent = summary.averagePowerW === null ? "--" : `${Math.round(summary.averagePowerW)} W`;
  elements.summaryMaxPower.textContent = summary.maxPowerW === null ? "--" : `${summary.maxPowerW} W`;
  elements.summaryAverageHeartRate.textContent = summary.averageHeartRateBpm === null
    ? "--"
    : `${Math.round(summary.averageHeartRateBpm)} bpm`;
  elements.summaryCadence.textContent = summary.averageCadenceRpm === null
    ? "--"
    : `${Math.round(summary.averageCadenceRpm)} rpm`;
  elements.summaryElevation.textContent = `${Math.round(summary.elevationGainMeters)} m`;
  elements.exportTcxButton.disabled = ride.status !== "completed";
  renderRideCharts(ride, elements.powerChart, elements.heartRateChart);
  elements.rideSummarySection.hidden = false;
}

function persistRide(ride) {
  void saveRide(ride).then(() => {
    const currentRide = rideTracker.getRide();
    if (currentRide?.id === ride.id) {
      elements.rideSaveState.textContent = currentRide.status === "in_progress"
        ? "Recording · saved on this device"
        : "Ride saved on this device";
    }
  }).catch((error) => {
    elements.rideSaveState.textContent = "Ride save failed";
    showNotice(`Could not save ride: ${error.message}`, "error");
  });
}

function handleRideUpdate(ride, { reason, persist }) {
  elements.elapsed.textContent = formatDuration(ride.durationSeconds);
  const distance = ride.distanceMeters / 1000;
  const displayDistance = settings.units === "mi" ? distance / 1.609344 : distance;
  elements.distance.textContent = displayDistance.toFixed(2);
  updateRideControls(ride);
  renderRideSummary(ride);
  if (["started", "restored", "loaded"].includes(reason)) {
    elements.rideTitle.value = ride.title;
    elements.rideNotes.value = ride.notes;
  }
  if (reason === "completed") {
    latestCompletedRide = ride;
  }
  if (persist) {
    persistRide(ride);
  }
}

async function initializeRides() {
  try {
    const savedRides = await loadRides();
    latestCompletedRide = savedRides.find((ride) => ride.status === "completed") ?? null;
    pendingRide = savedRides.find((ride) => ["in_progress", "paused"].includes(ride.status)) ?? null;

    if (pendingRide) {
      elements.recoveryPanel.hidden = false;
      const startDate = new Date(pendingRide.startedAt).toLocaleString();
      elements.recoveryDescription.textContent = `${pendingRide.title || "Indoor ride"} · ${startDate} · ${formatDuration(pendingRide.durationSeconds)} recorded`;
      elements.rideTitle.value = pendingRide.title;
      elements.rideNotes.value = pendingRide.notes;
      elements.rideSaveState.textContent = "Unfinished ride needs your attention";
    } else if (latestCompletedRide) {
      rideTracker.loadCompleted(latestCompletedRide);
    } else {
      const draft = await getSetting("ride-draft");
      if (draft) {
        elements.rideTitle.value = draft.title ?? "";
        elements.rideNotes.value = draft.notes ?? "";
      }
      updateRideControls(null);
    }
    rideStorageReady = true;
    updateRideControls(rideTracker.getRide());
  } catch (error) {
    showNotice(`Could not load saved rides: ${error.message}`, "error");
    elements.rideSaveState.textContent = "Ride storage unavailable";
  }
}

async function resumeRecoveredRide() {
  if (!pendingRide) {
    return;
  }

  try {
    rideTracker.restore(pendingRide);
    pendingRide = null;
    elements.recoveryPanel.hidden = true;
    updateRideControls(rideTracker.getRide());
    clearNotice();
  } catch (error) {
    showNotice(`Could not recover saved ride: ${error.message}`, "error");
  }
}

async function discardRecoveredRide() {
  if (!pendingRide || !window.confirm("Discard this unfinished ride? This cannot be undone.")) {
    return;
  }

  try {
    await deleteRide(pendingRide.id);
    pendingRide = null;
    elements.recoveryPanel.hidden = true;
    if (latestCompletedRide) {
      rideTracker.loadCompleted(latestCompletedRide);
    } else {
      updateRideControls(null);
      renderRideSummary(null);
      elements.rideTitle.value = "";
      elements.rideNotes.value = "";
    }
    clearNotice();
  } catch (error) {
    showNotice(`Could not discard saved ride: ${error.message}`, "error");
  }
}

function startRide() {
  if (pendingRide || !rideStorageReady) {
    return;
  }

  try {
    clearNotice();
    rideTracker.start({
      title: elements.rideTitle.value,
      notes: elements.rideNotes.value,
    });
    void requestScreenWakeLock();
  } catch (error) {
    showNotice(error.message, "error");
  }
}

function pauseRide() {
  rideTracker.pause();
  void releaseScreenWakeLock();
}

function resumeRide() {
  rideTracker.resume();
  void requestScreenWakeLock();
}

function finishRide() {
  rideTracker.stop();
  void releaseScreenWakeLock();
}

async function saveRideDetails(event) {
  event.preventDefault();
  const details = {
    title: elements.rideTitle.value,
    notes: elements.rideNotes.value,
  };
  const currentRide = rideTracker.getRide();

  elements.rideDetailsStatus.textContent = "Saving…";
  try {
    if (currentRide) {
      rideTracker.updateDetails(details);
    } else {
      await saveSetting("ride-draft", {
        title: details.title.trim(),
        notes: details.notes.trim(),
      });
    }
    elements.rideDetailsStatus.textContent = "Ride details saved.";
  } catch (error) {
    elements.rideDetailsStatus.textContent = `Could not save ride details: ${error.message}`;
  }
}

async function requestScreenWakeLock() {
  if (!navigator.wakeLock?.request || wakeLockSentinel) {
    if (!wakeLockNoticeShown && !navigator.wakeLock?.request) {
      showNotice("Screen Wake Lock is not available here; the ride will continue if the screen sleeps.");
      wakeLockNoticeShown = true;
    }
    return;
  }

  try {
    wakeLockSentinel = await navigator.wakeLock.request("screen");
    wakeLockSentinel.addEventListener("release", () => {
      wakeLockSentinel = null;
    }, { once: true });
  } catch (error) {
    showNotice(`Could not keep the screen awake: ${error.message}`);
    wakeLockNoticeShown = true;
  }
}

async function releaseScreenWakeLock() {
  if (!wakeLockSentinel) {
    return;
  }

  const lock = wakeLockSentinel;
  wakeLockSentinel = null;
  try {
    await lock.release();
  } catch (error) {
    showNotice(`Could not release screen wake lock: ${error.message}`, "error");
  }
}

function resetMetrics() {
  latestMetrics = {};
  elements.power.textContent = "--";
  elements.heartRate.textContent = "--";
  elements.speed.textContent = "--";
  elements.cadence.textContent = "--";
  elements.distance.textContent = "--";
  const activeRide = rideTracker.getRide();
  elements.elapsed.textContent = activeRide ? formatDuration(activeRide.durationSeconds) : "00:00";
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
    renderRideSummary(rideTracker.getRide());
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
    renderRideSummary(rideTracker.getRide());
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
elements.rideDetailsForm.addEventListener("submit", (event) => void saveRideDetails(event));
elements.rideStartButton.addEventListener("click", startRide);
elements.ridePauseButton.addEventListener("click", pauseRide);
elements.rideResumeButton.addEventListener("click", resumeRide);
elements.rideStopButton.addEventListener("click", finishRide);
elements.recoveryResumeButton.addEventListener("click", () => void resumeRecoveredRide());
elements.recoveryDiscardButton.addEventListener("click", () => void discardRecoveredRide());
elements.exportTcxButton.addEventListener("click", () => {
  const ride = rideTracker.getRide();
  if (!ride || ride.status !== "completed") {
    showNotice("Finish the ride before exporting it.", "error");
    return;
  }
  downloadTcx(ride);
});
document.addEventListener("visibilitychange", () => {
  const ride = rideTracker.getRide();
  if (document.visibilityState === "visible" && ride?.status === "in_progress") {
    void requestScreenWakeLock();
  }
});
window.addEventListener("pagehide", () => {
  void releaseScreenWakeLock();
});
startAutosave(
  () => rideTracker.getRide(),
  saveRide,
  (message) => {
    elements.rideSaveState.textContent = "Autosave failed";
    showNotice(message, "error");
  },
);
void initializeSettings();
void initializeRides();
