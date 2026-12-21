// Virtual gears for the Zwift Ride controllers. The trainer has one real gear, so a
// gear is felt as extra or less slope: gear 10 adds nothing, every step away from it
// adds or removes `gearStep` percentage points of grade.
export const MIN_GEAR = 1;
export const MAX_GEAR = 20;
export const START_GEAR = 10;

// Button numbers seen on real controllers: the upper and lower button of each hand.
export const SHIFT_BUTTONS = Object.freeze({
  8: { side: "left", direction: 1 },
  9: { side: "left", direction: -1 },
  12: { side: "right", direction: 1 },
  13: { side: "right", direction: -1 },
});

export function shiftGear(gear, direction) {
  return Math.max(MIN_GEAR, Math.min(MAX_GEAR, gear + direction));
}

export function gearGrade(gear, stepPercent) {
  return (gear - START_GEAR) * stepPercent;
}
