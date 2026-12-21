import { summarizeRide } from "./ride.js?v=21";

const SVG_NS = "http://www.w3.org/2000/svg";
const HEIGHT = 140;
const CARD_PADDING = 10;
const MARGIN = { left: 40, right: 10, top: 8, bottom: 22 };
// Sampling that stops for longer than this leaves a gap in the line.
const MAX_GAP_SECONDS = 5;
const PIXELS_PER_POINT = 2;
const TIME_STEPS = [10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600];
const MAX_TIME_LABELS = 5;
const KM_PER_MILE = 1.609344;

// fromZero: whether the y-axis starts at zero or is fitted to the data.
function metricsFor(units) {
  const miles = units === "mi";
  return [
    { key: "powerW", name: "Power", unit: "W", color: "#c5f36b", fromZero: true, average: "averagePowerW" },
    { key: "heartRateBpm", name: "Heart rate", unit: "bpm", color: "#ff8e88", minSpan: 20, average: "averageHeartRateBpm" },
    { key: "cadenceRpm", name: "Cadence", unit: "rpm", color: "#7cb7ff", fromZero: true, average: "averageCadenceRpm" },
    { key: "speedKph", name: "Speed", unit: miles ? "mph" : "km/h", color: "#f1c879", fromZero: true, decimals: 1, scale: miles ? 1 / KM_PER_MILE : 1 },
    { key: "elevationMeters", name: "Elevation", unit: "m", color: "#b9a7ff", minSpan: 20 },
  ];
}

export function formatClock(totalSeconds) {
  const seconds = Math.round(totalSeconds);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = String(seconds % 60).padStart(2, "0");
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, "0")}:${rest}` : `${minutes}:${rest}`;
}

function svgElement(name, attributes = {}, text = null) {
  const element = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attributes)) {
    element.setAttribute(key, value);
  }
  if (text !== null) {
    element.textContent = text;
  }
  return element;
}

function htmlElement(name, className) {
  const element = document.createElement(name);
  element.className = className;
  return element;
}

// Unbroken runs of values, averaged into buckets when there are more samples
// than the chart can show.
function toSegments(samples, metric, bucketSeconds) {
  const runs = [];
  let run = null;
  let previousTime = null;
  for (const sample of samples) {
    const value = sample[metric.key];
    const time = sample.elapsedSeconds;
    if (!Number.isFinite(value) || (previousTime !== null && time - previousTime > MAX_GAP_SECONDS)) {
      run = null;
    }
    previousTime = time;
    if (!Number.isFinite(value)) {
      continue;
    }
    if (!run) {
      run = [];
      runs.push(run);
    }
    run.push({ time, value: value * (metric.scale ?? 1) });
  }

  return runs.map((points) => {
    const buckets = new Map();
    for (const point of points) {
      const index = Math.floor(point.time / bucketSeconds);
      const bucket = buckets.get(index) ?? { time: 0, value: 0, count: 0 };
      bucket.time += point.time;
      bucket.value += point.value;
      bucket.count += 1;
      buckets.set(index, bucket);
    }
    return [...buckets.values()].map(({ time, value, count }) => ({ time: time / count, value: value / count }));
  });
}

function niceScale(minimum, maximum) {
  const rough = (maximum - minimum) / 3;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].find((factor) => factor * magnitude >= rough) * magnitude;
  const low = Math.floor(minimum / step) * step;
  const high = Math.ceil(maximum / step) * step;
  const ticks = [];
  for (let tick = low; tick <= high + step / 2; tick += step) {
    ticks.push(tick);
  }
  return { low, high, ticks };
}

function yScale(metric, values) {
  let minimum = values.reduce((low, value) => Math.min(low, value), Infinity);
  let maximum = values.reduce((high, value) => Math.max(high, value), -Infinity);
  if (metric.fromZero) {
    return niceScale(0, Math.max(1, maximum));
  }
  const span = Math.max(metric.minSpan, maximum - minimum);
  const middle = (minimum + maximum) / 2;
  minimum = middle - span / 2;
  maximum = middle + span / 2;
  return niceScale(minimum, maximum);
}

function drawChart(chart, state) {
  const { svg, metric, segments } = chart;
  const { width, duration } = state;
  const plotWidth = width - MARGIN.left - MARGIN.right;
  const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const scale = yScale(metric, segments.flat().map((point) => point.value));
  const x = (time) => MARGIN.left + (plotWidth * time) / duration;
  const y = (value) => MARGIN.top + plotHeight * (1 - (value - scale.low) / (scale.high - scale.low));

  svg.replaceChildren();
  svg.setAttribute("viewBox", `0 0 ${width} ${HEIGHT}`);
  svg.setAttribute("height", HEIGHT);
  svg.setAttribute("aria-label", `${metric.name} over ride time. Use arrow keys to read values.`);

  for (const tick of scale.ticks) {
    svg.append(
      svgElement("line", { x1: MARGIN.left, y1: y(tick), x2: width - MARGIN.right, y2: y(tick), class: "chart-gridline" }),
      svgElement("text", { x: MARGIN.left - 6, y: y(tick) + 4, "text-anchor": "end", class: "chart-axis-label" }, String(Math.round(tick * 10) / 10)),
    );
  }

  const step = TIME_STEPS.find((candidate) => duration / candidate <= MAX_TIME_LABELS)
    ?? Math.ceil(duration / MAX_TIME_LABELS / 3600) * 3600;
  for (let time = 0; time <= duration; time += step) {
    const position = x(time);
    const anchor = time === 0 ? "start" : position > width - 30 ? "end" : "middle";
    svg.append(svgElement("text", { x: position, y: HEIGHT - 6, "text-anchor": anchor, class: "chart-axis-label chart-time-label" }, formatClock(time)));
  }

  for (const points of segments) {
    if (points.length === 1) {
      svg.append(svgElement("circle", { cx: x(points[0].time), cy: y(points[0].value), r: 2, fill: metric.color }));
      continue;
    }
    svg.append(svgElement("polyline", {
      points: points.map((point) => `${x(point.time)},${y(point.value)}`).join(" "),
      class: "chart-line",
      stroke: metric.color,
    }));
  }

  chart.x = x;
  chart.y = y;
}

function format(metric, value) {
  return value.toFixed(metric.decimals ?? 0);
}

// Shows the selected moment on every chart.
function showSelection(state) {
  const { selected, charts, bucketSeconds } = state;
  state.time.textContent = selected === null ? "Touch a chart to read values." : `At ${formatClock(selected)}`;

  for (const chart of charts) {
    chart.svg.querySelectorAll(".chart-cursor").forEach((element) => element.remove());
    chart.value.textContent = "";
    if (selected === null) {
      continue;
    }
    let nearest = null;
    for (const point of chart.segments.flat()) {
      if (!nearest || Math.abs(point.time - selected) < Math.abs(nearest.time - selected)) {
        nearest = point;
      }
    }
    // Inside a gap there is no value to report.
    const found = nearest && Math.abs(nearest.time - selected) <= bucketSeconds;
    chart.value.textContent = found ? `${format(chart.metric, nearest.value)} ${chart.metric.unit}` : "--";
    const position = chart.x(selected);
    chart.svg.append(svgElement("line", { x1: position, y1: MARGIN.top, x2: position, y2: HEIGHT - MARGIN.bottom, class: "chart-cursor chart-crosshair" }));
    if (found) {
      chart.svg.append(svgElement("circle", { cx: chart.x(nearest.time), cy: chart.y(nearest.value), r: 4, fill: chart.metric.color, class: "chart-cursor chart-marker" }));
    }
  }
}

function select(state, seconds) {
  state.selected = seconds === null ? null : Math.round(Math.max(0, Math.min(state.duration, seconds)));
  showSelection(state);
}

// The elements are kept between redraws so that a finger already on a chart
// keeps working while the ride is still recording.
function createChart(state, metric) {
  const figure = htmlElement("figure", "ride-chart");
  figure.dataset.metric = metric.key;
  const caption = htmlElement("figcaption", "chart-header");
  const name = htmlElement("strong", "chart-name");
  const stats = htmlElement("span", "chart-stats");
  const value = htmlElement("span", "chart-value");
  value.setAttribute("aria-live", "polite");
  caption.append(name, stats, value);
  const svg = svgElement("svg", { role: "img", tabindex: "0" });
  figure.append(caption, svg);

  const selectAt = (event) => {
    const position = event.clientX - svg.getBoundingClientRect().left;
    const plotWidth = state.width - MARGIN.left - MARGIN.right;
    select(state, ((position - MARGIN.left) / plotWidth) * state.duration);
  };
  svg.addEventListener("pointerdown", selectAt);
  svg.addEventListener("pointermove", selectAt);
  svg.addEventListener("keydown", (event) => {
    const step = Math.max(1, Math.round(state.duration / 100));
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      select(state, (state.selected ?? 0) + (event.key === "ArrowRight" ? step : -step));
    } else if (event.key === "Escape") {
      select(state, null);
    }
  });

  return { figure, svg, name, stats, value };
}

export function renderRideCharts(ride, container, { units = "km" } = {}) {
  if (!container.chartState) {
    const time = htmlElement("p", "chart-time");
    container.chartState = { time, elements: new Map(), selected: null, rideId: null };
  }
  const state = container.chartState;
  if (state.rideId !== ride.id) {
    state.rideId = ride.id;
    state.selected = null;
  }

  // The drawing sits inside its card's padding (.ride-chart in style.css).
  state.width = Math.max(240, Math.round(container.clientWidth - 2 * CARD_PADDING) || 320);
  state.duration = Math.max(1, ride.samples.at(-1)?.elapsedSeconds ?? 0);
  state.bucketSeconds = Math.max(1, state.duration / ((state.width - MARGIN.left - MARGIN.right) / PIXELS_PER_POINT));

  const summary = summarizeRide(ride);
  state.charts = [];
  for (const metric of metricsFor(units)) {
    const raw = ride.samples.map((sample) => sample[metric.key]).filter(Number.isFinite)
      .map((value) => value * (metric.scale ?? 1));
    if (!state.elements.has(metric.key)) {
      state.elements.set(metric.key, createChart(state, metric));
    }
    const chart = state.elements.get(metric.key);
    chart.figure.hidden = raw.length === 0;
    if (raw.length === 0) {
      continue;
    }

    let average;
    if (metric.average) {
      average = summary[metric.average];
    } else if (metric.key === "speedKph") {
      average = summary.durationSeconds > 0
        ? (summary.distanceMeters / summary.durationSeconds) * 3.6 * metric.scale
        : 0;
    } else {
      average = raw.reduce((total, value) => total + value, 0) / raw.length;
    }
    const maximum = raw.reduce((high, value) => Math.max(high, value), -Infinity);

    chart.metric = metric;
    chart.segments = toSegments(ride.samples, metric, state.bucketSeconds);
    chart.name.textContent = `${metric.name} (${metric.unit})`;
    chart.stats.textContent = `avg ${format(metric, average)} · max ${format(metric, maximum)}`;
    state.charts.push(chart);
    drawChart(chart, state);
  }

  const figures = [...state.elements.values()].map((chart) => chart.figure);
  if (!state.time.isConnected) {
    container.append(state.time, ...figures);
  }
  state.time.hidden = state.charts.length === 0;
  showSelection(state);
}
