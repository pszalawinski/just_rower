// Diagnostic only: connects to a Zwift Click and reports every raw message, so the
// protocol can be worked out from a real device. It does not control anything yet.
// The service and the "RideOn" handshake come from community reverse engineering and
// are not documented by Zwift, so treat all of it as unconfirmed.
const CLICK_SERVICE = "00000001-19ca-4651-86e5-fa29dcdd09d1";
const ADVERTISED_SERVICE = "0000fc82-0000-1000-8000-00805f9b34fb";
const RIDE_ON = [0x52, 0x69, 0x64, 0x65, 0x4f, 0x6e];

const NAMES = {
  "00000002-19ca-4651-86e5-fa29dcdd09d1": "async",
  "00000003-19ca-4651-86e5-fa29dcdd09d1": "sync-rx",
  "00000004-19ca-4651-86e5-fa29dcdd09d1": "sync-tx",
};

export function toHex(view) {
  return [...new Uint8Array(view.buffer, view.byteOffset, view.byteLength)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join(" ");
}

const PROPERTY_NAMES = ["read", "write", "writeWithoutResponse", "notify", "indicate"];

// The properties object keeps its flags on the prototype, so Object.entries finds none.
function propertyList(characteristic) {
  return PROPERTY_NAMES.filter((name) => characteristic.properties?.[name]).join(", ");
}

function readVarint(bytes, start) {
  let value = 0;
  for (let index = start, shift = 0; index < bytes.length; index += 1, shift += 7) {
    value += (bytes[index] & 0x7f) * 2 ** shift;
    if (!(bytes[index] & 0x80)) {
      return { value, next: index + 1 };
    }
  }
  return null;
}

// Message 0x23 is a protobuf: field 1 is a 32-bit button mask where a 0 bit means pressed,
// and each 0x1a field after it is an analog input (index, value). The meaning of each bit
// is not known yet; this only reports which ones changed.
// Returns null for the keep-alive messages (0x15 and 0x19), or { key, text }.
export function describeMessage(bytes) {
  if (bytes[0] === 0x15 || bytes[0] === 0x19) {
    return null;
  }
  if (bytes[0] !== 0x23 || bytes[1] !== 0x08) {
    return { key: bytes.join(","), text: "" };
  }
  const mask = readVarint(bytes, 2);
  if (!mask) {
    return { key: bytes.join(","), text: "" };
  }
  const down = [];
  for (let bit = 0; bit < 32; bit += 1) {
    if (Math.floor(mask.value / 2 ** bit) % 2 === 0) {
      down.push(bit);
    }
  }
  const analog = [];
  for (let index = mask.next; index < bytes.length && bytes[index] === 0x1a;) {
    const end = index + 2 + bytes[index + 1];
    const axis = readVarint(bytes, index + 3);
    const value = axis && bytes[axis.next] === 0x10 ? readVarint(bytes, axis.next + 1) : null;
    if (axis && value && value.value !== 0) {
      analog.push(`axis ${axis.value}=${value.value}`);
    }
    index = end;
  }
  const parts = [down.length ? `buttons down: bit ${down.join(", ")}` : "buttons released", ...analog];
  return { key: parts.join("|"), text: parts.join("; "), down };
}

// A controller that another app or an older tab still holds accepts the link and drops it
// again at once, so a short retry often gets through.
async function openService(device, onEvent) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const server = await device.gatt.connect();
      return await server.getPrimaryService(CLICK_SERVICE);
    } catch (error) {
      if (attempt >= 3) {
        throw error;
      }
      onEvent({ kind: "info", text: `Attempt ${attempt} failed (${error.message}); trying again` });
      await new Promise((resolve) => window.setTimeout(resolve, 1500));
    }
  }
}

// onEvent gets { kind: "info" | "data", text, key } (key repeats while nothing changes),
// { kind: "buttons", down } with the pressed button numbers, or { kind: "state", state }.
export async function connectClick(onEvent, { exclude = [] } = {}) {
  const device = await navigator.bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: [CLICK_SERVICE, ADVERTISED_SERVICE],
  });
  if (exclude.includes(device.id)) {
    // Connecting again would also cut the link the other hand is already using.
    const error = new Error("That controller is already connected.");
    error.name = "AlreadyConnected";
    throw error;
  }
  onEvent({ kind: "info", text: `Chosen: ${device.name || "unnamed device"}` });
  device.addEventListener("gattserverdisconnected", () => {
    onEvent({ kind: "info", text: "Disconnected" });
    onEvent({ kind: "state", state: "disconnected" });
  });

  const service = await openService(device, onEvent);
  const characteristics = await service.getCharacteristics();
  let writer = null;
  for (const characteristic of characteristics) {
    const name = NAMES[characteristic.uuid] ?? characteristic.uuid;
    onEvent({ kind: "info", text: `Found ${name}: ${propertyList(characteristic) || "no properties"}` });
    if (characteristic.uuid.startsWith("00000003")) {
      writer = characteristic;
    }
    if (characteristic.properties?.notify || characteristic.properties?.indicate) {
      characteristic.addEventListener("characteristicvaluechanged", (event) => {
        const bytes = [...new Uint8Array(event.target.value.buffer, event.target.value.byteOffset, event.target.value.byteLength)];
        const described = name === "async" ? describeMessage(bytes) : { key: bytes.join(","), text: "" };
        if (described?.down) {
          onEvent({ kind: "buttons", down: described.down });
        }
        if (described) {
          onEvent({ kind: "data", key: described.key, text: `${name} ${toHex(event.target.value)}${described.text ? `  = ${described.text}` : ""}` });
        }
      });
      try {
        await characteristic.startNotifications();
      } catch (error) {
        onEvent({ kind: "info", text: `Could not subscribe to ${name}: ${error.message}` });
      }
    }
  }

  async function handshake(extra = []) {
    if (!writer) {
      throw new Error("The Click has no handshake characteristic.");
    }
    const payload = new Uint8Array([...RIDE_ON, ...extra]);
    if (writer.properties?.writeWithoutResponse && !writer.properties?.write) {
      await writer.writeValueWithoutResponse(payload);
    } else {
      await writer.writeValueWithResponse(payload);
    }
    onEvent({ kind: "info", text: `Sent handshake ${toHex(new DataView(payload.buffer))}` });
  }

  await handshake();
  onEvent({ kind: "state", state: "connected", id: device.id });
  return {
    name: device.name || "unnamed device",
    handshake,
    disconnect: () => device.gatt.disconnect(),
  };
}
