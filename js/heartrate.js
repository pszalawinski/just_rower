import { connectNotifications } from "./connection.js?v=20";

const HEART_RATE_SERVICE = "heart_rate";
const HEART_RATE_MEASUREMENT = "heart_rate_measurement";

export function parseHeartRateMeasurement(view) {
  if (view.byteLength < 2) {
    throw new RangeError("Heart Rate Measurement packet is too short.");
  }

  const flags = view.getUint8(0);
  const isUint16 = (flags & 0x01) !== 0;
  const bytesRequired = isUint16 ? 3 : 2;
  if (view.byteLength < bytesRequired) {
    throw new RangeError("Incomplete Heart Rate Measurement packet.");
  }

  return {
    heartRateBpm: isUint16 ? view.getUint16(1, true) : view.getUint8(1),
  };
}

export async function connectHeartRateMonitor(onData, onStatus, onError) {
  if (!navigator.bluetooth) {
    throw new Error("Web Bluetooth is unavailable in this browser. Open the app in a supported browser over HTTPS or localhost.");
  }

  const device = await navigator.bluetooth.requestDevice({
    filters: [{ services: [HEART_RATE_SERVICE] }],
    optionalServices: [HEART_RATE_SERVICE],
  });

  return connectNotifications(device, {
    service: HEART_RATE_SERVICE,
    characteristic: HEART_RATE_MEASUREMENT,
    onValue(event) {
      try {
        onData(parseHeartRateMeasurement(event.target.value));
      } catch (error) {
        onError(error.message);
      }
    },
    onStatus,
    onError,
  });
}
