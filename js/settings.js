import { getSetting, saveSetting } from "./storage.js";

const SETTINGS_KEY = "profile";

export const DEFAULT_SETTINGS = Object.freeze({
  ftp: 200,
  maxHeartRate: 190,
  restingHeartRate: 60,
  units: "km",
  mapApiKey: "",
});

export async function loadSettings() {
  const saved = await getSetting(SETTINGS_KEY);
  if (!saved) {
    return { ...DEFAULT_SETTINGS };
  }

  return { ...DEFAULT_SETTINGS, ...saved };
}

export async function saveSettings(settings) {
  await saveSetting(SETTINGS_KEY, settings);
}

export function validateSettings(settings) {
  const { ftp, maxHeartRate, restingHeartRate, units, mapApiKey } = settings;
  if (!Number.isInteger(ftp) || ftp < 50 || ftp > 1000) {
    return "FTP must be a whole number from 50 to 1000 watts.";
  }
  if (!Number.isInteger(maxHeartRate) || maxHeartRate < 80 || maxHeartRate > 240) {
    return "Maximum heart rate must be a whole number from 80 to 240 bpm.";
  }
  if (!Number.isInteger(restingHeartRate) || restingHeartRate < 30 || restingHeartRate > 120) {
    return "Resting heart rate must be a whole number from 30 to 120 bpm.";
  }
  if (restingHeartRate >= maxHeartRate) {
    return "Resting heart rate must be lower than maximum heart rate.";
  }
  if (units !== "km" && units !== "mi") {
    return "Choose kilometers or miles for distance units.";
  }
  if (typeof mapApiKey !== "string" || mapApiKey.length > 200) {
    return "The map API key must be 200 characters or fewer.";
  }
  return null;
}
