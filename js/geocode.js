// Address search through OpenStreetMap's Nominatim. Its usage policy allows
// searches the user asks for (no autocomplete), at most one request per second,
// and expects repeated queries to be cached.
const SEARCH_URL = "https://nominatim.openstreetmap.org/search";
const MIN_REQUEST_INTERVAL_MS = 1000;

const cache = new Map();
let queue = Promise.resolve();
let lastRequestAt = -Infinity;

async function requestAddress(query) {
  if (cache.has(query)) {
    return cache.get(query);
  }

  const delay = lastRequestAt + MIN_REQUEST_INTERVAL_MS - performance.now();
  if (delay > 0) {
    await new Promise((resolve) => window.setTimeout(resolve, delay));
  }
  lastRequestAt = performance.now();

  const response = await fetch(`${SEARCH_URL}?format=jsonv2&limit=5&q=${encodeURIComponent(query)}`);
  if (!response.ok) {
    throw new Error(`The address search failed (HTTP ${response.status}).`);
  }
  const results = (await response.json())
    .map((result) => ({ label: result.display_name, lat: Number(result.lat), lng: Number(result.lon) }))
    .filter((result) => Number.isFinite(result.lat) && Number.isFinite(result.lng));
  cache.set(query, results);
  return results;
}

export function searchAddress(query) {
  const search = queue.then(() => requestAddress(query.trim()));
  queue = search.then(() => undefined, () => undefined);
  return search;
}
