// A short buzz of the phone or the gamepad, so knocks and landings are felt as well as seen.
import { save } from "./save.js";

/** pattern: milliseconds for the phone (a number or a list), strong / weak: the gamepad's two motors (0 to 1), ms: how long. */
export function buzz(pattern, strong = 0, weak = 0, ms = 80) {
  if (!save.data.settings.shake) return;
  try {
    navigator.vibrate?.(pattern);
    const g = strong + weak > 0 ? navigator.getGamepads?.()[0] : null;
    g?.vibrationActuator?.playEffect?.("dual-rumble", { duration: ms, strongMagnitude: strong, weakMagnitude: weak })?.catch?.(() => {});
  } catch { /* no buzzing here */ }
}
