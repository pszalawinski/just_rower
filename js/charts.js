const SVG_NS = "http://www.w3.org/2000/svg";

function createSvgElement(name, attributes = {}) {
  const element = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attributes)) {
    element.setAttribute(key, value);
  }
  return element;
}

function drawChart(svg, samples, key, label, unit, color) {
  const width = 560;
  const height = 180;
  const left = 44;
  const right = 12;
  const top = 18;
  const bottom = 28;
  const values = samples.map((sample) => sample[key]);
  const finiteValues = values.filter(Number.isFinite);
  const maximum = finiteValues.reduce((value, candidate) => Math.max(value, candidate), 1);
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  svg.replaceChildren();
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", `${label} over ride time`);

  for (let grid = 0; grid <= 2; grid += 1) {
    const y = top + (plotHeight * grid) / 2;
    svg.append(createSvgElement("line", {
      x1: left,
      y1: y,
      x2: width - right,
      y2: y,
      class: "chart-gridline",
    }));
    const value = Math.round(maximum * (1 - grid / 2));
    const axisLabel = createSvgElement("text", { x: left - 8, y: y + 4, "text-anchor": "end", class: "chart-axis-label" });
    axisLabel.textContent = String(value);
    svg.append(axisLabel);
  }

  const points = values.map((value, index) => {
    if (!Number.isFinite(value)) {
      return null;
    }
    const x = left + (values.length < 2 ? plotWidth : (plotWidth * index) / (values.length - 1));
    const y = top + plotHeight * (1 - value / maximum);
    return `${x},${y}`;
  }).filter(Boolean);

  if (points.length > 0) {
    svg.append(createSvgElement("polyline", {
      points: points.join(" "),
      class: "chart-line",
      stroke: color,
    }));
  }

  const title = createSvgElement("text", { x: left, y: 12, class: "chart-title" });
  title.textContent = `${label} (${unit})`;
  svg.append(title);
}

export function renderRideCharts(ride, powerSvg, heartRateSvg) {
  drawChart(powerSvg, ride.samples, "powerW", "Power", "W", "#c5f36b");
  drawChart(heartRateSvg, ride.samples, "heartRateBpm", "Heart rate", "bpm", "#ff8e88");
}
