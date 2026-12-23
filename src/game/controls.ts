/** Phone detection, control-mode preference, and touch-gesture classification. */

export type ControlMode = "touch" | "buttons";

export const CONTROL_MODE_KEY = "stayinyourlane.controlMode";
export const TOUCH_HINT_KEY = "stayinyourlane.touchHintSeen";
export const TOUCH_HINT_TEXT = "Drag / Swipe ← → to Steer • Swipe ↑ to Jump";
export const LANE_DRAG_PX = 42;
export const TAP_SLOP_PX = 16;
export const SWIPE_UP_PX = 46;

export function isTouchPhone(
  view: {
    matchMedia?: (query: string) => { matches: boolean };
    ontouchstart?: unknown;
    innerWidth?: number;
  } = typeof window === "undefined" ? {} : window
): boolean {
  const coarse = typeof view.matchMedia === "function" && view.matchMedia("(pointer: coarse)").matches;
  const touchNarrow = "ontouchstart" in view && (view.innerWidth ?? 0) <= 900;
  return coarse || touchNarrow;
}

export function defaultControlMode(touchPhone: boolean): ControlMode {
  return touchPhone ? "touch" : "buttons";
}

export function loadControlMode(touchPhone: boolean): ControlMode {
  try {
    const raw = localStorage.getItem(CONTROL_MODE_KEY);
    if (raw === "touch" || raw === "buttons") return raw;
  } catch {
    // Private mode / blocked storage: fall through to the device default.
  }
  return defaultControlMode(touchPhone);
}

export function saveControlMode(mode: ControlMode): void {
  try {
    localStorage.setItem(CONTROL_MODE_KEY, mode);
  } catch {
    // Ignore blocked storage.
  }
}

export function touchHintSeen(): boolean {
  try {
    return localStorage.getItem(TOUCH_HINT_KEY) === "1";
  } catch {
    return false;
  }
}

export function markTouchHintSeen(): void {
  try {
    localStorage.setItem(TOUCH_HINT_KEY, "1");
  } catch {
    // Ignore blocked storage.
  }
}

export type TouchGesture =
  | { kind: "none" }
  | { kind: "steer"; delta: -1 | 1 }
  | { kind: "jump" }
  | { kind: "tap"; delta: -1 | 1 };

export function classifyTouchEnd(args: {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  canvasMidX: number;
  steered: boolean;
}): TouchGesture {
  const dx = args.endX - args.startX;
  const dy = args.endY - args.startY;
  const adx = Math.abs(dx);
  const ady = Math.abs(dy);
  if (ady >= SWIPE_UP_PX && dy < 0 && ady > adx) return { kind: "jump" };
  if (!args.steered && adx >= LANE_DRAG_PX && adx >= ady) {
    return { kind: "steer", delta: dx > 0 ? 1 : -1 };
  }
  if (adx <= TAP_SLOP_PX && ady <= TAP_SLOP_PX) {
    return { kind: "tap", delta: args.endX < args.canvasMidX ? -1 : 1 };
  }
  return { kind: "none" };
}

export function dragLaneDelta(dx: number, dy: number): -1 | 0 | 1 {
  if (Math.abs(dx) < LANE_DRAG_PX || Math.abs(dx) < Math.abs(dy)) return 0;
  return dx > 0 ? 1 : -1;
}
