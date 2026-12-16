const DATABASE_NAME = "just_rower";
const DATABASE_VERSION = 4;
const SETTINGS_STORE = "settings";
const RIDES_STORE = "rides";
const ROUTES_STORE = "routes";

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.addEventListener("upgradeneeded", () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(SETTINGS_STORE)) {
        database.createObjectStore(SETTINGS_STORE);
      }
      if (!database.objectStoreNames.contains(RIDES_STORE)) {
        database.createObjectStore(RIDES_STORE, { keyPath: "id" });
      }
      if (!database.objectStoreNames.contains(ROUTES_STORE)) {
        database.createObjectStore(ROUTES_STORE, { keyPath: "id" });
      }
    });
    request.addEventListener("success", () => resolve(request.result), { once: true });
    request.addEventListener("error", () => reject(request.error), { once: true });
  });
}

export async function withStore(storeName, mode, operation) {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    let transaction;
    try {
      transaction = database.transaction(storeName, mode);
      const request = operation(transaction.objectStore(storeName));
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
        reject(transaction.error ?? new Error("Local storage transaction was aborted."));
      }, { once: true });
    } catch (error) {
      database.close();
      reject(error);
    }
  });
}

export async function loadRides() {
  const rides = await withStore(RIDES_STORE, "readonly", (store) => store.getAll());
  return rides.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

export async function saveRide(ride) {
  await withStore(RIDES_STORE, "readwrite", (store) => store.put(ride));
}

export async function deleteRide(rideId) {
  await withStore(RIDES_STORE, "readwrite", (store) => store.delete(rideId));
}

export async function loadRoutes() {
  const routes = await withStore(ROUTES_STORE, "readonly", (store) => store.getAll());
  return routes.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function saveRoute(route) {
  await withStore(ROUTES_STORE, "readwrite", (store) => store.put(route));
}

export async function deleteRoute(routeId) {
  await withStore(ROUTES_STORE, "readwrite", (store) => store.delete(routeId));
}

export async function getSetting(key) {
  return withStore(SETTINGS_STORE, "readonly", (store) => store.get(key));
}

export async function saveSetting(key, value) {
  await withStore(SETTINGS_STORE, "readwrite", (store) => store.put(value, key));
}
