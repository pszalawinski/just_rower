import { connectNotifications } from "./connection.js?v=23";

const FTMS_SERVICE = "00001826-0000-1000-8000-00805f9b34fb";
const INDOOR_BIKE_DATA = "00002ad2-0000-1000-8000-00805f9b34fb";
const FITNESS_MACHINE_FEATURE = "00002acc-0000-1000-8000-00805f9b34fb";
const FITNESS_MACHINE_CONTROL_POINT = "00002ad9-0000-1000-8000-00805f9b34fb";
const REQUEST_CONTROL = 0x00;
const SET_TARGET_POWER = 0x05;
const SET_INDOOR_BIKE_SIMULATION = 0x11;
const RESPONSE_CODE = 0x80;
const TARGET_POWER_FEATURE = 0x00000008;
const SIMULATION_FEATURE = 0x00002000;
const CONTROL_POINT_TIMEOUT_MS = 5000;

const CONTROL_POINT_RESULTS = new Map([
  [0x02, "The trainer does not support this request."],
  [0x03, "The trainer rejected the target power value."],
  [0x04, "The trainer could not complete the request."],
  [0x05, "The trainer did not grant control."],
]);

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

export async function connectTrainer(onData, onStatus, onError, onControlStatus = () => {}) {
  if (!navigator.bluetooth) {
    throw new Error("Web Bluetooth is unavailable in this browser. Open the app in a supported browser over HTTPS or localhost.");
  }

  const device = await navigator.bluetooth.requestDevice({
    filters: [
      { services: [FTMS_SERVICE] },
      { namePrefix: "KICKR" },
      { namePrefix: "Wahoo" },
    ],
    optionalServices: [FTMS_SERVICE],
  });

  let controlPoint = null;
  let controlSupported = false;
  let ergSupported = false;
  let simulationSupported = false;
  let hasControl = false;
  let pendingResponse = null;
  let commandQueue = Promise.resolve();

  const reportControlStatus = (nextErgSupported, nextSimulationSupported, message) => {
    ergSupported = nextErgSupported;
    simulationSupported = nextSimulationSupported;
    controlSupported = ergSupported || simulationSupported;
    onControlStatus({ supported: ergSupported, simulationSupported, message });
  };

  const clearControlPoint = (error) => {
    if (controlPoint) {
      controlPoint.removeEventListener("characteristicvaluechanged", handleControlPointResponse);
      controlPoint = null;
    }
    hasControl = false;
    if (pendingResponse) {
      window.clearTimeout(pendingResponse.timeout);
      pendingResponse.reject(error);
      pendingResponse = null;
    }
  };

  function handleControlPointResponse(event) {
    const value = event.target.value;
    if (value.byteLength < 3 || value.getUint8(0) !== RESPONSE_CODE) {
      onError("Received an invalid FTMS control-point response.");
      return;
    }

    const responseOpcode = value.getUint8(1);
    const resultCode = value.getUint8(2);
    if (!pendingResponse || pendingResponse.opcode !== responseOpcode) {
      onError("Received an unexpected FTMS control-point response.");
      return;
    }

    const request = pendingResponse;
    pendingResponse = null;
    window.clearTimeout(request.timeout);
    if (resultCode === 0x01) {
      request.resolve();
    } else {
      request.reject(new Error(CONTROL_POINT_RESULTS.get(resultCode) ?? `The trainer returned FTMS result code ${resultCode}.`));
    }
  }

  async function initializeControlPoint(service) {
    clearControlPoint(new Error("The trainer connection changed before the request completed."));
    reportControlStatus(false, false, "Checking trainer control modes…");

    try {
      const feature = await service.getCharacteristic(FITNESS_MACHINE_FEATURE);
      const features = await feature.readValue();
      if (features.byteLength < 8) {
        throw new Error("The trainer returned an incomplete Fitness Machine Feature value.");
      }

      const targetSettingFeatures = features.getUint32(4, true);
      const nextErgSupported = (targetSettingFeatures & TARGET_POWER_FEATURE) !== 0;
      const nextSimulationSupported = (targetSettingFeatures & SIMULATION_FEATURE) !== 0;
      if (!nextErgSupported && !nextSimulationSupported) {
        reportControlStatus(false, false, "This trainer does not advertise ERG or simulation control.");
        return;
      }

      controlPoint = await service.getCharacteristic(FITNESS_MACHINE_CONTROL_POINT);
      await controlPoint.startNotifications();
      controlPoint.addEventListener("characteristicvaluechanged", handleControlPointResponse);
      const message = nextErgSupported && nextSimulationSupported
        ? "ERG and simulation control are ready."
        : nextErgSupported
          ? "ERG control is ready."
          : "Simulation control is ready; this trainer does not advertise ERG.";
      reportControlStatus(nextErgSupported, nextSimulationSupported, message);
    } catch (error) {
      clearControlPoint(error);
      reportControlStatus(false, false, `Trainer control is unavailable: ${error.message}`);
      onError(`Could not initialize trainer control: ${error.message}`);
    }
  }

  const connection = await connectNotifications(device, {
    service: FTMS_SERVICE,
    characteristic: INDOOR_BIKE_DATA,
    onConnected: initializeControlPoint,
    onDisconnected() {
      clearControlPoint(new Error("The trainer disconnected before the request completed."));
      reportControlStatus(false, false, "Trainer disconnected; trainer control is unavailable.");
    },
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

  async function sendProcedure(opcode, parameters = []) {
    if (!controlSupported || !controlPoint) {
      throw new Error("Connect a trainer that supports FTMS control first.");
    }
    if (pendingResponse) {
      throw new Error("A trainer control request is already in progress.");
    }

    let resolveResponse;
    let rejectResponse;
    const response = new Promise((resolve, reject) => {
      resolveResponse = resolve;
      rejectResponse = reject;
    });
    void response.catch(() => {});
    const request = {
      opcode,
      resolve: resolveResponse,
      reject: rejectResponse,
      timeout: window.setTimeout(() => {
        if (pendingResponse === request) {
          pendingResponse = null;
          rejectResponse(new Error("Timed out waiting for the trainer control-point response."));
        }
      }, CONTROL_POINT_TIMEOUT_MS),
    };
    pendingResponse = request;

    const payload = new Uint8Array([opcode, ...parameters]);
    try {
      if (typeof controlPoint.writeValueWithResponse === "function") {
        await controlPoint.writeValueWithResponse(payload);
      } else {
        await controlPoint.writeValue(payload);
      }
    } catch (error) {
      if (pendingResponse === request) {
        pendingResponse = null;
        window.clearTimeout(request.timeout);
      }
      throw error;
    }
    return response;
  }

  function setTargetPower(watts) {
    if (!Number.isInteger(watts) || watts < 0 || watts > 2000) {
      return Promise.reject(new RangeError("Target power must be a whole number from 0 to 2000 watts."));
    }

    const command = commandQueue.then(async () => {
      if (!hasControl) {
        await sendProcedure(REQUEST_CONTROL);
        hasControl = true;
      }
      await sendProcedure(SET_TARGET_POWER, [watts & 0xff, (watts >> 8) & 0xff]);
      return watts;
    });
    commandQueue = command.then(() => undefined, () => undefined);
    return command;
  }

  function setSimulation({
    gradePercent,
    windSpeedMps = 0,
    rollingResistanceCoefficient = 0.004,
    windResistanceKgPerMeter = 0.51,
  }) {
    if (!Number.isFinite(gradePercent) || gradePercent < -40 || gradePercent > 40) {
      return Promise.reject(new RangeError("Grade must be between -40% and 40%."));
    }

    // Order and units are fixed by FTMS: wind (0.001 m/s), grade (0.01%), both signed and
    // two bytes, then rolling resistance (0.0001) and wind resistance (0.01 kg/m), one byte each.
    const windRaw = Math.round(windSpeedMps * 1000);
    const gradeRaw = Math.round(gradePercent * 100);
    const parameters = [
      windRaw & 0xff,
      (windRaw >> 8) & 0xff,
      gradeRaw & 0xff,
      (gradeRaw >> 8) & 0xff,
      Math.round(rollingResistanceCoefficient * 10000) & 0xff,
      Math.round(windResistanceKgPerMeter * 100) & 0xff,
    ];

    const command = commandQueue.then(async () => {
      if (!hasControl) {
        await sendProcedure(REQUEST_CONTROL);
        hasControl = true;
      }
      await sendProcedure(SET_INDOOR_BIKE_SIMULATION, parameters);
      return gradePercent;
    });
    commandQueue = command.then(() => undefined, () => undefined);
    return command;
  }

  return {
    ...connection,
    setTargetPower,
    setSimulation,
  };
}
