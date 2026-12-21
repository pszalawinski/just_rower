// Road routing with elevation from the public BRouter server. It is free and
// needs no key, but has no uptime promise and fails now and then, so retry.
import { distanceBetweenPoints } from "./grade.js?v=15";

const ROUTER_URL = "https://brouter.de/brouter";
const PROFILE = "fastbike";
const ATTEMPTS = 3;
const TIMEOUT_MS = 20000;
const RETRY_DELAY_MS = 1000;
const SMOOTHING_WINDOW_METERS = 50;

// Raw elevation is stepped, which would make trainer resistance jitter.
export function smoothElevation(points, windowMeters = SMOOTHING_WINDOW_METERS) {
  const distances = [0];
  for (let index = 1; index < points.length; index += 1) {
    distances.push(distances[index - 1] + distanceBetweenPoints(points[index - 1], points[index]));
  }

  const half = windowMeters / 2;
  return points.map((point, index) => {
    // The ends stay exact so that joined segments meet at the same height.
    if (index === 0 || index === points.length - 1) {
      return point;
    }
    let first = index;
    let last = index;
    while (first > 0 && distances[index] - distances[first - 1] <= half) first -= 1;
    while (last < points.length - 1 && distances[last + 1] - distances[index] <= half) last += 1;
    let total = 0;
    for (let other = first; other <= last; other += 1) {
      total += points[other].elevationMeters;
    }
    return { ...point, elevationMeters: total / (last - first + 1) };
  });
}

async function requestRoute(from, to) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const lonlats = `${from.lng},${from.lat}|${to.lng},${to.lat}`;
    const response = await fetch(
      `${ROUTER_URL}?lonlats=${lonlats}&profile=${PROFILE}&alternativeidx=0&format=geojson`,
      { signal: controller.signal },
    );
    if (!response.ok) {
      throw new Error((await response.text()).trim() || `HTTP ${response.status}`);
    }
    const data = await response.json();
    const coordinates = data.features?.[0]?.geometry?.coordinates;
    if (!Array.isArray(coordinates) || coordinates.length < 2) {
      throw new Error("No road route was found.");
    }
    let elevationMeters = coordinates.find((entry) => Number.isFinite(entry[2]))?.[2] ?? 0;
    return coordinates.map(([lng, lat, elevation]) => {
      if (Number.isFinite(elevation)) {
        elevationMeters = elevation;
      }
      return { lat, lng, elevationMeters };
    });
  } finally {
    window.clearTimeout(timer);
  }
}

export async function routeBetween(from, to) {
  let lastError;
  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    if (attempt > 0) {
      await new Promise((resolve) => window.setTimeout(resolve, RETRY_DELAY_MS * attempt));
    }
    try {
      return smoothElevation(await requestRoute(from, to));
    } catch (error) {
      lastError = error.name === "AbortError" ? new Error("The routing service did not answer.") : error;
    }
  }
  throw lastError;
}
