import { startAutosave } from "./autosave.js?v=23";
import { applyBackup, backupFileName, createBackup, parseBackup } from "./backup.js?v=23";
import { renderRideCharts } from "./charts.js?v=23";
import { connectClick } from "./click.js?v=23";
import { SHIFT_BUTTONS, START_GEAR, gearGrade, shiftGear } from "./gears.js?v=23";
import { createTcxFile } from "./export.js?v=23";
import { connectTrainer } from "./ftms.js?v=23";
import { searchAddress } from "./geocode.js?v=23";
import { parseGpx } from "./gpx.js?v=23";
import { buildRoute, isLoop, routeStateAtDistance } from "./grade.js?v=23";
import { renderHistoryList, routeThumbnail } from "./history.js?v=23";
import { connectHeartRateMonitor } from "./heartrate.js?v=23";
import { setupHoldButton } from "./hold.js?v=23";
import { createRouteMap, loadLeaflet, showMapUnavailable } from "./map.js?v=23";
import { createRideTracker, estimateCalories, summarizeRide } from "./ride.js?v=23";
import { routeBetween } from "./router.js?v=23";
import { DEFAULT_SETTINGS, loadSettings, saveSettings, validateSettings } from "./settings.js?v=23";
import { startSimulator } from "./simulator.js?v=23";
import { deleteRide, deleteRoute, getSetting, loadRides, loadRoutes, saveRide, saveRoute, saveSetting } from "./storage.js?v=23";
import { getHeartRateZone, getPowerZone } from "./zones.js?v=23";

const elements = {
  appTabs: document.querySelector(".app-tabs"),
  rideTab: document.querySelector("#ride-tab"),
  historyTab: document.querySelector("#history-tab"),
  routesTab: document.querySelector("#routes-tab"),
  settingsTab: document.querySelector("#settings-tab"),
  ridePanel: document.querySelector("#ride-panel"),
  historyPanel: document.querySelector("#history-panel"),
  routesPanel: document.querySelector("#routes-panel"),
  settingsPanel: document.querySelector("#settings-panel"),
  simulatorButton: document.querySelector("#simulator-button"),
  ergBar: document.querySelector("#erg-bar"),
  targetPowerInput: document.querySelector("#target-power-input"),
  targetPowerDownButton: document.querySelector("#target-power-down-button"),
  targetPowerUpButton: document.querySelector("#target-power-up-button"),
  targetPowerApplyButton: document.querySelector("#target-power-apply-button"),
  ergStatus: document.querySelector("#erg-status"),
  trainerMode: document.querySelector("#trainer-mode"),
  trainerStatus: document.querySelector("#trainer-status"),
  heartStatus: document.querySelector("#heart-status"),
  notice: document.querySelector("#notice"),
  rideSaveState: document.querySelector("#ride-save-state"),
  rideStartButton: document.querySelector("#ride-start-button"),
  ridePauseButton: document.querySelector("#ride-pause-button"),
  rideResumeButton: document.querySelector("#ride-resume-button"),
  rideStopButton: document.querySelector("#ride-stop-button"),
  rideKeepButton: document.querySelector("#ride-keep-button"),
  rideFinishButton: document.querySelector("#ride-finish-button"),
  recoveryPanel: document.querySelector("#recovery-panel"),
  recoveryDescription: document.querySelector("#recovery-description"),
  recoveryResumeButton: document.querySelector("#recovery-resume-button"),
  recoveryDiscardButton: document.querySelector("#recovery-discard-button"),
  rideDetailsForm: document.querySelector("#ride-details-form"),
  rideTitle: document.querySelector("#ride-title"),
  rideNotes: document.querySelector("#ride-notes"),
  rideDetailsStatus: document.querySelector("#ride-details-status"),
  rideSummarySection: document.querySelector("#ride-summary-section"),
  historyListView: document.querySelector("#history-list-view"),
  historyList: document.querySelector("#history-list"),
  historyBackButton: document.querySelector("#history-back-button"),
  deleteRideButton: document.querySelector("#delete-ride-button"),
  summaryTitle: document.querySelector("#ride-summary-title"),
  summaryNotes: document.querySelector("#summary-notes"),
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
  backupButton: document.querySelector("#backup-button"),
  clickHandshakeButton: document.querySelector("#click-handshake-button"),
  clickDisconnectButton: document.querySelector("#click-disconnect-button"),
  clickCopyButton: document.querySelector("#click-copy-button"),
  clickLog: document.querySelector("#click-log"),
  gearValue: document.querySelector("#gear-value"),
  rideLeftChip: document.querySelector("#ride-left-chip"),
  rideRightChip: document.querySelector("#ride-right-chip"),
  restoreButton: document.querySelector("#restore-button"),
  restoreInput: document.querySelector("#restore-input"),
  backupStatus: document.querySelector("#backup-status"),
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
  autoPauseLabel: document.querySelector("#auto-pause-label"),
  calories: document.querySelector("#calories-value"),
  grade: document.querySelector("#grade-value"),
  startDetails: document.querySelector("#start-details"),
  startSummary: document.querySelector("#start-summary"),
  startForm: document.querySelector("#start-form"),
  startAddressInput: document.querySelector("#start-address-input"),
  startSearchButton: document.querySelector("#start-search-button"),
  startResults: document.querySelector("#start-results"),
  startSaveButton: document.querySelector("#start-save-button"),
  startForgetButton: document.querySelector("#start-forget-button"),
  startStatus: document.querySelector("#start-status"),
  routeMap: document.querySelector("#route-map"),
  miniMap: document.querySelector("#mini-map"),
  routeCardProgress: document.querySelector("#route-card-progress"),
  openRoutesButton: document.querySelector("#open-routes-button"),
  routeDrawButton: document.querySelector("#route-draw-button"),
  routeUndoButton: document.querySelector("#route-undo-button"),
  routeLoopButton: document.querySelector("#route-loop-button"),
  routeClearButton: document.querySelector("#route-clear-button"),
  drawStatus: document.querySelector("#draw-status"),
  routeNameInput: document.querySelector("#route-name-input"),
  routeSaveButton: document.querySelector("#route-save-button"),
  routeSaveRow: document.querySelector("#route-save-row"),
  routeEditButton: document.querySelector("#route-edit-button"),
  drawTools: document.querySelector("#draw-tools"),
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
let viewedRide = null;
let editingRoutes = false;
let noticeTimer = null;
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
let gradeResendNeeded = false;
let lastSentGrade = null;

// What the trainer was last told: nothing, a power target, or a slope.
let trainerModeState = {};
let ergHolding = false;
let gear = START_GEAR;

function showTrainerMode(mode = trainerModeState) {
  trainerModeState = mode;
  const sign = mode.gradePercent > 0 ? "+" : "";
  const text = mode.targetWatts !== undefined
    ? `ERG ${mode.targetWatts} W`
    : mode.gradePercent !== undefined
      ? `Grade ${sign}${mode.gradePercent.toFixed(1)}%`
      : null;
  const gearText = gearingOn() ? `Gear ${gear}` : null;
  elements.trainerMode.textContent = [gearText, text].filter(Boolean).join(" · ") || "Free ride";
  elements.gearValue.hidden = !gearText;
  elements.gearValue.textContent = `Gear ${gear}`;
}
let gradeErrorShown = false;

const FINISH_HOLD_MS = 5000;
// True from the tap on Finish until the ride is finished or the rider keeps riding.
let confirmingFinish = false;
const finishHold = setupHoldButton(elements.rideFinishButton, { holdMs: FINISH_HOLD_MS, onHeld: finishRide });

const appTabs = [
  { tab: document.querySelector("#ride-tab"), panel: document.querySelector("#ride-panel") },
  { tab: document.querySelector("#routes-tab"), panel: document.querySelector("#routes-panel") },
  { tab: document.querySelector("#history-tab"), panel: document.querySelector("#history-panel") },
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
  isAutoPauseOn: () => settings.autoPause,
});

function updateSettingsForm() {
  for (const [name, value] of Object.entries(settings)) {
    // Settings saved by older versions can hold keys that no longer have a field.
    const field = elements.settingsForm.elements.namedItem(name);
    if (field?.type === "checkbox") {
      field.checked = value;
    } else if (field) {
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
  window.clearTimeout(noticeTimer);
  elements.notice.textContent = message;
  elements.notice.dataset.kind = kind;
  elements.notice.hidden = false;
  if (kind === "info") {
    noticeTimer = window.setTimeout(clearNotice, 8000);
  }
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
  if (selectedTab === elements.historyTab) {
    void showHistoryList();
  }
  window.scrollTo(0, 0);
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
  if (sensor === "trainer") {
    if (state === "disconnected" || state === "simulated") {
      elements.ergStatus.textContent = "";
      showTrainerMode({});
    }
    updateResistanceControls();
  }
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
    // The tile is narrow, so only the zone number is shown.
    elements.heartZone.textContent = getHeartRateZone(heartRateBpm, settings.maxHeartRate, settings.restingHeartRate).split(" · ")[0];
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
    elements.heartZone.textContent = "";
  }
  if (isTrainer) {
    elements.power.textContent = "--";
    elements.powerZone.textContent = "--";
    elements.speed.textContent = "--";
    elements.cadence.textContent = "--";
    // With a ride loaded, distance and elapsed time come from the ride itself.
    if (!rideTracker.getRide()) {
      elements.distance.textContent = "--";
      elements.elapsed.textContent = "00:00";
    }
  }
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
  elements.startSummary.textContent = start ? `Start: ${start.label}` : "Set a start address";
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
  elements.drawTools.hidden = !(drawing || started);
  elements.routeSaveRow.hidden = state.segments === 0;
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
    editingRoutes = false;
    const item = document.createElement("li");
    item.className = "empty-row";
    item.textContent = "No saved routes yet. Draw one on the map or import a GPX file.";
    elements.routeList.append(item);
  }
  elements.routeEditButton.hidden = routes.length === 0;
  elements.routeEditButton.textContent = editingRoutes ? "Done" : "Edit";
  elements.routeEditButton.setAttribute("aria-pressed", String(editingRoutes));

  for (const route of routes) {
    const selected = route.id === activeRouteId;
    const item = document.createElement("li");
    item.className = "route-card";
    item.dataset.active = String(selected);

    const info = document.createElement("span");
    info.className = "route-info";
    const name = document.createElement("strong");
    name.textContent = route.name || "Untitled route";
    const meta = document.createElement("small");
    meta.textContent = `${formatRouteDistance(route.distanceMeters)} · ${Math.round(route.elevationGainMeters)} m ascent`;
    info.append(name, meta);

    const useButton = document.createElement("button");
    useButton.type = "button";
    useButton.className = "route-use";
    useButton.setAttribute("aria-pressed", String(selected));
    useButton.append(routeThumbnail(route), info);
    if (selected) {
      const check = document.createElement("span");
      check.className = "route-check";
      check.setAttribute("aria-hidden", "true");
      check.textContent = "✓";
      useButton.append(check);
    }
    useButton.addEventListener("click", () => selectRoute(selected ? null : route.id));
    item.append(useButton);

    if (editingRoutes) {
      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.className = "link route-delete";
      deleteButton.textContent = "Delete";
      deleteButton.addEventListener("click", () => void removeRoute(route));
      item.append(deleteButton);
    }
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
  if (!elements.simulateGradeCheckbox.checked && !gearingOn()) {
    lastSentGrade = null;
    resetGradeSimulation();
    updateRouteProgressStatus(rideTracker.getRide());
    return;
  }
  lastSentGrade = null;
  void maybeUpdateGrade(rideTracker.getRide(), { takeOver: true });
}

function resetGradeSimulation() {
  const trainer = connections.trainer;
  if (!trainer || !simulationSupported || lastSentGrade === null) {
    return;
  }
  trainer.setSimulation({ gradePercent: 0 }).then(() => {
    lastSentGrade = null;
    showTrainerMode({});
  }).catch(() => {});
}

function updateRouteProgressStatus(ride) {
  const route = activeRoute();
  let status = "Select a route to follow it during a ride.";
  let caption = "";
  let grade = "--";
  if (route) {
    const total = formatRouteDistance(route.distanceMeters);
    const name = route.name || "Untitled route";
    status = `${name} · ${total} ready to ride.`;
    caption = `${name} · ${total}`;
    if (["in_progress", "paused"].includes(ride?.status)) {
      const state = routeStateAtDistance(route, ride.distanceMeters);
      const looping = isLoop(route);
      const done = formatRouteDistance(looping ? state.lapMeters : ride.distanceMeters);
      const lap = looping ? `Lap ${state.lap} · ` : "";
      grade = state.gradePercent.toFixed(1);
      status = `${lap}Route progress ${done} / ${total} · ${grade}% grade`;
      caption = `${lap}${done} / ${total}`;
    }
  }

  elements.gradeStatus.textContent = status;
  elements.routeCardProgress.textContent = caption;
  elements.routeCardProgress.hidden = !route;
  elements.openRoutesButton.hidden = Boolean(route);
  elements.grade.textContent = grade;
}

// The grade is the route's (when "Simulate grade" is on) plus the gear. A power target
// holds until the rider shifts or turns grade simulation on, which is what takeOver means.
async function maybeUpdateGrade(ride, { takeOver = false } = {}) {
  const followRoute = elements.simulateGradeCheckbox.checked;
  if (gradeCommandPending) {
    // A shift made meanwhile is sent when the trainer has answered.
    gradeResendNeeded ||= takeOver;
    return;
  }
  if ((!followRoute && !gearingOn()) || (ergHolding && !takeOver)) {
    return;
  }
  if (!ride || ride.status !== "in_progress") {
    return;
  }
  const route = followRoute ? activeRoute() : null;
  const trainer = connections.trainer;
  if ((followRoute && !route) || !trainer || !simulationSupported || elements.trainerStatus.dataset.state !== "connected") {
    return;
  }

  const routeGrade = route ? routeStateAtDistance(route, ride.distanceMeters).gradePercent * (settings.gradeStrength / 100) : 0;
  const total = routeGrade + (gearingOn() ? gearGrade(gear, settings.gearStep) : 0);
  const gradePercent = Math.max(-40, Math.min(40, Math.round(total * 10) / 10));
  if (lastSentGrade !== null && Math.abs(gradePercent - lastSentGrade) < 0.5 - 1e-9) {
    return;
  }

  gradeCommandPending = true;
  try {
    await trainer.setSimulation({ gradePercent });
    lastSentGrade = gradePercent;
    ergHolding = false;
    showTrainerMode({ gradePercent });
    gradeErrorShown = false;
  } catch (error) {
    if (!gradeErrorShown) {
      showNotice(`Grade simulation failed: ${error.message}`, "error");
      gradeErrorShown = true;
    }
  } finally {
    gradeCommandPending = false;
    if (gradeResendNeeded) {
      gradeResendNeeded = false;
      lastSentGrade = null;
      void maybeUpdateGrade(rideTracker.getRide(), { takeOver: true });
    }
  }
}

function updateResistanceControls() {
  const trainerReady = Boolean(
    connections.trainer
    && trainerControlSupported
    && elements.trainerStatus.dataset.state === "connected",
  );
  elements.ergBar.hidden = !trainerReady;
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
  // The target is newer than any shift still waiting to be sent.
  gradeResendNeeded = false;
  elements.ergStatus.textContent = `Requesting ${watts} W target…`;
  updateResistanceControls();
  try {
    await trainer.setTargetPower(watts);
    elements.targetPowerInput.value = String(watts);
    elements.targetPowerApplyButton.hidden = true;
    elements.ergStatus.textContent = `Target set to ${watts} W.`;
    ergHolding = true;
    showTrainerMode({ targetWatts: watts });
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

function canRestore() {
  return rideStorageReady && !pendingRide
    && !["in_progress", "paused"].includes(rideTracker.getRide()?.status);
}

// The share sheet can save to Files or iCloud Drive; elsewhere the file is downloaded.
async function saveFile(file) {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (error) {
      if (error.name === "AbortError") {
        return false;
      }
    }
  }
  const url = URL.createObjectURL(file);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = file.name;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

function showLastBackup(createdAt) {
  elements.backupStatus.textContent = createdAt
    ? `Last backup: ${new Date(createdAt).toLocaleString()}`
    : "Not backed up yet.";
}

async function backUp() {
  elements.backupButton.disabled = true;
  try {
    const backup = await createBackup();
    const file = new File([JSON.stringify(backup)], backupFileName(backup), { type: "application/json" });
    if (await saveFile(file)) {
      await saveSetting("last-backup", backup.createdAt);
      showLastBackup(backup.createdAt);
    }
  } catch (error) {
    showNotice(`Could not back up: ${error.message}`, "error");
  } finally {
    elements.backupButton.disabled = false;
  }
}

// Zwift Ride has a left and a right controller, each its own Bluetooth device.
const rideControllers = { left: null, right: null };
let connectingSide = null;
let clickStartedAt = 0;
const clickLines = [];
const clickLastKey = new Map();
let controllerHintShown = false;

const sideName = (side) => (side === "left" ? "Left" : "Right");
const otherSide = (side) => (side === "left" ? "right" : "left");

function gearingOn() {
  return Boolean(rideControllers.left || rideControllers.right);
}

function updateControllerChips() {
  for (const side of ["left", "right"]) {
    const chip = side === "left" ? elements.rideLeftChip : elements.rideRightChip;
    const state = connectingSide === side ? "connecting" : rideControllers[side] ? "connected" : "disconnected";
    chip.dataset.state = state;
    chip.querySelector(".chip-status").textContent = state === "connected" ? "Connected"
      : state === "connecting" ? "Connecting" : "Not connected";
  }
  elements.clickDisconnectButton.disabled = !gearingOn();
  elements.clickHandshakeButton.disabled = !gearingOn();
}

// The trainer follows the gear, so whenever the gears start or stop counting it is told.
function gearingChanged() {
  if (gearingOn() || elements.simulateGradeCheckbox.checked) {
    lastSentGrade = null;
    void maybeUpdateGrade(rideTracker.getRide(), { takeOver: true });
  } else {
    resetGradeSimulation();
  }
  showTrainerMode();
}

function shift(direction) {
  const next = shiftGear(gear, direction);
  if (next === gear) {
    return;
  }
  gear = next;
  lastSentGrade = null;
  showTrainerMode();
  void maybeUpdateGrade(rideTracker.getRide(), { takeOver: true });
}

function logClick({ kind, text, key }, source = "") {
  const tag = source ? `${source} ` : "";
  if (kind === "data") {
    // A held button repeats the same message; only changes are interesting.
    if (clickLastKey.get(source) === key) {
      return;
    }
    clickLastKey.set(source, key);
  }
  const seconds = ((Date.now() - clickStartedAt) / 1000).toFixed(1).padStart(5);
  clickLines.push(`${seconds}s ${tag}${kind === "data" ? "<" : "-"} ${text}`);
  clickLines.splice(0, Math.max(0, clickLines.length - 300));
  elements.clickLog.textContent = clickLines.join("\n");
  elements.clickLog.scrollTop = elements.clickLog.scrollHeight;
}

function removeController(controller) {
  let removed = false;
  for (const side of ["left", "right"]) {
    if (rideControllers[side] === controller) {
      rideControllers[side] = null;
      removed = true;
    }
  }
  if (removed) {
    updateControllerChips();
    gearingChanged();
  }
}

// Both devices are called "Zwift Ride", so the hand is only known from the buttons pressed.
function moveController(controller, side) {
  const previous = controller.side;
  const occupant = rideControllers[side];
  rideControllers[side] = controller;
  controller.side = side;
  rideControllers[previous] = occupant && occupant !== controller ? occupant : null;
  if (occupant && occupant !== controller) {
    occupant.side = previous;
  }
  updateControllerChips();
  showNotice(`That was your ${side} controller, so it now shows as ${sideName(side)}.`);
}

function handleControllerEvent(controller, event) {
  if (event.kind === "state") {
    if (event.state === "connected") {
      controller.id = event.id;
      rideControllers[controller.side] = controller;
      updateControllerChips();
      gearingChanged();
    } else {
      removeController(controller);
    }
    return;
  }
  if (event.kind === "buttons") {
    const pressed = event.down.filter((bit) => !controller.down.has(bit));
    controller.down = new Set(event.down);
    for (const bit of pressed) {
      const button = SHIFT_BUTTONS[bit];
      if (!button) {
        continue;
      }
      if (button.side !== controller.side && rideControllers[controller.side] === controller) {
        moveController(controller, button.side);
      }
      shift(button.direction);
    }
    return;
  }
  logClick(event, controller.side);
}

async function toggleController(side) {
  if (connectingSide) {
    return;
  }
  if (rideControllers[side]) {
    const controller = rideControllers[side];
    controller.connection?.disconnect();
    removeController(controller);
    return;
  }
  if (!gearingOn()) {
    clickStartedAt = Date.now();
    clickLines.length = 0;
    clickLastKey.clear();
  }
  const controller = { side, id: null, down: new Set(), connection: null };
  connectingSide = side;
  updateControllerChips();
  if (!controllerHintShown) {
    controllerHintShown = true;
    showNotice("Choose a Zwift Ride in the list. If two are listed, either works: the app finds out which hand it is when you press a button.");
  }
  try {
    const exclude = ["left", "right"].map((name) => rideControllers[name]?.id).filter(Boolean);
    controller.connection = await connectClick((event) => handleControllerEvent(controller, event), { exclude });
    clearNotice();
  } catch (error) {
    if (error.name === "AlreadyConnected") {
      showNotice(`That controller is already connected as ${sideName(otherSide(side))}. Choose the other one.`, "error");
    } else if (error.name !== "NotFoundError") {
      showNotice(`Could not connect the ${side} controller: ${error.message}`, "error");
      logClick({ kind: "info", text: `Failed: ${error.message}` }, side);
    }
  } finally {
    connectingSide = null;
    updateControllerChips();
  }
}

function disconnectControllers() {
  for (const side of ["left", "right"]) {
    const controller = rideControllers[side];
    if (controller) {
      controller.connection?.disconnect();
      removeController(controller);
    }
  }
}

async function copyClickLog() {
  try {
    await navigator.clipboard.writeText(clickLines.join("\n"));
    showNotice("Log copied.");
  } catch (error) {
    showNotice(`Could not copy: ${error.message}`, "error");
  }
}

const counted = (count, noun) => `${count} ${noun}${count === 1 ? "" : "s"}`;

async function restoreFromFile(event) {
  const file = event.target.files?.[0];
  event.target.value = "";
  if (!file) {
    return;
  }

  try {
    const backup = parseBackup(await file.text());
    if (!canRestore()) {
      throw new Error("Finish the current ride first.");
    }
    const made = new Date(backup.createdAt).toLocaleString();
    const contents = `${counted(backup.rides.length, "ride")} and ${counted(backup.routes.length, "route")}`;
    if (!window.confirm(`Restore the backup from ${made}? It holds ${contents}. Those not on this device are added, and your settings are replaced by the ones in the file. The app then reloads.`)) {
      return;
    }
    const added = await applyBackup(backup);
    // The reload makes every screen read the new data; the message has to survive it.
    window.sessionStorage.setItem("restored", `Restored: ${counted(added.rides, "ride")} and ${counted(added.routes, "route")} added.`);
    window.location.reload();
  } catch (error) {
    showNotice(`Could not restore: ${error.message}`, "error");
  }
}

async function initializeBackup() {
  const restored = window.sessionStorage.getItem("restored");
  if (restored) {
    window.sessionStorage.removeItem("restored");
    showNotice(restored);
  }
  try {
    showLastBackup(await getSetting("last-backup"));
  } catch (error) {
    showNotice(`Could not load the last backup date: ${error.message}`, "error");
  }
}

function updateRideControls(ride) {
  const status = ride?.status;
  const hasPendingRide = Boolean(pendingRide);
  const active = status === "in_progress" || status === "paused";
  if (!active && confirmingFinish) {
    confirmingFinish = false;
    finishHold.cancel();
  }
  elements.rideStartButton.disabled = !rideStorageReady
    || hasPendingRide
    || active;
  elements.rideStartButton.textContent = status === "completed" ? "Start new ride" : "Start ride";
  elements.ridePauseButton.disabled = status !== "in_progress";
  elements.rideResumeButton.disabled = status !== "paused";
  elements.rideStopButton.disabled = !active;
  elements.rideStartButton.hidden = active;
  elements.ridePauseButton.hidden = status !== "in_progress" || confirmingFinish;
  elements.rideResumeButton.hidden = status !== "paused" || confirmingFinish;
  elements.rideStopButton.hidden = !active || confirmingFinish;
  elements.rideKeepButton.hidden = !confirmingFinish;
  elements.rideFinishButton.hidden = !confirmingFinish;

  // Restoring reloads the page, which must not interrupt a ride.
  elements.restoreButton.disabled = !canRestore();
  const autoPaused = status === "paused" && Boolean(ride.autoPaused);
  elements.autoPauseLabel.hidden = !autoPaused;

  if (hasPendingRide) {
    elements.rideSaveState.textContent = "Unfinished ride needs your attention";
  } else if (status === "in_progress") {
    elements.rideSaveState.textContent = "Recording · autosaves every 30 seconds";
  } else if (autoPaused) {
    elements.rideSaveState.textContent = "Auto-paused · pedal to resume";
  } else if (status === "paused") {
    elements.rideSaveState.textContent = "Paused · saved on this device";
  } else if (status === "completed") {
    elements.rideSaveState.textContent = "Ride saved on this device";
  } else {
    elements.rideSaveState.textContent = "Ready to record";
  }
}

function showHistoryListView() {
  viewedRide = null;
  elements.rideSummarySection.hidden = true;
  elements.historyListView.hidden = false;
}

async function showHistoryList() {
  showHistoryListView();
  try {
    const rides = await loadRides();
    renderHistoryList(elements.historyList, rides.filter((ride) => ride.status === "completed"), {
      routes,
      formatDuration,
      formatDistance: formatRouteDistance,
      onOpen: (ride) => {
        showRideDetail(ride);
        window.scrollTo(0, 0);
      },
    });
  } catch (error) {
    showNotice(`Could not load saved rides: ${error.message}`, "error");
  }
}

function showRideDetail(ride) {
  viewedRide = ride;
  elements.historyListView.hidden = true;
  elements.rideSummarySection.hidden = false;
  renderRideSummary(ride);
}

function renderRideSummary(ride) {
  const summary = summarizeRide(ride);
  elements.summaryTitle.textContent = ride.title || "Indoor ride";
  elements.summaryDate.textContent = new Date(ride.startedAt).toLocaleString();
  elements.summaryNotes.textContent = ride.notes;
  elements.summaryNotes.hidden = !ride.notes;
  elements.summaryDuration.textContent = formatDuration(summary.durationSeconds);
  elements.summaryDistance.textContent = formatRouteDistance(summary.distanceMeters);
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
  // Charts are sized to their container, which has no width on a hidden tab.
  if (!elements.historyPanel.hidden) {
    renderRideCharts(ride, elements.rideCharts, { units: settings.units });
  }
}

async function removeViewedRide() {
  const ride = viewedRide;
  if (!ride || !window.confirm(`Delete ride "${ride.title || "Indoor ride"}"? This cannot be undone.`)) {
    return;
  }

  try {
    await deleteRide(ride.id);
    if (latestCompletedRide?.id === ride.id) {
      latestCompletedRide = null;
    }
    if (rideTracker.getRide()?.id === ride.id) {
      clearDashboardRide();
    }
    await showHistoryList();
  } catch (error) {
    showNotice(`Could not delete ride: ${error.message}`, "error");
  }
}

function clearDashboardRide() {
  rideTracker.clear();
  elements.elapsed.textContent = "00:00";
  elements.distance.textContent = "0.00";
  elements.calories.textContent = "--";
  elements.rideTitle.value = "";
  elements.rideNotes.value = "";
  updateRideControls(null);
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
  showRideProgress(routeMap);
  showRideProgress(miniMap);
  void maybeUpdateGrade(ride);
  updateRouteProgressStatus(ride);
  if (["started", "restored", "loaded"].includes(reason)) {
    elements.rideTitle.value = ride.title;
    elements.rideNotes.value = ride.notes;
  }
  if (persist) {
    persistRide(ride);
  }
  if (reason === "completed") {
    latestCompletedRide = ride;
    activateTab(elements.historyTab);
    showRideDetail(ride);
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

function askToFinish() {
  confirmingFinish = true;
  updateRideControls(rideTracker.getRide());
  elements.rideFinishButton.focus({ preventScroll: true });
}

function keepRiding() {
  confirmingFinish = false;
  finishHold.cancel();
  updateRideControls(rideTracker.getRide());
  elements.rideStopButton.focus({ preventScroll: true });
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
    autoPause: elements.settingsForm.elements.namedItem("autoPause").checked,
    gradeStrength: Number(formData.get("gradeStrength")),
    gearStep: Number(formData.get("gearStep")),
  };
  const validationError = validateSettings(nextSettings);
  if (validationError) {
    elements.settingsStatus.textContent = validationError;
    elements.settingsStatus.dataset.state = "error";
    return;
  }

  elements.settingsStatus.textContent = "Saving…";
  elements.settingsStatus.dataset.state = "saving";
  try {
    await saveSettings(nextSettings);
    if (nextSettings.gradeStrength !== settings.gradeStrength || nextSettings.gearStep !== settings.gearStep) {
      lastSentGrade = null;
    }
    settings = nextSettings;
    updateUnitLabels();
    void maybeUpdateGrade(rideTracker.getRide());
    renderMetrics(latestMetrics);
    renderRouteList();
    updateRouteProgressStatus(rideTracker.getRide());
    elements.settingsStatus.textContent = "Settings saved.";
    elements.settingsStatus.dataset.state = "saved";
    clearNotice();
  } catch (error) {
    elements.settingsStatus.textContent = `Could not save settings: ${error.message}`;
    elements.settingsStatus.dataset.state = "error";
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
    }
  };
  const onError = (message) => showNotice(message, "error");
  const onControlStatus = ({ supported, simulationSupported: nextSimulationSupported, message }) => {
    trainerControlSupported = supported;
    simulationSupported = nextSimulationSupported;
    // A working ERG row needs no explanation.
    elements.ergStatus.textContent = supported ? "" : message;
    updateResistanceControls();
  };
  const onData = renderMetrics;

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
  if (elements.trainerStatus.dataset.state === "simulated") {
    setSensorStatus("trainer", "disconnected");
  }
  if (elements.heartStatus.dataset.state === "simulated") {
    setSensorStatus("heartRate", "disconnected");
  }
  if (reset) {
    resetMetrics();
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
  connections.simulatorStop = startSimulator(renderMetrics);
}

elements.rideTab.addEventListener("click", () => activateTab(elements.rideTab));
elements.historyTab.addEventListener("click", () => activateTab(elements.historyTab));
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
elements.settingsForm.addEventListener("submit", (event) => event.preventDefault());
elements.settingsForm.addEventListener("change", (event) => void saveSettingsFromForm(event));
elements.notice.addEventListener("click", clearNotice);
elements.backupButton.addEventListener("click", () => void backUp());
elements.restoreButton.addEventListener("click", () => elements.restoreInput.click());
elements.restoreInput.addEventListener("change", (event) => void restoreFromFile(event));
elements.historyBackButton.addEventListener("click", () => void showHistoryList());
elements.deleteRideButton.addEventListener("click", () => void removeViewedRide());
elements.routeEditButton.addEventListener("click", () => {
  editingRoutes = !editingRoutes;
  renderRouteList();
});
elements.targetPowerInput.addEventListener("input", () => {
  elements.targetPowerApplyButton.hidden = false;
  updateResistanceControls();
});
elements.targetPowerInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    void applyTargetPowerFromInput();
  }
});
elements.rideDetailsForm.addEventListener("submit", (event) => void saveRideDetails(event));
elements.rideStartButton.addEventListener("click", startRide);
elements.ridePauseButton.addEventListener("click", pauseRide);
elements.rideResumeButton.addEventListener("click", resumeRide);
elements.rideStopButton.addEventListener("click", askToFinish);
elements.rideKeepButton.addEventListener("click", keepRiding);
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
elements.clickDisconnectButton.addEventListener("click", disconnectControllers);
// A reload that leaves the link open keeps the controller busy for the next page.
window.addEventListener("pagehide", disconnectControllers);
elements.rideLeftChip.addEventListener("click", () => void toggleController("left"));
elements.rideRightChip.addEventListener("click", () => void toggleController("right"));
elements.clickHandshakeButton.addEventListener("click", () => {
  // Some Zwift controllers want extra bytes after "RideOn"; the first reply tells us which.
  for (const controller of Object.values(rideControllers)) {
    controller?.connection?.handshake([0x01, 0x02])
      .catch((error) => logClick({ kind: "info", text: `Failed: ${error.message}` }, controller.side));
  }
});
elements.clickCopyButton.addEventListener("click", () => void copyClickLog());
elements.exportTcxButton.addEventListener("click", () => {
  if (viewedRide) {
    // Built before any await, so the share sheet still counts the tap.
    void saveFile(createTcxFile(viewedRide, routes.find((route) => route.id === viewedRide.routeId)))
      .catch((error) => showNotice(`Could not export: ${error.message}`, "error"));
  }
});
window.addEventListener("resize", () => {
  if (viewedRide && !elements.historyPanel.hidden) {
    renderRideSummary(viewedRide);
  }
});
// The map gets what the other cards leave, which changes when the ERG row comes and goes.
if (window.ResizeObserver) {
  new ResizeObserver(() => miniMap?.refresh()).observe(elements.miniMap);
}
document.addEventListener("visibilitychange", () => {
  const ride = rideTracker.getRide();
  if (document.visibilityState === "visible" && (ride?.status === "in_progress" || ride?.autoPaused)) {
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
void initializeBackup();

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
