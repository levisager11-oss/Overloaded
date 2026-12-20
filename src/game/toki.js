// Talking to Toki (scores, achievements, rooms). Outside Toki every call quietly does nothing.
const T = () => (typeof window !== "undefined" ? window.toki : null);
const safe = (fn) => { try { return fn(); } catch { return undefined; } };
export const toki = {
  get on() { return !!T(); },
  score(points, board) { if (points > 0) safe(() => (board ? T()?.score?.(Math.round(points), board) : T()?.score?.(Math.round(points)))); },
  achievement(id) { safe(() => T()?.achievement?.(id)); },
  /** A stats moment (Toki counts each once per player and day). */
  event(name) { safe(() => T()?.event?.(name)); },
  room(code) { safe(() => T()?.room?.(code)); },
  onHost(fn) { safe(() => T()?.onHost?.(fn)); },
  onName(fn) { safe(() => T()?.onName?.(fn)); },
  /** A room code handed over in the address (?room=CODE). */
  roomFromAddress() { const c = new URLSearchParams(location.search).get("room"); return c && /^[A-Za-z]{4}$/.test(c) ? c.toUpperCase() : null; },
};
