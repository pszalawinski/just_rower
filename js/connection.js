function wait(milliseconds) {
  return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}

export async function connectNotifications(device, {
  service,
  characteristic: characteristicName,
  onValue,
  onStatus,
  onError,
}) {
  let closed = false;
  let reconnecting = false;
  let characteristic;

  const subscribe = async () => {
    const server = await device.gatt.connect();
    const serviceObject = await server.getPrimaryService(service);
    const nextCharacteristic = await serviceObject.getCharacteristic(characteristicName);
    await nextCharacteristic.startNotifications();
    nextCharacteristic.addEventListener("characteristicvaluechanged", onValue);
    characteristic = nextCharacteristic;
    onStatus("connected");
  };

  const reconnect = async () => {
    if (closed || reconnecting) {
      return;
    }

    reconnecting = true;
    onStatus("reconnecting");
    let attempt = 0;

    try {
      while (!closed) {
        await wait(Math.min(1000 * (2 ** attempt), 15000));
        if (closed) {
          break;
        }

        try {
          await subscribe();
          return;
        } catch (error) {
          if (device.gatt.connected) {
            device.gatt.disconnect();
          }
          onError(`Reconnect failed: ${error.message}`);
          attempt += 1;
        }
      }
    } finally {
      reconnecting = false;
    }
  };

  const onDisconnected = () => {
    if (!closed) {
      void reconnect();
    }
  };

  device.addEventListener("gattserverdisconnected", onDisconnected);
  try {
    await subscribe();
  } catch (error) {
    device.removeEventListener("gattserverdisconnected", onDisconnected);
    if (device.gatt.connected) {
      device.gatt.disconnect();
    }
    throw error;
  }

  return {
    device,
    disconnect() {
      closed = true;
      device.removeEventListener("gattserverdisconnected", onDisconnected);
      if (characteristic) {
        characteristic.removeEventListener("characteristicvaluechanged", onValue);
      }
      if (device.gatt.connected) {
        device.gatt.disconnect();
      }
      onStatus("disconnected");
    },
  };
}
