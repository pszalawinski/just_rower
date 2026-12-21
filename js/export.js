import { routeStateAtDistance } from "./grade.js?v=16";
import { estimateCalories } from "./ride.js?v=16";

function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function formatNumber(value) {
  return Number.isFinite(value) ? value.toFixed(2) : "0";
}

// Rides recorded before positions were stored have no lat at all, so take them
// from the route. A null lat means the ride was off any route at that moment.
function positionXml(sample, route) {
  const { lat, lng } = sample.lat === undefined && route
    ? routeStateAtDistance(route, sample.distanceMeters)
    : sample;
  return Number.isFinite(lat) && Number.isFinite(lng)
    ? `<Position><LatitudeDegrees>${lat.toFixed(7)}</LatitudeDegrees><LongitudeDegrees>${lng.toFixed(7)}</LongitudeDegrees></Position>`
    : "";
}

export function createTcx(ride, route = null) {
  const summaryPower = ride.samples.map((sample) => sample.powerW).filter(Number.isFinite);
  const averagePower = summaryPower.length
    ? summaryPower.reduce((total, power) => total + power, 0) / summaryPower.length
    : null;
  const averageHeartRateSamples = ride.samples
    .map((sample) => sample.heartRateBpm)
    .filter((value) => Number.isFinite(value) && value >= 0 && value <= 255);
  const averageHeartRate = averageHeartRateSamples.length
    ? averageHeartRateSamples.reduce((total, value) => total + value, 0) / averageHeartRateSamples.length
    : null;
  const averageCadenceSamples = ride.samples
    .map((sample) => sample.cadenceRpm)
    .filter((value) => Number.isFinite(value) && value >= 0 && value <= 254);
  const averageCadence = averageCadenceSamples.length
    ? averageCadenceSamples.reduce((total, value) => total + value, 0) / averageCadenceSamples.length
    : null;
  const maximumHeartRate = averageHeartRateSamples.length ? Math.max(...averageHeartRateSamples) : null;
  const maximumSpeed = ride.samples.reduce((maximum, sample) => (
    Number.isFinite(sample.speedKph) ? Math.max(maximum, sample.speedKph / 3.6) : maximum
  ), 0);
  const maximumPower = summaryPower.reduce((maximum, value) => Math.max(maximum, value), 0);
  const averagePowerExtension = averagePower !== null && averagePower >= 0
    ? `<ns3:AvgWatts>${Math.round(averagePower)}</ns3:AvgWatts>`
    : "";
  const maximumPowerExtension = maximumPower > 0 ? `<ns3:MaxWatts>${maximumPower}</ns3:MaxWatts>` : "";
  const lapPowerExtensions = averagePowerExtension || maximumPowerExtension
    ? `<Extensions><ns3:LX>${averagePowerExtension}${maximumPowerExtension}</ns3:LX></Extensions>`
    : "";
  const title = ride.title.trim();
  const notes = [title, ride.notes.trim()].filter(Boolean).join("\n");
  const trackpoints = ride.samples.map((sample) => {
    const heartRate = Number.isFinite(sample.heartRateBpm) && sample.heartRateBpm >= 0 && sample.heartRateBpm <= 255
      ? `<HeartRateBpm><Value>${Math.round(sample.heartRateBpm)}</Value></HeartRateBpm>`
      : "";
    const cadence = Number.isFinite(sample.cadenceRpm) && sample.cadenceRpm >= 0 && sample.cadenceRpm <= 254
      ? `<Cadence>${Math.round(sample.cadenceRpm)}</Cadence>`
      : "";
    const power = Number.isFinite(sample.powerW) && sample.powerW >= 0
      ? `<ns3:Watts>${Math.round(sample.powerW)}</ns3:Watts>`
      : "";
    const speed = Number.isFinite(sample.speedKph) ? `<ns3:Speed>${formatNumber(sample.speedKph / 3.6)}</ns3:Speed>` : "";
    const altitude = Number.isFinite(sample.elevationMeters)
      ? `<AltitudeMeters>${formatNumber(sample.elevationMeters)}</AltitudeMeters>`
      : "";
    const extensions = power || speed ? `<Extensions><ns3:TPX>${speed}${power}</ns3:TPX></Extensions>` : "";

    return `<Trackpoint><Time>${escapeXml(sample.timestamp)}</Time>${positionXml(sample, route)}${altitude}<DistanceMeters>${formatNumber(sample.distanceMeters)}</DistanceMeters>${heartRate}${cadence}${extensions}</Trackpoint>`;
  }).join("");

  return `<?xml version="1.0" encoding="UTF-8"?>
<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:ns3="http://www.garmin.com/xmlschemas/ActivityExtension/v2" xsi:schemaLocation="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2 http://www.garmin.com/xmlschemas/TrainingCenterDatabasev2.xsd http://www.garmin.com/xmlschemas/ActivityExtension/v2 http://www.garmin.com/xmlschemas/ActivityExtensionv2.xsd">
  <Activities>
    <Activity Sport="Biking">
      <Id>${escapeXml(ride.startedAt)}</Id>
      <Lap StartTime="${escapeXml(ride.startedAt)}">
        <TotalTimeSeconds>${formatNumber(ride.durationSeconds)}</TotalTimeSeconds>
        <DistanceMeters>${formatNumber(ride.distanceMeters)}</DistanceMeters>
        ${maximumSpeed === 0 ? "" : `<MaximumSpeed>${formatNumber(maximumSpeed)}</MaximumSpeed>`}
        <Calories>${estimateCalories(ride.samples) ?? 0}</Calories>
        ${averageHeartRate === null ? "" : `<AverageHeartRateBpm><Value>${Math.round(averageHeartRate)}</Value></AverageHeartRateBpm>`}
        ${maximumHeartRate === null ? "" : `<MaximumHeartRateBpm><Value>${Math.round(maximumHeartRate)}</Value></MaximumHeartRateBpm>`}
        <Intensity>Active</Intensity>
        ${averageCadence === null ? "" : `<Cadence>${Math.min(254, Math.round(averageCadence))}</Cadence>`}
        <TriggerMethod>Manual</TriggerMethod>
        <Track>${trackpoints}</Track>
        ${lapPowerExtensions}
      </Lap>
      ${notes ? `<Notes>${escapeXml(notes)}</Notes>` : ""}
    </Activity>
  </Activities>
</TrainingCenterDatabase>`;
}

export function downloadTcx(ride, route) {
  const blob = new Blob([createTcx(ride, route)], { type: "application/vnd.garmin.tcx+xml" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  const safeTitle = ride.title.trim().replace(/[<>:"/\\|?*\x00-\x1F]/g, "-").slice(0, 80);
  anchor.href = url;
  anchor.download = `${safeTitle || "indoor-ride"}.tcx`;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
