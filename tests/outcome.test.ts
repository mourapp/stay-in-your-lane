import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  OUTCOME_CARD_BACKDROP,
  OUTCOME_CARD_SECONDS,
  OUTCOME_PAUSE_SECONDS,
  buildOutcomeCard,
  outcomeCardClearsHudAndControls,
  outcomeHeader,
  outcomeKindFor,
  outcomePointsLabel,
} from "../src/game/outcome.ts";
import {
  SIDE_STOP_APRON_HALF_Z,
  SIDE_STOP_CHEVRON_COUNT,
  sideStopChevronPhase,
  sideStopMouthIsWide,
} from "../src/game/polish.ts";

describe("Outcome cards", () => {
  it("holds a readable card for about 2.5 seconds after the pull-in pause", () => {
    assert.equal(OUTCOME_PAUSE_SECONDS, 0.85);
    assert.equal(OUTCOME_CARD_SECONDS, 2.5);
    assert.equal(OUTCOME_CARD_BACKDROP, "rgba(8, 12, 22, 0.92)");
    assert.equal(outcomeCardClearsHudAndControls(28, 72), true);
    assert.equal(outcomeCardClearsHudAndControls(12, 72), false);
    assert.equal(outcomeCardClearsHudAndControls(28, 88), false);
  });

  it("labels positive, secret, upgrade, and setback stops in plain English", () => {
    const library = buildOutcomeCard("LIBRARY", 150, "KNOWLEDGE IS KEY! +150");
    assert.equal(library.kind, "secret");
    assert.equal(library.header, "★ SECRET REWARD");
    assert.equal(library.pointsLabel, "+150 LIFE POINTS");
    assert.equal(library.positive, true);
    assert.match(library.explanation, /knowledge/i);
    assert.ok(library.explanation.length <= 48);

    const gas = buildOutcomeCard("GAS STATION", 25);
    assert.equal(gas.header, "✓ GOOD CHOICE");
    assert.equal(outcomeKindFor("GYM", 40), "upgrade");
    assert.equal(outcomeHeader("upgrade"), "⬆ UPGRADE");

    const candy = buildOutcomeCard("CANDY STORE", -20, "DISTRACTED! -20");
    assert.equal(candy.kind, "bad");
    assert.equal(candy.header, "✕ BAD CHOICE / SETBACK");
    assert.equal(candy.pointsLabel, "-20 LIFE POINTS");
    assert.equal(candy.positive, false);
    assert.match(candy.explanation, /distracted|cost/i);
    assert.equal(outcomePointsLabel(-140), "-140 LIFE POINTS");
  });
});

describe("Side-stop visibility", () => {
  it("widens glowing mouths and animates entry chevrons", () => {
    assert.equal(sideStopMouthIsWide(SIDE_STOP_APRON_HALF_Z), true);
    assert.ok(SIDE_STOP_CHEVRON_COUNT >= 4);
    const a = sideStopChevronPhase(0, 0);
    const b = sideStopChevronPhase(400, 0);
    assert.ok(a >= 0 && a <= 1);
    assert.notEqual(a, b);
  });
});
