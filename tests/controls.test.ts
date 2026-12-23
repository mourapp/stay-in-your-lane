import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  classifyTouchEnd,
  defaultControlMode,
  dragLaneDelta,
  isTouchPhone,
  TOUCH_HINT_TEXT,
} from "../src/game/controls.ts";
import {
  luminousSignFontSize,
  SIGN_DRAW_Z_MAX,
  SIGN_MIN_FONT,
  STORE_SIGN_FONT_SCALE,
} from "../src/game/polish.ts";

describe("Touch phone controls", () => {
  it("detects coarse pointers and narrow touch screens", () => {
    assert.equal(
      isTouchPhone({
        matchMedia: () => ({ matches: true }),
        innerWidth: 1280,
      }),
      true
    );
    assert.equal(
      isTouchPhone({
        matchMedia: () => ({ matches: false }),
        ontouchstart: null,
        innerWidth: 390,
      }),
      true
    );
    assert.equal(
      isTouchPhone({
        matchMedia: () => ({ matches: false }),
        innerWidth: 1280,
      }),
      false
    );
    assert.equal(defaultControlMode(true), "touch");
    assert.equal(defaultControlMode(false), "buttons");
    assert.match(TOUCH_HINT_TEXT, /Swipe/);
  });

  it("maps drag, swipe, and tap gestures to steer or jump", () => {
    assert.equal(dragLaneDelta(50, 8), 1);
    assert.equal(dragLaneDelta(-50, 8), -1);
    assert.equal(dragLaneDelta(10, 2), 0);
    assert.deepEqual(
      classifyTouchEnd({ startX: 200, startY: 400, endX: 200, endY: 330, canvasMidX: 195, steered: false }),
      { kind: "jump" }
    );
    assert.deepEqual(
      classifyTouchEnd({ startX: 80, startY: 400, endX: 84, endY: 404, canvasMidX: 195, steered: false }),
      { kind: "tap", delta: -1 }
    );
    assert.deepEqual(
      classifyTouchEnd({ startX: 260, startY: 400, endX: 264, endY: 398, canvasMidX: 195, steered: false }),
      { kind: "tap", delta: 1 }
    );
  });
});

describe("Luminous store signs", () => {
  it("draws marquees about 2.25x larger and keeps distant signs readable", () => {
    assert.ok(STORE_SIGN_FONT_SCALE >= 2 && STORE_SIGN_FONT_SCALE <= 2.5);
    assert.ok(SIGN_MIN_FONT >= 16);
    assert.ok(SIGN_DRAW_Z_MAX >= 1800);
    assert.equal(luminousSignFontSize(1), 58);
    assert.equal(luminousSignFontSize(0.16), SIGN_MIN_FONT);
    assert.ok(luminousSignFontSize(1) >= 26 * 2);
  });
});
