const DATABASE_NAME = "just_rower";
const DATABASE_VERSION = 1;
const SETTINGS_STORE = "settings";
const SETTINGS_KEY = "profile";

export const DEFAULT_SETTINGS = Object.freeze({
  ftp: 200,
  maxHeartRate: 190,
  restingHeartRate: 60,
  units: "km",
});

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.addEventListener("upgradeneeded", () => {
      request.result.createObjectStore(SETTINGS_STORE);
    });
    request.addEventListener("success", () => resolve(request.result), { once: true });
    request.addEventListener("error", () => reject(request.error), { once: true });
  });
}

async function useSettingsStore(mode, operation) {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(SETTINGS_STORE, mode);
    const request = operation(transaction.objectStore(SETTINGS_STORE));
    let result;
    request.addEventListener("success", () => {
      result = request.result;
    }, { once: true });
    request.addEventListener("error", () => reject(request.error), { once: true });
    transaction.addEventListener("complete", () => {
      database.close();
      resolve(result);
    }, { once: true });
    transaction.addEventListener("abort", () => {
      database.close();
      reject(transaction.error ?? new Error("Settings storage transaction was aborted."));
    }, { once: true });
  });
}

export async function loadSettings() {
  const saved = await useSettingsStore("readonly", (store) => store.get(SETTINGS_KEY));
  if (!saved) {
    return { ...DEFAULT_SETTINGS };
  }

  return { ...DEFAULT_SETTINGS, ...saved };
}

export async function saveSettings(settings) {
  await useSettingsStore("readwrite", (store) => store.put(settings, SETTINGS_KEY));
}

export function validateSettings(settings) {
  const { ftp, maxHeartRate, restingHeartRate, units } = settings;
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
  return null;
}
