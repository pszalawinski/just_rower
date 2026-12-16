export function parseGpx(text) {
  const document = new DOMParser().parseFromString(text, "application/xml");
  if (document.getElementsByTagName("parsererror").length > 0) {
    throw new Error("This file is not valid GPX XML.");
  }

  const trackPoints = Array.from(document.getElementsByTagNameNS("*", "trkpt"));
  if (trackPoints.length < 2) {
    throw new Error("No track points were found in this GPX file.");
  }

  const points = trackPoints.map((node) => {
    const lat = Number(node.getAttribute("lat"));
    const lng = Number(node.getAttribute("lon"));
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      throw new Error("The GPX file contains a track point with invalid coordinates.");
    }

    const elevationNode = node.getElementsByTagNameNS("*", "ele")[0];
    const elevation = elevationNode ? Number(elevationNode.textContent) : 0;
    return {
      lat,
      lng,
      elevationMeters: Number.isFinite(elevation) ? elevation : 0,
    };
  });

  const nameNode = document.getElementsByTagNameNS("*", "name")[0];
  const name = nameNode ? nameNode.textContent.trim() : "";

  return { name, points };
}
