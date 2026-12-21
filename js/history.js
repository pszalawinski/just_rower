// The list of finished rides and the small route drawings used in lists.
import { summarizeRide } from "./ride.js?v=18";

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
const THUMB_SIZE = 44;
const THUMB_PADDING = 8;

export function routeThumbnail(route) {
  const svg = document.createElementNS(SVG_NAMESPACE, "svg");
  svg.setAttribute("class", "thumb");
  svg.setAttribute("viewBox", `0 0 ${THUMB_SIZE} ${THUMB_SIZE}`);
  svg.setAttribute("aria-hidden", "true");

  // A degree of longitude is shorter than one of latitude away from the equator.
  const squeeze = Math.cos((route.points[0].lat * Math.PI) / 180);
  const xs = route.points.map((point) => point.lng * squeeze);
  const ys = route.points.map((point) => -point.lat);
  const minX = xs.reduce((a, b) => Math.min(a, b));
  const minY = ys.reduce((a, b) => Math.min(a, b));
  const width = xs.reduce((a, b) => Math.max(a, b)) - minX;
  const height = ys.reduce((a, b) => Math.max(a, b)) - minY;
  const scale = (THUMB_SIZE - 2 * THUMB_PADDING) / (Math.max(width, height) || 1);
  const points = xs.map((x, index) => {
    const left = (THUMB_SIZE - width * scale) / 2 + (x - minX) * scale;
    const top = (THUMB_SIZE - height * scale) / 2 + (ys[index] - minY) * scale;
    return `${left.toFixed(1)},${top.toFixed(1)}`;
  });

  const line = document.createElementNS(SVG_NAMESPACE, "polyline");
  line.setAttribute("points", points.join(" "));
  svg.append(line);
  return svg;
}

function textElement(tag, text, className = "") {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

// rides must be sorted newest first, as loadRides returns them.
export function renderHistoryList(container, rides, { routes, formatDuration, formatDistance, onOpen }) {
  container.textContent = "";
  if (rides.length === 0) {
    container.append(textElement("p", "Finished rides appear here.", "card empty-row"));
    return;
  }

  let month = null;
  let list = null;
  for (const ride of rides) {
    const start = new Date(ride.startedAt);
    const rideMonth = start.toLocaleDateString(undefined, { month: "long", year: "numeric" });
    if (rideMonth !== month) {
      month = rideMonth;
      list = textElement("ul", "", "card list");
      container.append(textElement("h2", month, "group-title"), list);
    }

    const summary = summarizeRide(ride);
    const meta = [
      start.toLocaleDateString(undefined, { day: "numeric", month: "short" }),
      formatDuration(summary.durationSeconds),
      formatDistance(summary.distanceMeters),
    ];
    if (summary.averagePowerW !== null) {
      meta.push(`${Math.round(summary.averagePowerW)} W`);
    }

    const info = textElement("span", "", "history-info");
    info.append(textElement("strong", ride.title || "Indoor ride"), textElement("small", meta.join(" · ")));

    const button = textElement("button", "", "history-row");
    button.type = "button";
    const route = routes.find((candidate) => candidate.id === ride.routeId);
    if (route) {
      button.append(routeThumbnail(route));
    }
    button.append(info);
    button.addEventListener("click", () => onOpen(ride));

    const item = document.createElement("li");
    item.append(button);
    list.append(item);
  }
}
