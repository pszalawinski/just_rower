function copyRide(ride) {
  return {
    ...ride,
    samples: ride.samples.map((sample) => ({ ...sample })),
  };
}

function average(samples, key) {
  const values = samples.map((sample) => sample[key]).filter(Number.isFinite);
  if (values.length === 0) {
    return null;
  }
  return values.reduce((total, value) => total + value, 0) / values.length;
}

// A sample normally covers one second. After a longer pause in sampling (the
// phone slept) only a few seconds are credited, so no work is made up.
const MAX_SAMPLE_GAP_SECONDS = 5;

const AUTO_PAUSE_AFTER_MS = 3000;

// Speed is ignored: a flywheel keeps turning after the legs stop.
function isPedalling(metrics) {
  return metrics.powerW > 0 || metrics.cadenceRpm > 0;
}

// A lost sensor leaves no readings at all, which is not the same as standing still.
function isStandingStill(metrics) {
  return !isPedalling(metrics) && (Number.isFinite(metrics.powerW) || Number.isFinite(metrics.cadenceRpm));
}

// Work at the pedals in kJ is close to the kcal burned, because the body is only
// about 20-25% efficient and 1 kcal is 4.2 kJ.
export function estimateCalories(samples) {
  let joules = 0;
  let previousElapsed = 0;
  let hasPower = false;
  for (const sample of samples) {
    const seconds = Math.min(MAX_SAMPLE_GAP_SECONDS, sample.elapsedSeconds - previousElapsed);
    previousElapsed = sample.elapsedSeconds;
    if (Number.isFinite(sample.powerW)) {
      hasPower = true;
      joules += Math.max(0, sample.powerW) * seconds;
    }
  }
  return hasPower ? Math.round(joules / 1000) : null;
}

export function summarizeRide(ride) {
  const powers = ride.samples.map((sample) => sample.powerW).filter(Number.isFinite);
  const maxPowerW = powers.reduce((maximum, power) => Math.max(maximum, power), -Infinity);
  let elevationGainMeters = 0;
  let previousElevation = null;
  for (const sample of ride.samples) {
    if (Number.isFinite(sample.elevationMeters)) {
      if (previousElevation !== null && sample.elevationMeters > previousElevation) {
        elevationGainMeters += sample.elevationMeters - previousElevation;
      }
      previousElevation = sample.elevationMeters;
    }
  }
  return {
    durationSeconds: ride.durationSeconds,
    distanceMeters: ride.distanceMeters,
    averagePowerW: average(ride.samples, "powerW"),
    maxPowerW: powers.length ? maxPowerW : null,
    averageHeartRateBpm: average(ride.samples, "heartRateBpm"),
    averageCadenceRpm: average(ride.samples, "cadenceRpm"),
    elevationGainMeters,
    caloriesKcal: estimateCalories(ride.samples),
  };
}

export function createRideTracker({ getMetrics, onUpdate, describeLocation = () => null, isAutoPauseOn = () => false }) {
  let ride = null;
  let timer = null;
  let segmentStartedAt = 0;
  let segmentDurationAtStart = 0;
  let lastSampledElapsed = -1;
  let distanceOriginMeters = null;
  let distanceBaseMeters = 0;
  let lastRawDistanceMeters = null;
  let stillSince = null;

  const snapshot = () => ride ? copyRide(ride) : null;

  function notify(reason, persist = false) {
    if (ride) {
      onUpdate(snapshot(), { reason, persist });
    }
  }

  function setDistanceBaseline(metrics) {
    distanceOriginMeters = Number.isFinite(metrics.distanceMeters) ? metrics.distanceMeters : null;
    distanceBaseMeters = ride.distanceMeters;
    lastRawDistanceMeters = distanceOriginMeters;
  }

  function updateDistance(metrics, elapsedDelta) {
    if (Number.isFinite(metrics.distanceMeters)) {
      const currentRawDistance = metrics.distanceMeters;
      if (distanceOriginMeters === null) {
        distanceOriginMeters = currentRawDistance;
        distanceBaseMeters = ride.distanceMeters;
      } else if (lastRawDistanceMeters !== null && currentRawDistance < lastRawDistanceMeters) {
        distanceOriginMeters = currentRawDistance;
        distanceBaseMeters = ride.distanceMeters;
      }

      const trainerDistance = distanceBaseMeters + Math.max(0, currentRawDistance - distanceOriginMeters);
      ride.distanceMeters = Math.max(ride.distanceMeters, trainerDistance);
      lastRawDistanceMeters = currentRawDistance;
      return;
    }

    if (Number.isFinite(metrics.speedKph) && elapsedDelta > 0) {
      ride.distanceMeters += (metrics.speedKph / 3.6) * elapsedDelta;
    }
  }

  function sample(force = false) {
    if (!ride || ride.status !== "in_progress") {
      return;
    }

    const elapsed = segmentDurationAtStart
      + Math.floor((performance.now() - segmentStartedAt) / 1000);
    if (!force && elapsed <= lastSampledElapsed) {
      return;
    }

    const previousDuration = ride.durationSeconds;
    const elapsedDelta = Math.max(0, elapsed - previousDuration);
    ride.durationSeconds = Math.max(previousDuration, elapsed);
    const metrics = getMetrics();
    updateDistance(metrics, elapsedDelta);
    const location = describeLocation(ride.distanceMeters);

    const nextSample = {
      elapsedSeconds: ride.durationSeconds,
      timestamp: new Date().toISOString(),
      speedKph: Number.isFinite(metrics.speedKph) ? metrics.speedKph : null,
      powerW: Number.isFinite(metrics.powerW) ? metrics.powerW : null,
      heartRateBpm: Number.isFinite(metrics.heartRateBpm) ? metrics.heartRateBpm : null,
      cadenceRpm: Number.isFinite(metrics.cadenceRpm) ? metrics.cadenceRpm : null,
      distanceMeters: ride.distanceMeters,
      elevationMeters: location?.elevationMeters ?? null,
      lat: location?.lat ?? null,
      lng: location?.lng ?? null,
    };

    const lastSample = ride.samples[ride.samples.length - 1];
    if (lastSample && lastSample.elapsedSeconds === nextSample.elapsedSeconds) {
      ride.samples[ride.samples.length - 1] = nextSample;
    } else {
      ride.samples.push(nextSample);
    }
    lastSampledElapsed = ride.durationSeconds;
    notify("sample");
  }

  function startSegment() {
    segmentStartedAt = performance.now();
    segmentDurationAtStart = ride.durationSeconds;
    stillSince = null;
    sample(true);
  }

  // Runs while recording, and while auto-paused to notice pedalling again.
  function tick() {
    const metrics = getMetrics();
    if (ride.autoPaused) {
      if (isPedalling(metrics)) {
        continueRide();
      }
      return;
    }

    stillSince = isAutoPauseOn() && isStandingStill(metrics) ? stillSince ?? performance.now() : null;
    if (stillSince !== null && performance.now() - stillSince >= AUTO_PAUSE_AFTER_MS) {
      sample(true);
      ride.status = "paused";
      ride.autoPaused = true;
      notify("autopaused", true);
      return;
    }
    sample();
  }

  function startTimer() {
    stopTimer();
    timer = window.setInterval(tick, 250);
    startSegment();
  }

  function continueRide() {
    setDistanceBaseline(getMetrics());
    ride.status = "in_progress";
    ride.autoPaused = false;
    startSegment();
    notify("resumed", true);
  }

  function stopTimer() {
    if (timer !== null) {
      window.clearInterval(timer);
      timer = null;
    }
  }

  return {
    start({ title = "", notes = "", routeId = null } = {}) {
      if (ride && ride.status !== "completed") {
        throw new Error("Finish or resume the current ride before starting another.");
      }

      const metrics = getMetrics();
      ride = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
        title: title.trim(),
        notes: notes.trim(),
        routeId,
        startedAt: new Date().toISOString(),
        endedAt: null,
        status: "in_progress",
        durationSeconds: 0,
        distanceMeters: 0,
        samples: [],
      };
      lastSampledElapsed = -1;
      setDistanceBaseline(metrics);
      startTimer();
      notify("started", true);
      return snapshot();
    },

    pause() {
      if (!ride || ride.status !== "in_progress") {
        return;
      }

      sample(true);
      stopTimer();
      ride.status = "paused";
      ride.autoPaused = false;
      notify("paused", true);
    },

    resume() {
      if (!ride || ride.status !== "paused") {
        return;
      }

      stopTimer();
      timer = window.setInterval(tick, 250);
      continueRide();
    },

    stop() {
      if (!ride || ride.status === "completed") {
        return;
      }

      if (ride.status === "in_progress") {
        sample(true);
      }
      stopTimer();
      ride.status = "completed";
      ride.autoPaused = false;
      ride.endedAt = new Date().toISOString();
      notify("completed", true);
    },

    restore(savedRide) {
      if (!savedRide || !["in_progress", "paused"].includes(savedRide.status)) {
        throw new Error("This saved ride cannot be resumed.");
      }
      stopTimer();
      ride = copyRide(savedRide);
      ride.status = "paused";
      ride.autoPaused = false;
      lastSampledElapsed = ride.durationSeconds;
      setDistanceBaseline(getMetrics());
      notify("restored", true);
    },

    loadCompleted(savedRide) {
      if (!savedRide || savedRide.status !== "completed") {
        throw new Error("This saved ride is not completed.");
      }
      stopTimer();
      ride = copyRide(savedRide);
      lastSampledElapsed = ride.durationSeconds;
      notify("loaded");
    },

    // Forgets a finished ride, for example after it was deleted.
    clear() {
      if (ride?.status === "completed") {
        ride = null;
      }
    },

    updateDetails({ title, notes }) {
      if (!ride) {
        return;
      }
      ride.title = title.trim();
      ride.notes = notes.trim();
      notify("details", true);
    },

    getRide: snapshot,
  };
}
