const EARTH_RADIUS_METERS = 6371008.8;
const GRADE_LOOKAHEAD_METERS = 30;
const MAX_GRADE_PERCENT = 40;

function toRadians(degrees) {
  return (degrees * Math.PI) / 180;
}

export function distanceBetweenPoints(a, b) {
  const latDelta = toRadians(b.lat - a.lat);
  const lngDelta = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);
  const haversine = Math.sin(latDelta / 2) ** 2
    + Math.cos(lat1) * Math.cos(lat2) * Math.sin(lngDelta / 2) ** 2;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.sqrt(haversine));
}

export function buildRoute({ name, points }) {
  if (!Array.isArray(points) || points.length < 2) {
    throw new Error("A route needs at least two points.");
  }

  const cumulativeMeters = [0];
  const ascentMeters = [0];
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const current = points[index];
    const elevationDelta = current.elevationMeters - previous.elevationMeters;
    cumulativeMeters.push(cumulativeMeters[index - 1] + distanceBetweenPoints(previous, current));
    ascentMeters.push(ascentMeters[index - 1] + Math.max(0, elevationDelta));
  }

  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
    name,
    points,
    cumulativeMeters,
    ascentMeters,
    distanceMeters: cumulativeMeters[points.length - 1],
    elevationGainMeters: ascentMeters[points.length - 1],
    createdAt: new Date().toISOString(),
  };
}

function interpolateAt(route, distanceMeters) {
  const cumulative = route.cumulativeMeters;
  if (distanceMeters <= 0) {
    return { index: 0, ratio: 0 };
  }
  if (distanceMeters >= route.distanceMeters) {
    return { index: cumulative.length - 2, ratio: 1 };
  }

  let low = 0;
  let high = cumulative.length - 1;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (cumulative[middle] <= distanceMeters) {
      low = middle;
    } else {
      high = middle;
    }
  }

  const segmentLength = cumulative[high] - cumulative[low];
  const ratio = segmentLength > 0 ? (distanceMeters - cumulative[low]) / segmentLength : 0;
  return { index: low, ratio };
}

function valueAlongRoute(route, values, distanceMeters) {
  const { index, ratio } = interpolateAt(route, distanceMeters);
  return values[index] + (values[index + 1] - values[index]) * ratio;
}

function elevationAt(route, distanceMeters) {
  const { index, ratio } = interpolateAt(route, distanceMeters);
  const from = route.points[index].elevationMeters;
  const to = route.points[index + 1].elevationMeters;
  return from + (to - from) * ratio;
}

export function routeStateAtDistance(route, distanceMeters) {
  const clamped = Math.max(0, Math.min(route.distanceMeters, distanceMeters));
  const elevationMeters = elevationAt(route, clamped);
  const ascentMeters = valueAlongRoute(route, route.ascentMeters, clamped);

  const lookahead = Math.min(GRADE_LOOKAHEAD_METERS, route.distanceMeters - clamped);
  let gradePercent = 0;
  if (lookahead > 0.5) {
    gradePercent = ((elevationAt(route, clamped + lookahead) - elevationMeters) / lookahead) * 100;
  }
  gradePercent = Math.max(-MAX_GRADE_PERCENT, Math.min(MAX_GRADE_PERCENT, gradePercent));

  return {
    elevationMeters,
    ascentMeters,
    gradePercent,
    remainingMeters: route.distanceMeters - clamped,
  };
}
