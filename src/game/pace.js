// How often the picture is drawn, and at which quality. Only drawing: the ride itself always
// steps at a fixed 60 steps a second (run.js), however often a picture is made.

/** The picture qualities, cheapest first. */
export const LEVELS = ["low", "medium", "high"];
/** Menus and the results card: the courier only sways, so 30 pictures a second look the same. */
export const MENU_FPS = 30;
/** Battery saver: at most this many pictures a second, everywhere. */
export const SAVER_FPS = 30;
/** Phones and tablets ride at 60 even on 90 / 120 Hz screens (computers follow the screen). */
export const PHONE_FPS = 60;

/**
 * The quality to draw at. forced: ?q= in development; saver: battery saver on (always the
 * cheapest, the player's own choice is kept for when it is off); setting: "auto" or a level;
 * autoQ: where "auto" settled; guess: what "auto" starts with on this device.
 */
export function pickQuality({ forced = null, saver = false, setting = "auto", autoQ = "", guess = "medium" }) {
  if (forced) return forced;
  if (saver) return LEVELS[0];
  if (setting !== "auto" && LEVELS.includes(setting)) return setting;
  return LEVELS.includes(autoQ) ? autoQ : guess;
}

/**
 * Pictures a second to aim for; 0 means every frame the screen offers.
 * menu: the menu or the results card is up; saver: battery saver; phone: a touch screen;
 * rec: recording mode (the recorder drives time itself, so nothing is held back).
 */
export function targetFps({ menu = false, saver = false, phone = false, rec = false }) {
  if (rec) return 0;
  if (saver) return SAVER_FPS;
  if (menu) return MENU_FPS;
  return phone ? PHONE_FPS : 0;
}

/**
 * Decides, frame by frame, whether to draw. Pictures keep to a steady grid (1000 / fps ms
 * apart), so 60 on a 120 Hz screen draws every second frame and 30 on 60 Hz every second one;
 * after a long stall it starts afresh instead of catching up.
 */
export function createPacer() {
  let due = -Infinity;
  return {
    /** now: the frame's time in ms; fps: pictures a second, 0 = always. */
    ready(now, fps) {
      if (!fps) { due = now; return true; }
      const gap = 1000 / fps;
      if (now < due - gap * 0.15) return false;
      due = now - due > gap ? now + gap : due + gap;
      return true;
    },
    /** The next frame draws whatever the rate (after a pause, a resize …). */
    reset() { due = -Infinity; },
  };
}
