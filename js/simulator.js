export function startSimulator(onData) {
  let elapsedSeconds = 0;
  let distanceMeters = 0;

  const timer = window.setInterval(() => {
    elapsedSeconds += 1;
    const phase = elapsedSeconds / 9;
    const speedKph = 25 + Math.sin(phase) * 2.2;
    const powerW = Math.round(145 + Math.sin(phase * 1.4) * 38);
    distanceMeters += speedKph / 3.6;

    onData({
      speedKph,
      powerW,
      cadenceRpm: Math.round(84 + Math.sin(phase * 1.2) * 5),
      heartRateBpm: Math.round(132 + Math.sin(phase * 0.45) * 7),
      distanceMeters,
      elapsedSeconds,
    });
  }, 1000);

  return () => window.clearInterval(timer);
}
