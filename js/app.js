import { startAutosave } from "./autosave.js?v=17";
import { renderRideCharts } from "./charts.js?v=17";
import { downloadTcx } from "./export.js?v=17";
import { connectTrainer } from "./ftms.js?v=17";
import { searchAddress } from "./geocode.js?v=17";
import { parseGpx } from "./gpx.js?v=17";
import { buildRoute, isLoop, routeStateAtDistance } from "./grade.js?v=17";
import { connectHeartRateMonitor } from "./heartrate.js?v=17";
import { createRouteMap, loadLeaflet, showMapUnavailable } from "./map.js?v=17";
import { createRideTracker, estimateCalories, summarizeRide } from "./ride.js?v=17";
import { routeBetween } from "./router.js?v=17";
import { DEFAULT_SETTINGS, loadSettings, saveSettings, validateSettings } from "./settings.js?v=17";
import { startSimulator } from "./simulator.js?v=17";
import { deleteRide, deleteRoute, getSetting, loadRides, loadRoutes, saveRide, saveRoute, saveSetting } from "./storage.js?v=17";
import { getHeartRateZone, getPowerZone } from "./zones.js?v=17";

const elements = {
  appTabs: document.querySelector(".app-tabs"),
  rideTab: document.querySelector("#ride-tab"),
  trainerTab: document.querySelector("#trainer-tab"),
  routesTab: document.querySelector("#routes-tab"),
  settingsTab: document.querySelector("#settings-tab"),
  ridePanel: document.querySelector("#ride-panel"),
  trainerPanel: document.querySelector("#trainer-panel"),
  routesPanel: document.querySelector("#routes-panel"),
  settingsPanel: document.querySelector("#settings-panel"),
  trainerStatus: document.querySelector("#trainer-status"),
  heartStatus: document.querySelector("#heart-status"),
  simulatorButton: document.querySelector("#simulator-button"),  targetPowerInput: document.querySelector("#target-power-input"),
  targetPowerDownButton: document.querySelector("#target-power-down-button"),
  targetPowerUpButton: document.querySelector("#target-power-up-button"),
  targetPowerApplyButton: document.querySelector("#target-power-apply-button"),
  ergStatus: document.querySelector("#erg-status"),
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
  summaryCalories: document.querySelector("#summary-calories"),
  exportTcxButton: document.querySelector("#export-tcx-button"),
  rideCharts: document.querySelector("#ride-charts"),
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
  calories: document.querySelector("#calories-value"),
  startForm: document.querySelector("#start-form"),
  startAddressInput: document.querySelector("#start-address-input"),
  startSearchButton: document.querySelector("#start-search-button"),
  startResults: document.querySelector("#start-results"),
  startSaveButton: document.querySelector("#start-save-button"),
  startForgetButton: document.querySelector("#start-forget-button"),
  startStatus: document.querySelector("#start-status"),
  routeMap: document.querySelector("#route-map"),
  miniMap: document.querySelector("#mini-map"),
  routeCardSection: document.querySelector("#route-card-section"),
  routeCardProgress: document.querySelector("#route-card-progress"),
  openRoutesButton: document.querySelector("#open-routes-button"),
  routeDrawButton: document.querySelector("#route-draw-button"),
  routeUndoButton: document.querySelector("#route-undo-button"),
  routeLoopButton: document.querySelector("#route-loop-button"),
  routeClearButton: document.querySelector("#route-clear-button"),
  drawStatus: document.querySelector("#draw-status"),
  routeNameInput: document.querySelector("#route-name-input"),
  routeSaveButton: document.querySelector("#route-save-button"),
  gpxInput: document.querySelector("#gpx-input"),
  gpxStatus: document.querySelector("#gpx-status"),
  routeList: document.querySelector("#route-list"),
  simulateGradeCheckbox: document.querySelector("#simulate-grade-checkbox"),
  gradeStatus: document.querySelector("#grade-status"),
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
let trainerControlSupported = false;
let targetCommandPending = false;
let wakeLockSentinel = null;
let wakeLockNoticeShown = false;
let routes = [];
let savedStart = null;
let sessionStart = null;
let activeRouteId = null;
let routeMap = null;
let routeMapLoading = false;
let simulationSupported = false;
let gradeCommandPending = false;
let lastSentGrade = null;
let gradeErrorShown = false;

const appTabs = [
  { tab: document.querySelector("#ride-tab"), panel: document.querySelector("#ride-panel") },
  { tab: document.querySelector("#trainer-tab"), panel: document.querySelector("#trainer-panel") },
  { tab: document.querySelector("#routes-tab"), panel: document.querySelector("#routes-panel") },
  { tab: document.querySelector("#settings-tab"), panel: document.querySelector("#settings-panel") },
];

let miniMap = null;

function activeRoute() {
  return routes.find((route) => route.id === activeRouteId) ?? null;
}

const rideTracker = createRideTracker({
  getMetrics: () => latestMetrics,
  describeLocation: (distanceMeters) => {
    const route = activeRoute();
    return route ? routeStateAtDistance(route, distanceMeters) : null;
  },
  onUpdate: handleRideUpdate,
});

function updateSettingsForm() {
  for (const [name, value] of Object.entries(settings)) {
    // Settings saved by older versions can hold keys that no longer have a field.
    const field = elements.settingsForm.elements.namedItem(name);
    if (field) {
      field.value = String(value);
    }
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

function activateTab(selectedTab, focus = false) {
  for (const { tab, panel } of appTabs) {
    const isSelected = tab === selectedTab;
    tab.setAttribute("aria-selected", String(isSelected));
    tab.tabIndex = isSelected ? 0 : -1;
    panel.hidden = !isSelected;
  }
  if (selectedTab === elements.routesTab) {
    void ensureRouteMap();
  }
  document.body.dataset.panel = selectedTab.id.replace("-tab", "");
  if (selectedTab === elements.rideTab) {
    miniMap?.refresh();
  }
  if (selectedTab === elements.trainerTab) {
    renderRideSummary(rideTracker.getRide());
  }
  if (focus) {
    selectedTab.focus();
  }
}

function handleTabKeydown(event) {
  const currentIndex = appTabs.findIndex(({ tab }) => tab === event.target);
  if (currentIndex === -1) {
    return;
  }
  let nextIndex;
  if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
    nextIndex = (currentIndex + (event.key === "ArrowRight" ? 1 : appTabs.length - 1)) % appTabs.length;
  } else if (event.key === "Home") {
    nextIndex = 0;
  } else if (event.key === "End") {
    nextIndex = appTabs.length - 1;
  } else {
    return;
  }
  event.preventDefault();
  activateTab(appTabs[nextIndex].tab, true);
}

function setSensorStatus(sensor, state) {
  const statusElement = sensor === "trainer" ? elements.trainerStatus : elements.heartStatus;
  const labels = {
    disconnected: "Not connected",
    connecting: "Connecting…",
    connected: "Connected",
    reconnecting: "Reconnecting…",
    simulated: "Simulated",
  };

  statusElement.textContent = labels[state] ?? "Not connected";
  statusElement.dataset.state = state;

  const chip = document.querySelector(`.sensor-chip[data-sensor-toggle="${sensor}"]`);
  if (chip) {
    chip.dataset.state = state;
    chip.querySelector(".chip-status").textContent = labels[state] ?? "Not connected";
  }

  const actionLabel = state === "connected" || state === "reconnecting"
    ? "Disconnect"
    : sensor === "trainer" ? "Connect trainer" : "Connect HR";
  document.querySelectorAll(`[data-sensor-toggle="${sensor}"]`).forEach((button) => {
    if (!button.classList.contains("sensor-chip")) {
      button.textContent = actionLabel;
    }
  });
}

function setAllSensorButtonsDisabled(disabled) {
  document.querySelectorAll("[data-sensor-toggle]").forEach((button) => {
    button.disabled = disabled;
  });
  elements.simulatorButton.disabled = disabled;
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

// Drop a lost sensor's readings so they are not shown or recorded as live data.
function clearSensorMetrics(sensor) {
  const isTrainer = sensor === "trainer";
  const keys = isTrainer
    ? ["speedKph", "powerW", "cadenceRpm", "distanceMeters", "elapsedSeconds"]
    : ["heartRateBpm"];
  // The trainer can relay heart rate when no separate monitor is connected.
  if (isTrainer && elements.heartStatus.dataset.state !== "connected") {
    keys.push("heartRateBpm");
  }
  for (const key of keys) {
    delete latestMetrics[key];
  }

  if (keys.includes("heartRateBpm")) {
    elements.heartRate.textContent = "--";
    elements.heartZone.textContent = "HR zone";
  }
  if (isTrainer) {
    elements.power.textContent = "--";
    elements.powerZone.textContent = "Power zone";
    elements.speed.textContent = "--";
    elements.cadence.textContent = "--";
    // With a ride loaded, distance and elapsed time come from the ride itself.
    if (!rideTracker.getRide()) {
      elements.distance.textContent = "--";
      elements.elapsed.textContent = "00:00";
    }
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

function formatRouteDistance(meters) {
  const distance = meters / 1000;
  const displayDistance = settings.units === "mi" ? distance / 1.609344 : distance;
  return `${displayDistance.toFixed(2)} ${settings.units}`;
}

// A start picked but not saved applies to this session only.
function currentStart() {
  return sessionStart ?? savedStart;
}

function renderStart() {
  const start = currentStart();
  elements.startStatus.textContent = !start
    ? "No start point yet."
    : `${sessionStart ? "Start for this session" : "Default start"}: ${start.label}`;
  elements.startSaveButton.disabled = !sessionStart;
  elements.startForgetButton.disabled = !savedStart;
}

function applyStart(options) {
  routeMap?.setStart(currentStart(), options);
  miniMap?.setStart(currentStart(), options);
  renderStart();
}

async function findStartAddress(event) {
  event.preventDefault();
  const query = elements.startAddressInput.value.trim();
  if (!query) {
    return;
  }

  elements.startSearchButton.disabled = true;
  elements.startResults.textContent = "";
  elements.startStatus.textContent = "Searching…";
  try {
    const results = await searchAddress(query);
    for (const result of results) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "button button-secondary";
      button.textContent = result.label;
      button.addEventListener("click", () => {
        sessionStart = result;
        elements.startResults.textContent = "";
        applyStart({ recenter: true });
      });
      const item = document.createElement("li");
      item.append(button);
      elements.startResults.append(item);
    }
    elements.startStatus.textContent = results.length
      ? "Choose your start point."
      : "No matching address found.";
  } catch (error) {
    elements.startStatus.textContent = `Could not search: ${error.message}`;
  } finally {
    elements.startSearchButton.disabled = false;
  }
}

async function saveDefaultStart() {
  const start = sessionStart;
  if (!start) {
    return;
  }

  try {
    await saveSetting("start-point", start);
    savedStart = start;
    sessionStart = null;
    renderStart();
  } catch (error) {
    showNotice(`Could not save the start point: ${error.message}`, "error");
  }
}

async function forgetDefaultStart() {
  try {
    await saveSetting("start-point", null);
    savedStart = null;
    applyStart();
  } catch (error) {
    showNotice(`Could not forget the start point: ${error.message}`, "error");
  }
}

async function initializeStart() {
  try {
    savedStart = (await getSetting("start-point")) ?? null;
    applyStart();
  } catch (error) {
    showNotice(`Could not load the start point: ${error.message}`, "error");
  }
}

async function ensureRouteMap() {
  if (routeMap) {
    routeMap.refresh();
    return;
  }
  if (routeMapLoading) {
    return;
  }

  routeMapLoading = true;
  elements.routeMap.classList.add("route-map-unavailable");
  elements.routeMap.textContent = "Loading map…";
  try {
    const leafletLoaded = await loadLeaflet();
    if (routeMap) {
      return;
    }
    if (!leafletLoaded) {
      showMapUnavailable(elements.routeMap);
      updateDrawControls();
      return;
    }

    routeMap = createRouteMap(elements.routeMap, {
      onDrawnPointsChange: updateDrawControls,
      onDrawError: (message) => showNotice(`Could not find a road route: ${message}`, "error"),
      routeSegment: routeBetween,
    });
    updateDrawControls();
    routeMap.setStart(currentStart());
    routeMap.displayRoute(activeRoute());
    showRideProgress(routeMap);
  } finally {
    routeMapLoading = false;
  }
}

function updateDrawControls() {
  const drawing = Boolean(routeMap?.isDrawing());
  const state = routeMap?.getDrawState() ?? { busy: false, hasOrigin: false, segments: 0, canCloseLoop: false };
  const started = state.busy || state.hasOrigin || state.segments > 0;
  elements.routeDrawButton.disabled = !routeMap;
  elements.routeDrawButton.setAttribute("aria-pressed", String(drawing));
  elements.routeDrawButton.textContent = drawing ? "Finish drawing" : "Draw route";
  elements.routeUndoButton.disabled = !drawing || !started;
  elements.routeLoopButton.disabled = !drawing || state.busy || !state.canCloseLoop;
  elements.routeClearButton.disabled = !started;
  elements.routeSaveButton.disabled = state.busy || state.segments === 0;
  elements.drawStatus.textContent = state.busy
    ? "Finding the road…"
    : drawing ? "Tap the map to add the next point." : "";
}

function toggleRouteDrawing() {
  if (!routeMap) {
    return;
  }
  if (routeMap.isDrawing()) {
    routeMap.endDraw();
  } else {
    routeMap.beginDraw();
  }
  updateDrawControls();
}

function saveDrawnRoute() {
  if (!routeMap) {
    return;
  }
  const points = routeMap.getDrawnPoints();
  if (points.length < 2) {
    showNotice("Draw at least one road segment before saving a route.", "error");
    return;
  }

  try {
    const name = elements.routeNameInput.value.trim() || `Route ${new Date().toLocaleDateString()}`;
    const route = buildRoute({ name, points });
    routeMap.endDraw();
    routeMap.clearDrawn();
    void persistNewRoute(route, "Drawn route saved.");
  } catch (error) {
    showNotice(`Could not save route: ${error.message}`, "error");
  }
}

async function persistNewRoute(route, message) {
  try {
    await saveRoute(route);
    routes = await loadRoutes();
    elements.routeNameInput.value = "";
    elements.gpxStatus.textContent = message;
    renderRouteList();
    selectRoute(route.id);
  } catch (error) {
    showNotice(`Could not save route: ${error.message}`, "error");
  }
}

function importGpxFile(event) {
  const file = event.target.files?.[0];
  event.target.value = "";
  if (!file) {
    return;
  }

  elements.gpxStatus.textContent = `Reading ${file.name}…`;
  const reader = new FileReader();
  reader.addEventListener("load", () => {
    try {
      const { name, points } = parseGpx(String(reader.result));
      const fallbackName = file.name.replace(/\.gpx$/i, "");
      const route = buildRoute({ name: name || fallbackName, points });
      void persistNewRoute(route, `Imported "${route.name}".`);
    } catch (error) {
      elements.gpxStatus.textContent = `Could not import ${file.name}: ${error.message}`;
    }
  });
  reader.addEventListener("error", () => {
    elements.gpxStatus.textContent = `Could not read ${file.name}.`;
  });
  reader.readAsText(file);
}

function renderRouteList() {
  elements.routeList.textContent = "";
  if (routes.length === 0) {
    const item = document.createElement("li");
    item.className = "compatibility-note";
    item.textContent = "No saved routes yet. Draw one on the map or import a GPX file.";
    elements.routeList.append(item);
  }

  for (const route of routes) {
    const item = document.createElement("li");
    item.className = "route-card";
    item.dataset.active = String(route.id === activeRouteId);

    const info = document.createElement("div");
    info.className = "route-info";
    const name = document.createElement("strong");
    name.textContent = route.name || "Untitled route";
    const meta = document.createElement("p");
    meta.textContent = `${formatRouteDistance(route.distanceMeters)} · ${Math.round(route.elevationGainMeters)} m ascent`;
    info.append(name, meta);

    const actions = document.createElement("div");
    actions.className = "route-actions";
    const useButton = document.createElement("button");
    useButton.type = "button";
    useButton.className = route.id === activeRouteId ? "button button-sim" : "button button-secondary";
    useButton.textContent = route.id === activeRouteId ? "In use" : "Use route";
    useButton.addEventListener("click", () => selectRoute(route.id === activeRouteId ? null : route.id));
    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "button button-danger";
    deleteButton.textContent = "Delete";
    deleteButton.addEventListener("click", () => void removeRoute(route));
    actions.append(useButton, deleteButton);

    item.append(info, actions);
    elements.routeList.append(item);
  }
  updateGradeControls();
}

function showRideProgress(map) {
  const route = activeRoute();
  if (!map || !route) {
    return;
  }
  const ride = rideTracker.getRide();
  const followRide = ["in_progress", "paused"].includes(ride?.status);
  map.setProgress(route, followRide ? ride.distanceMeters : null);
}

function selectRoute(routeId) {
  activeRouteId = routeId;
  lastSentGrade = null;
  const route = activeRoute();
  if (routeMap) {
    routeMap.displayRoute(route);
    showRideProgress(routeMap);
  }
  void ensureMiniMap();
  renderRouteList();
  updateRouteProgressStatus(rideTracker.getRide());
}

async function ensureMiniMap() {
  if (!miniMap) {
    elements.miniMap.classList.add("route-map-unavailable");
    elements.miniMap.textContent = "Loading map…";
  }
  const leafletLoaded = await loadLeaflet();
  if (!leafletLoaded) {
    if (!miniMap) {
      showMapUnavailable(elements.miniMap);
    }
    return;
  }

  if (!miniMap) {
    miniMap = createRouteMap(elements.miniMap, { preview: true });
    if (!miniMap) {
      showMapUnavailable(elements.miniMap);
      return;
    }
    miniMap.setStart(currentStart());
  }
  miniMap.displayRoute(activeRoute());
  showRideProgress(miniMap);
  miniMap.refresh();
}

async function removeRoute(route) {
  if (!window.confirm(`Delete route "${route.name || "Untitled route"}"? This cannot be undone.`)) {
    return;
  }

  try {
    await deleteRoute(route.id);
    if (activeRouteId === route.id) {
      activeRouteId = null;
      lastSentGrade = null;
    }
    routes = await loadRoutes();
    renderRouteList();
    if (routeMap) {
      routeMap.displayRoute(activeRoute());
    }
    miniMap?.displayRoute(activeRoute());
    elements.gpxStatus.textContent = "Route deleted.";
    updateRouteProgressStatus(rideTracker.getRide());
  } catch (error) {
    showNotice(`Could not delete route: ${error.message}`, "error");
  }
}

function updateGradeControls() {
  elements.simulateGradeCheckbox.disabled = !activeRoute();
  if (!activeRoute()) {
    elements.simulateGradeCheckbox.checked = false;
  }
}

function handleSimulateGradeChange() {
  lastSentGrade = null;
  if (!elements.simulateGradeCheckbox.checked) {
    resetGradeSimulation();
    updateRouteProgressStatus(rideTracker.getRide());
    return;
  }
  void maybeUpdateGrade(rideTracker.getRide());
}

function resetGradeSimulation() {
  const trainer = connections.trainer;
  if (!trainer || !simulationSupported || lastSentGrade === null) {
    return;
  }
  trainer.setSimulation({ gradePercent: 0 }).then(() => {
    lastSentGrade = null;
  }).catch(() => {});
}

function updateRouteProgressStatus(ride) {
  const route = activeRoute();
  const progressText = !route
    ? "Select a route to follow it during a ride."
    : !ride || !["in_progress", "paused"].includes(ride.status)
      ? `${route.name || "Untitled route"} · ${formatRouteDistance(route.distanceMeters)} ready to ride.`
      : (() => {
        const state = routeStateAtDistance(route, ride.distanceMeters);
        const looping = isLoop(route);
        const done = formatRouteDistance(looping ? state.lapMeters : ride.distanceMeters);
        const lap = looping ? `Lap ${state.lap} · ` : "";
        return `${lap}Route progress ${done} / ${formatRouteDistance(route.distanceMeters)} · ${state.gradePercent.toFixed(1)}% grade`;
      })();

  elements.gradeStatus.textContent = progressText;
  elements.routeCardProgress.textContent = progressText;
}

async function maybeUpdateGrade(ride) {
  if (gradeCommandPending || !elements.simulateGradeCheckbox.checked) {
    return;
  }
  if (!ride || ride.status !== "in_progress") {
    return;
  }
  const route = activeRoute();
  const trainer = connections.trainer;
  if (!route || !trainer || !simulationSupported || elements.trainerStatus.dataset.state !== "connected") {
    return;
  }

  const state = routeStateAtDistance(route, ride.distanceMeters);
  const gradePercent = Math.round(state.gradePercent * 10) / 10;
  if (lastSentGrade !== null && Math.abs(gradePercent - lastSentGrade) < 0.5) {
    return;
  }

  gradeCommandPending = true;
  try {
    await trainer.setSimulation({ gradePercent });
    lastSentGrade = gradePercent;
    gradeErrorShown = false;
  } catch (error) {
    if (!gradeErrorShown) {
      showNotice(`Grade simulation failed: ${error.message}`, "error");
      gradeErrorShown = true;
    }
  } finally {
    gradeCommandPending = false;
  }
}

function updateResistanceControls() {
  const trainerReady = Boolean(
    connections.trainer
    && trainerControlSupported
    && elements.trainerStatus.dataset.state === "connected",
  );
  const targetPower = Number(elements.targetPowerInput.value);
  const commandDisabled = !trainerReady || targetCommandPending;
  elements.targetPowerDownButton.disabled = commandDisabled || !Number.isInteger(targetPower) || targetPower < 5;
  elements.targetPowerUpButton.disabled = commandDisabled || !Number.isInteger(targetPower) || targetPower > 1995;
  elements.targetPowerApplyButton.disabled = commandDisabled;
}

async function requestTargetPower(watts) {
  const trainer = connections.trainer;
  if (!trainer || !trainerControlSupported || elements.trainerStatus.dataset.state !== "connected") {
    throw new Error("Connect a trainer that supports FTMS target-power control first.");
  }

  targetCommandPending = true;
  elements.ergStatus.textContent = `Requesting ${watts} W target…`;
  updateResistanceControls();
  try {
    await trainer.setTargetPower(watts);
    elements.targetPowerInput.value = String(watts);
    elements.ergStatus.textContent = `Target set to ${watts} W.`;
    if (elements.simulateGradeCheckbox.checked) {
      elements.simulateGradeCheckbox.checked = false;
      showNotice("ERG target set; grade simulation was turned off. The two modes override each other.");
    } else {
      clearNotice();
    }
    return watts;
  } catch (error) {
    elements.ergStatus.textContent = "The trainer did not accept the target.";
    throw error;
  } finally {
    targetCommandPending = false;
    updateResistanceControls();
  }
}

async function applyTargetPowerFromInput() {
  const watts = Number(elements.targetPowerInput.value);
  if (!Number.isInteger(watts) || watts < 0 || watts > 2000) {
    showNotice("Target power must be a whole number from 0 to 2000 watts.", "error");
    return;
  }

  try {
    await requestTargetPower(watts);
  } catch (error) {
    showNotice(error.message, "error");
  }
}

async function adjustTargetPower(delta) {
  const watts = Number(elements.targetPowerInput.value);
  if (!Number.isInteger(watts)) {
    showNotice("Enter a whole-number target power first.", "error");
    return;
  }
  const nextTarget = Math.max(0, Math.min(2000, watts + delta));
  elements.targetPowerInput.value = String(nextTarget);
  await applyTargetPowerFromInput();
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
  elements.rideStartButton.hidden = status === "in_progress" || status === "paused";
  elements.ridePauseButton.hidden = status !== "in_progress";
  elements.rideResumeButton.hidden = status !== "paused";
  elements.rideStopButton.hidden = status !== "in_progress" && status !== "paused";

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
  elements.summaryCalories.textContent = summary.caloriesKcal === null ? "--" : `${summary.caloriesKcal} kcal`;
  elements.exportTcxButton.disabled = ride.status !== "completed";
  elements.rideSummarySection.hidden = false;
  // Charts are sized to their container, which has no width on a hidden tab.
  if (!elements.trainerPanel.hidden) {
    renderRideCharts(ride, elements.rideCharts, { units: settings.units });
  }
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
  elements.calories.textContent = estimateCalories(ride.samples) ?? "--";
  updateRideControls(ride);
  renderRideSummary(ride);
  showRideProgress(routeMap);
  showRideProgress(miniMap);
  void maybeUpdateGrade(ride);
  updateRouteProgressStatus(ride);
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
    if (pendingRide.routeId) {
      selectRoute(pendingRide.routeId);
    }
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
    const ride = rideTracker.start({
      title: elements.rideTitle.value,
      notes: elements.rideNotes.value,
      routeId: activeRouteId,
    });
    void requestScreenWakeLock();
    void maybeUpdateGrade(ride);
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
  resetGradeSimulation();
  const route = activeRoute();
  if (route) {
    routeMap?.setProgress(route, null);
    miniMap?.setProgress(route, null);
  }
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
    renderRouteList();
    updateRouteProgressStatus(rideTracker.getRide());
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
    if (sensor === "trainer") {
      lastSentGrade = null;
    }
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
  setAllSensorButtonsDisabled(true);
  setSensorStatus(sensor, "connecting");
  setRideState(sensor === "trainer" ? "Connecting to trainer" : "Connecting to heart-rate monitor", false);
  clearNotice();

  const onStatus = (state) => {
    setSensorStatus(sensor, state);
    if (state === "reconnecting" || state === "disconnected") {
      clearSensorMetrics(sensor);
    }
    if (sensor === "trainer") {
      trainerControlSupported = state === "connected" ? trainerControlSupported : false;
      simulationSupported = state === "connected" ? simulationSupported : false;
      if (state !== "connected") {
        lastSentGrade = null;
      }
      updateResistanceControls();
    }
    if (state === "connected") {
      clearNotice();
      setRideState(sensor === "trainer" ? "Trainer connected" : "Heart-rate monitor connected", true);
    } else if (state === "reconnecting") {
      setRideState("Reconnecting to sensor", true);
    }
  };
  const onError = (message) => showNotice(message, "error");
  const onControlStatus = ({ supported, simulationSupported: nextSimulationSupported, message }) => {
    trainerControlSupported = supported;
    simulationSupported = nextSimulationSupported;
    elements.ergStatus.textContent = message;
    updateResistanceControls();
  };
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
      ? await connectTrainer(onData, onStatus, onError, onControlStatus)
      : await connectHeartRateMonitor(onData, onStatus, onError);
    updateResistanceControls();
  } catch (error) {
    setSensorStatus(sensor, "disconnected");
    if (sensor === "trainer") {
      trainerControlSupported = false;
      updateResistanceControls();
    }
    if (error.name === "NotFoundError") {
      showNotice(sensor === "trainer"
        ? "No trainer was selected. Make sure your KICKR is powered on and choose it from the Bluetooth picker."
        : "No device was selected. Try connecting again when your sensor is ready.");
    } else {
      showNotice(error.message, "error");
    }
    if (!connections.trainer && !connections.heartRate) {
      setRideState("Ready when you are", false);
    }
  } finally {
    pendingSensorRequest = false;
    setAllSensorButtonsDisabled(false);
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

elements.rideTab.addEventListener("click", () => activateTab(elements.rideTab));
elements.trainerTab.addEventListener("click", () => activateTab(elements.trainerTab));
elements.routesTab.addEventListener("click", () => activateTab(elements.routesTab));
elements.settingsTab.addEventListener("click", () => activateTab(elements.settingsTab));
elements.appTabs.addEventListener("keydown", handleTabKeydown);
document.querySelectorAll("[data-sensor-toggle]").forEach((button) => {
  button.addEventListener("click", () => void toggleSensor(button.dataset.sensorToggle));
});
elements.openRoutesButton.addEventListener("click", () => activateTab(elements.routesTab));
elements.simulatorButton.addEventListener("click", toggleSimulator);
elements.targetPowerDownButton.addEventListener("click", () => void adjustTargetPower(-5));
elements.targetPowerUpButton.addEventListener("click", () => void adjustTargetPower(5));
elements.targetPowerApplyButton.addEventListener("click", () => void applyTargetPowerFromInput());
elements.settingsForm.addEventListener("submit", (event) => void saveSettingsFromForm(event));
elements.rideDetailsForm.addEventListener("submit", (event) => void saveRideDetails(event));
elements.rideStartButton.addEventListener("click", startRide);
elements.ridePauseButton.addEventListener("click", pauseRide);
elements.rideResumeButton.addEventListener("click", resumeRide);
elements.rideStopButton.addEventListener("click", finishRide);
elements.recoveryResumeButton.addEventListener("click", () => void resumeRecoveredRide());
elements.recoveryDiscardButton.addEventListener("click", () => void discardRecoveredRide());
elements.routeDrawButton.addEventListener("click", toggleRouteDrawing);
elements.routeUndoButton.addEventListener("click", () => routeMap?.removeLastDrawnPoint());
elements.routeLoopButton.addEventListener("click", () => routeMap?.closeLoop());
elements.routeClearButton.addEventListener("click", () => routeMap?.clearDrawn());
elements.routeSaveButton.addEventListener("click", saveDrawnRoute);
elements.gpxInput.addEventListener("change", importGpxFile);
elements.startForm.addEventListener("submit", (event) => void findStartAddress(event));
elements.startSaveButton.addEventListener("click", () => void saveDefaultStart());
elements.startForgetButton.addEventListener("click", () => void forgetDefaultStart());
elements.simulateGradeCheckbox.addEventListener("change", handleSimulateGradeChange);
elements.exportTcxButton.addEventListener("click", () => {
  const ride = rideTracker.getRide();
  if (!ride || ride.status !== "completed") {
    showNotice("Finish the ride before exporting it.", "error");
    return;
  }
  downloadTcx(ride, routes.find((route) => route.id === ride.routeId));
});
window.addEventListener("resize", () => {
  if (!elements.trainerPanel.hidden) {
    renderRideSummary(rideTracker.getRide());
  }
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
void initializeStart();

async function initializeRoutes() {
  try {
    routes = await loadRoutes();
  } catch (error) {
    showNotice(`Could not load saved routes: ${error.message}`, "error");
    routes = [];
  }
  renderRouteList();
  updateRouteProgressStatus(rideTracker.getRide());
}

void initializeRoutes();
void ensureMiniMap();
