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

function propertyList(characteristic) {
  return Object.entries(characteristic.properties ?? {})
    .filter(([, enabled]) => enabled)
    .map(([name]) => name)
    .join(", ");
}

// onEvent gets { kind: "info" | "data", text } or { kind: "state", state }.
export async function connectClick(onEvent) {
  const device = await navigator.bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: [CLICK_SERVICE, ADVERTISED_SERVICE],
  });
  onEvent({ kind: "info", text: `Chosen: ${device.name || "unnamed device"}` });
  device.addEventListener("gattserverdisconnected", () => {
    onEvent({ kind: "info", text: "Disconnected" });
    onEvent({ kind: "state", state: "disconnected" });
  });

  const server = await device.gatt.connect();
  const service = await server.getPrimaryService(CLICK_SERVICE);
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
        onEvent({ kind: "data", text: `${name} ${toHex(event.target.value)}` });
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
  onEvent({ kind: "state", state: "connected" });
  return {
    handshake,
    disconnect: () => device.gatt.disconnect(),
  };
}
