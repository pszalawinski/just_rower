const POWER_ZONES = [
  { name: "Z1 · Active recovery", upper: 0.55 },
  { name: "Z2 · Endurance", upper: 0.76 },
  { name: "Z3 · Tempo", upper: 0.91 },
  { name: "Z4 · Threshold", upper: 1.06 },
  { name: "Z5 · VO₂ max", upper: 1.21 },
  { name: "Z6 · Anaerobic", upper: 1.51 },
  { name: "Z7 · Neuromuscular", upper: Infinity },
];

const HEART_RATE_ZONES = [
  { name: "Z1 · Recovery", upper: 0.6 },
  { name: "Z2 · Aerobic", upper: 0.7 },
  { name: "Z3 · Tempo", upper: 0.8 },
  { name: "Z4 · Threshold", upper: 0.9 },
  { name: "Z5 · Maximum", upper: 1 },
];

export function getPowerZone(powerW, ftp) {
  const ratio = powerW / ftp;
  return POWER_ZONES.find((zone) => ratio < zone.upper)?.name ?? POWER_ZONES[POWER_ZONES.length - 1].name;
}

export function getHeartRateZone(heartRateBpm, maxHeartRate, restingHeartRate) {
  const heartRateReserve = maxHeartRate - restingHeartRate;
  const ratio = (heartRateBpm - restingHeartRate) / heartRateReserve;
  return HEART_RATE_ZONES.find((zone) => ratio < zone.upper)?.name ?? "Above Z5";
}
