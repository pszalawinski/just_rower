import { connectNotifications } from "./connection.js";

const FTMS_SERVICE = "fitness_machine";
const INDOOR_BIKE_DATA = "indoor_bike_data";

function readUint8(view, offset) {
  if (offset >= view.byteLength) {
    throw new RangeError("Incomplete FTMS Indoor Bike Data packet.");
  }
  return view.getUint8(offset);
}

function readUint16(view, offset, signed) {
  if (offset + 2 > view.byteLength) {
    throw new RangeError("Incomplete FTMS Indoor Bike Data packet.");
  }
  return signed ? view.getInt16(offset, true) : view.getUint16(offset, true);
}

function readUint24(view, offset) {
  if (offset + 3 > view.byteLength) {
    throw new RangeError("Incomplete FTMS Indoor Bike Data packet.");
  }
  return view.getUint8(offset)
    | (view.getUint8(offset + 1) << 8)
    | (view.getUint8(offset + 2) << 16);
}

export function parseIndoorBikeData(view) {
  if (view.byteLength < 2) {
    throw new RangeError("FTMS Indoor Bike Data packet is too short.");
  }

  const flags = view.getUint16(0, true);
  let offset = 2;
  const metrics = {};

  if ((flags & 0x0001) === 0) {
    metrics.speedKph = readUint16(view, offset) / 100;
    offset += 2;
  }
  if (flags & 0x0002) offset += 2;
  if (flags & 0x0004) {
    metrics.cadenceRpm = readUint16(view, offset) / 2;
    offset += 2;
  }
  if (flags & 0x0008) offset += 2;
  if (flags & 0x0010) {
    metrics.distanceMeters = readUint24(view, offset);
    offset += 3;
  }
  if (flags & 0x0020) offset += 2;
  if (flags & 0x0040) {
    metrics.powerW = readUint16(view, offset, true);
    offset += 2;
  }
  if (flags & 0x0080) offset += 2;
  if (flags & 0x0100) offset += 5;
  if (flags & 0x0200) {
    metrics.heartRateBpm = readUint8(view, offset);
    offset += 1;
  }
  if (flags & 0x0400) offset += 1;
  if (flags & 0x0800) {
    metrics.elapsedSeconds = readUint16(view, offset);
    offset += 2;
  }
  if (flags & 0x1000) offset += 2;

  if (offset > view.byteLength) {
    throw new RangeError("Incomplete FTMS Indoor Bike Data packet.");
  }

  return metrics;
}

export async function connectTrainer(onData, onStatus, onError) {
  if (!navigator.bluetooth) {
    throw new Error("Web Bluetooth is unavailable in this browser. Open the app in a supported browser over HTTPS or localhost.");
  }

  const device = await navigator.bluetooth.requestDevice({
    filters: [{ services: [FTMS_SERVICE] }],
    optionalServices: [FTMS_SERVICE],
  });

  return connectNotifications(device, {
    service: FTMS_SERVICE,
    characteristic: INDOOR_BIKE_DATA,
    onValue(event) {
      try {
        onData(parseIndoorBikeData(event.target.value));
      } catch (error) {
        onError(error.message);
      }
    },
    onStatus,
    onError,
  });
}
