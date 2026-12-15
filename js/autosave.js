export function startAutosave(getRide, saveRide, onError, intervalMs = 30000) {
  const timer = window.setInterval(async () => {
    const ride = getRide();
    if (!ride || ride.status === "completed") {
      return;
    }

    try {
      await saveRide(ride);
    } catch (error) {
      onError(`Ride autosave failed: ${error.message}`);
    }
  }, intervalMs);

  return () => window.clearInterval(timer);
}
