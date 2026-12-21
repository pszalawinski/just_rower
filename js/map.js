// OSM's tile policy: keep the attribution visible and never prefetch tiles.
const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const TILE_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const LEAFLET_TIMEOUT_MS = 10000;
const LEAFLET_SOURCES = [
  { js: "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js", css: "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css" },
  { js: "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js", css: "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" },
  { js: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js", css: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css" },
];

export function showMapUnavailable(container) {
  container.classList.add("route-map-unavailable");
  container.textContent = "The map could not load. Your connection or a content blocker may be blocking the map library; reload the page to retry. Routes still work: import a GPX or pick a saved route.";
}

function loadLeafletFrom({ js, css }) {
  return new Promise((resolve) => {
    if (!document.querySelector(`link[href="${css}"]`)) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = css;
      document.head.append(link);
    }

    const script = document.createElement("script");
    const timer = window.setTimeout(() => resolve(false), LEAFLET_TIMEOUT_MS);
    script.addEventListener("load", () => {
      window.clearTimeout(timer);
      resolve(typeof L !== "undefined");
    });
    script.addEventListener("error", () => {
      window.clearTimeout(timer);
      resolve(false);
    });
    script.src = js;
    document.head.append(script);
  });
}

export async function loadLeaflet() {
  if (typeof L !== "undefined") {
    return true;
  }
  if (!loadLeaflet.pending) {
    loadLeaflet.pending = (async () => {
      for (const source of LEAFLET_SOURCES) {
        const loaded = await loadLeafletFrom(source);
        if (loaded) {
          return true;
        }
      }
      return false;
    })().then((loaded) => {
      loadLeaflet.pending = null;
      return loaded;
    });
  }
  return loadLeaflet.pending;
}

const START_ZOOM = 14;
const START_STYLE = { color: "#ffffff", weight: 3, radius: 7, fillColor: "#101412", fillOpacity: 1 };
const FOLLOW_ZOOM = 16;
const ROUTE_LINE_STYLE = { color: "#3b5bdb", weight: 4, opacity: 0.45 };
const RIDDEN_LINE_STYLE = { color: "#e8590c", weight: 6, opacity: 0.95 };
const DRAWN_LINE_STYLE = { color: "#7048e8", weight: 4, opacity: 0.85 };
const DRAWN_POINT_STYLE = { color: "#7048e8", radius: 5, weight: 2, fillOpacity: 0.9 };
// A loop is already closed when its ends are within this distance.
const LOOP_CLOSED_METERS = 20;

export function createRouteMap(container, {
  onDrawnPointsChange = () => {},
  onDrawError = () => {},
  routeSegment,
  preview = false,
} = {}) {
  if (typeof L === "undefined") {
    showMapUnavailable(container);
    return null;
  }

  const map = preview
    ? L.map(container, {
      zoomControl: false,
      dragging: false,
      touchZoom: false,
      doubleClickZoom: false,
      scrollWheelZoom: false,
      boxZoom: false,
      keyboard: false,
    }).setView([30, 5], 2)
    : L.map(container).setView([30, 5], 2);
  container.classList.remove("route-map-unavailable");
  window.requestAnimationFrame(() => map.invalidateSize());
  L.tileLayer(TILE_URL, { attribution: TILE_ATTRIBUTION, maxZoom: 19 }).addTo(map);

  let routeLayer = null;
  let shownRouteId = null;
  let progressLine = null;
  let progressMarker = null;
  let drawing = false;
  // Drawing keeps one road segment per tap. origin is only set when drawing
  // starts from a tapped point because there is no start point.
  let segments = [];
  let waypoints = [];
  let origin = null;
  let pending = 0;
  let generation = 0;
  let requests = Promise.resolve();
  let drawnLayer = null;
  let startPoint = null;
  let startMarker = null;

  function centerOnStart() {
    if (startPoint) {
      map.setView([startPoint.lat, startPoint.lng], START_ZOOM, { animate: false });
    }
  }

  function setStart(point, { recenter = false } = {}) {
    startPoint = point;
    if (startMarker) {
      map.removeLayer(startMarker);
      startMarker = null;
    }
    if (!point) {
      return;
    }
    startMarker = L.circleMarker([point.lat, point.lng], START_STYLE).addTo(map);
    if (recenter || !routeLayer) {
      centerOnStart();
    }
  }

  function drawnPoints() {
    // Neighbouring segments share their joining point.
    return segments.flatMap((segment, index) => (index === 0 ? segment : segment.slice(1)));
  }

  function refreshDrawnLayer() {
    if (drawnLayer) {
      map.removeLayer(drawnLayer);
      drawnLayer = null;
    }
    const markers = origin ? [origin, ...waypoints] : waypoints;
    if (markers.length > 0) {
      drawnLayer = L.layerGroup(
        markers.map((point) => L.circleMarker([point.lat, point.lng], DRAWN_POINT_STYLE)),
      );
      if (segments.length > 0) {
        drawnLayer.addLayer(L.polyline(drawnPoints().map((point) => [point.lat, point.lng]), DRAWN_LINE_STYLE));
      }
      drawnLayer.addTo(map);
    }
    onDrawnPointsChange();
  }

  function addPoint(point) {
    const requestedIn = generation;
    pending += 1;
    onDrawnPointsChange();
    requests = requests.then(async () => {
      // Undo or Clear since the tap makes this request stale.
      if (requestedIn !== generation) {
        return;
      }
      const previous = segments.at(-1)?.at(-1) ?? origin ?? startPoint;
      try {
        if (!previous) {
          origin = point;
          return;
        }
        const segment = await routeSegment(previous, point);
        if (requestedIn === generation) {
          segments.push(segment);
          waypoints.push(point);
        }
      } catch (error) {
        if (requestedIn === generation) {
          onDrawError(error.message);
        }
      } finally {
        if (requestedIn === generation) {
          pending -= 1;
          refreshDrawnLayer();
        }
      }
    });
  }

  function cancelPending() {
    generation += 1;
    pending = 0;
    // Do not make later taps wait for a discarded reply.
    requests = Promise.resolve();
  }

  map.on("click", (event) => {
    if (!drawing || preview) {
      return;
    }
    addPoint({ lat: event.latlng.lat, lng: event.latlng.lng });
  });

  // Follow the rider on the preview map; otherwise show the route or start.
  function frame() {
    if (preview && progressMarker) {
      map.setView(progressMarker.getLatLng(), FOLLOW_ZOOM, { animate: false });
    } else if (routeLayer) {
      map.fitBounds(routeLayer.getBounds(), { padding: [24, 24] });
    } else {
      centerOnStart();
    }
  }

  function clearProgress() {
    progressLine?.remove();
    progressMarker?.remove();
    progressLine = null;
    progressMarker = null;
  }

  function displayRoute(route) {
    // Showing the same route again keeps what has been ridden.
    if (route && route.id === shownRouteId) {
      map.invalidateSize();
      frame();
      return;
    }
    clearProgress();
    routeLayer?.remove();
    routeLayer = null;
    shownRouteId = route?.id ?? null;
    map.invalidateSize();
    if (route) {
      routeLayer = L.featureGroup([
        L.polyline(route.points.map((point) => [point.lat, point.lng]), ROUTE_LINE_STYLE),
      ]).addTo(map);
    }
    frame();
  }

  const PROGRESS_ICON = L.divIcon({ className: "progress-dot", iconSize: [18, 18], iconAnchor: [9, 9] });

  function setProgress(route, distanceMeters) {
    if (!route || !Number.isFinite(distanceMeters) || distanceMeters < 0) {
      if (progressMarker) {
        clearProgress();
        frame();
      }
      return;
    }
    const { index, ratio } = findRoutePosition(route, Math.min(route.distanceMeters, distanceMeters));
    const from = route.points[index];
    const to = route.points[index + 1];
    const position = [from.lat + (to.lat - from.lat) * ratio, from.lng + (to.lng - from.lng) * ratio];
    const ridden = [...route.points.slice(0, index + 1).map((point) => [point.lat, point.lng]), position];
    if (progressMarker) {
      progressLine.setLatLngs(ridden);
      progressMarker.setLatLng(position);
    } else {
      progressLine = L.polyline(ridden, RIDDEN_LINE_STYLE).addTo(map);
      progressMarker = L.marker(position, { icon: PROGRESS_ICON, keyboard: false }).addTo(map);
    }
    if (preview) {
      frame();
    }
  }

  function findRoutePosition(route, distanceMeters) {
    const cumulative = route.cumulativeMeters;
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

  return {
    displayRoute,
    setProgress,
    setStart,
    beginDraw() {
      drawing = true;
      container.style.cursor = "crosshair";
    },
    endDraw() {
      drawing = false;
      container.style.cursor = "";
    },
    isDrawing() {
      return drawing;
    },
    removeLastDrawnPoint() {
      if (pending > 0) {
        cancelPending();
      } else if (segments.length > 0) {
        segments.pop();
        waypoints.pop();
      } else {
        origin = null;
      }
      refreshDrawnLayer();
    },
    closeLoop() {
      if (segments.length > 0 && pending === 0) {
        const [first] = segments[0];
        addPoint({ lat: first.lat, lng: first.lng });
      }
    },
    clearDrawn() {
      cancelPending();
      segments = [];
      waypoints = [];
      origin = null;
      refreshDrawnLayer();
    },
    getDrawnPoints: drawnPoints,
    getDrawState() {
      const points = drawnPoints();
      return {
        busy: pending > 0,
        hasOrigin: Boolean(origin),
        segments: segments.length,
        canCloseLoop: points.length > 1 && map.distance(points[0], points.at(-1)) > LOOP_CLOSED_METERS,
      };
    },
    refresh() {
      window.setTimeout(() => {
        map.invalidateSize();
        // A map updated while hidden was framed with no size.
        if (preview) {
          frame();
        }
      }, 0);
    },
  };
}
