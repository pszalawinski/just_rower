// A button that acts only after being held down, for actions a stray tap must not trigger.
// Letting go, sliding off or any interruption cancels the hold.
export function setupHoldButton(button, { holdMs, onHeld }) {
  const label = button.textContent;
  let holding = null;

  function cancel() {
    if (!holding) {
      return;
    }
    window.clearTimeout(holding.timeout);
    window.clearInterval(holding.countdown);
    holding = null;
    delete button.dataset.holding;
    button.textContent = label;
  }

  function start(pointerId = null) {
    if (holding || button.disabled) {
      return;
    }
    const endsAt = performance.now() + holdMs;
    const showRemaining = () => {
      button.textContent = `Keep holding ${Math.max(1, Math.ceil((endsAt - performance.now()) / 1000))}`;
    };
    holding = {
      pointerId,
      countdown: window.setInterval(showRemaining, 200),
      timeout: window.setTimeout(() => {
        cancel();
        onHeld();
      }, holdMs),
    };
    button.style.setProperty("--hold-time", `${holdMs}ms`);
    button.dataset.holding = "true";
    showRemaining();
  }

  button.addEventListener("pointerdown", (event) => {
    if (event.isPrimary && event.button === 0) {
      button.setPointerCapture(event.pointerId);
      start(event.pointerId);
    }
  });
  button.addEventListener("pointermove", (event) => {
    const box = button.getBoundingClientRect();
    const inside = event.clientX >= box.left && event.clientX <= box.right
      && event.clientY >= box.top && event.clientY <= box.bottom;
    if (holding?.pointerId === event.pointerId && !inside) {
      cancel();
    }
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    button.addEventListener(type, (event) => {
      if (holding?.pointerId === event.pointerId) {
        cancel();
      }
    });
  }

  button.addEventListener("keydown", (event) => {
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      // A key still down from the previous button must not start a hold.
      if (!event.repeat) {
        start();
      }
    }
  });
  button.addEventListener("keyup", cancel);
  button.addEventListener("blur", cancel);
  window.addEventListener("blur", cancel);
  document.addEventListener("visibilitychange", cancel);

  // On iPhone a long press would otherwise select text or open a menu.
  button.addEventListener("touchstart", (event) => event.preventDefault(), { passive: false });
  button.addEventListener("contextmenu", (event) => event.preventDefault());

  return { cancel };
}
