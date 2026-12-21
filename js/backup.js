// One JSON file with everything the app has saved, and loading it back.
import { DEFAULT_SETTINGS, loadSettings, saveSettings, validateSettings } from "./settings.js?v=22";
import { getSetting, loadRides, loadRoutes, saveRide, saveRoute, saveSetting } from "./storage.js?v=22";

const APP = "just_rower";
const FORMAT = 1;

export async function createBackup() {
  const rides = await loadRides();
  return {
    app: APP,
    format: FORMAT,
    createdAt: new Date().toISOString(),
    // An unfinished ride belongs to this device until it is finished.
    rides: rides.filter((ride) => ride.status === "completed"),
    routes: await loadRoutes(),
    settings: {
      profile: await loadSettings(),
      startPoint: (await getSetting("start-point")) ?? null,
    },
  };
}

export function backupFileName(backup) {
  const date = new Date(backup.createdAt);
  const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, "0")).join("-");
  return `just-rower-${day}-backup.json`;
}

const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
const hasStrings = (value, keys) => keys.every((key) => typeof value[key] === "string");
const hasNumbers = (value, keys) => keys.every((key) => Number.isFinite(value[key]));

function isRide(ride) {
  return isObject(ride)
    && hasStrings(ride, ["id", "title", "notes", "startedAt"])
    && hasNumbers(ride, ["durationSeconds", "distanceMeters"])
    && ride.status === "completed"
    && Array.isArray(ride.samples) && ride.samples.every(isObject);
}

function isRoute(route) {
  return isObject(route)
    && hasStrings(route, ["id", "createdAt"])
    && hasNumbers(route, ["distanceMeters", "elevationGainMeters"])
    && Array.isArray(route.points) && route.points.length >= 2
    && route.points.every((point) => isObject(point) && hasNumbers(point, ["lat", "lng"]))
    && Array.isArray(route.cumulativeMeters) && route.cumulativeMeters.length === route.points.length
    && Array.isArray(route.ascentMeters);
}

function isStartPoint(start) {
  return start === null || (isObject(start) && hasStrings(start, ["label"]) && hasNumbers(start, ["lat", "lng"]));
}

// Checks the whole file before anything is written, so a bad one changes nothing.
export function parseBackup(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("This is not a backup file.");
  }
  if (!isObject(data) || data.app !== APP) {
    throw new Error("This is not a just_rower backup file.");
  }
  if (data.format !== FORMAT) {
    throw new Error("This backup was made by a newer version of the app. Reload the app and try again.");
  }
  if (!Array.isArray(data.rides) || !data.rides.every(isRide)
    || !Array.isArray(data.routes) || !data.routes.every(isRoute)
    || !isObject(data.settings) || !isObject(data.settings.profile)
    || !isStartPoint(data.settings.startPoint)) {
    throw new Error("The backup file is damaged.");
  }

  // Older profiles can lack newer settings or hold ones that no longer exist.
  const profile = Object.fromEntries(Object.entries(DEFAULT_SETTINGS)
    .map(([key, fallback]) => [key, data.settings.profile[key] ?? fallback]));
  const problem = validateSettings(profile);
  if (problem) {
    throw new Error(`The settings in the backup are invalid: ${problem}`);
  }
  return { ...data, settings: { profile, startPoint: data.settings.startPoint } };
}

// Adds rides and routes that are not here yet; settings are replaced.
export async function applyBackup(backup) {
  const rideIds = new Set((await loadRides()).map((ride) => ride.id));
  const routeIds = new Set((await loadRoutes()).map((route) => route.id));
  const rides = backup.rides.filter((ride) => !rideIds.has(ride.id));
  const routes = backup.routes.filter((route) => !routeIds.has(route.id));

  for (const route of routes) {
    await saveRoute(route);
  }
  for (const ride of rides) {
    await saveRide(ride);
  }
  await saveSettings(backup.settings.profile);
  if (backup.settings.startPoint) {
    await saveSetting("start-point", backup.settings.startPoint);
  }
  return { rides: rides.length, routes: routes.length };
}
