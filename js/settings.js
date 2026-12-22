import { getSetting, saveSetting } from "./storage.js?v=22";

const SETTINGS_KEY = "profile";

export const DEFAULT_SETTINGS = Object.freeze({
  ftp: 200,
  maxHeartRate: 190,
  restingHeartRate: 60,
  units: "km",
  autoPause: true,
  gradeStrength: 100,
  gearStep: 0.5,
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
  const { ftp, maxHeartRate, restingHeartRate, units, autoPause, gradeStrength, gearStep } = settings;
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
  if (typeof autoPause !== "boolean") {
    return "Auto-pause must be on or off.";
  }
  if (!Number.isInteger(gradeStrength) || gradeStrength < 50 || gradeStrength > 300) {
    return "Grade strength must be a whole number from 50 to 300 percent.";
  }
  if (!Number.isFinite(gearStep) || gearStep < 0.1 || gearStep > 2) {
    return "Gear step must be from 0.1 to 2 percent of grade per gear.";
  }
  return null;
}
