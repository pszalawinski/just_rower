function wait(milliseconds) {
  return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}

export async function connectNotifications(device, {
  service,
  characteristic: characteristicName,
  onValue,
  onStatus,
  onError,
  onConnected = () => {},
  onDisconnected = () => {},
}) {
  let closed = false;
  let reconnecting = false;
  let characteristic;

  const subscribe = async () => {
    const server = await device.gatt.connect();
    const serviceObject = await server.getPrimaryService(service);
    const nextCharacteristic = await serviceObject.getCharacteristic(characteristicName);
    await nextCharacteristic.startNotifications();
    if (characteristic) {
      characteristic.removeEventListener("characteristicvaluechanged", onValue);
    }
    nextCharacteristic.addEventListener("characteristicvaluechanged", onValue);
    characteristic = nextCharacteristic;
    await onConnected(serviceObject);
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

  const handleDisconnected = () => {
    if (!closed) {
      onDisconnected();
      void reconnect();
    }
  };

  device.addEventListener("gattserverdisconnected", handleDisconnected);
  try {
    await subscribe();
  } catch (error) {
    device.removeEventListener("gattserverdisconnected", handleDisconnected);
    if (device.gatt.connected) {
      device.gatt.disconnect();
    }
    throw error;
  }

  return {
    device,
    disconnect() {
      closed = true;
      device.removeEventListener("gattserverdisconnected", handleDisconnected);
      if (characteristic) {
        characteristic.removeEventListener("characteristicvaluechanged", onValue);
      }
      onDisconnected();
      if (device.gatt.connected) {
        device.gatt.disconnect();
      }
      onStatus("disconnected");
    },
  };
}
