import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  BANKRUPT_BANNER,
  BANKRUPT_SUBTITLE,
  COUNTDOWN_BEAT_SECONDS,
  COUNTDOWN_LABELS,
  COUNTDOWN_TOTAL_SECONDS,
  ENDLESS_RESET_SECONDS,
  WRONG_ROUTE_HEADLINE,
  WRONG_ROUTE_OCEAN_MESSAGE,
  WRONG_ROUTE_ROAD_MESSAGE,
  WRONG_ROUTE_SECONDS,
  bankruptcyResetPlan,
  countdownFinished,
  countdownLabelAt,
  shouldDeclareBankruptcy,
  shouldResetEndlessHighway,
  stageStartingPoints,
  wrongRouteMessage,
} from "../src/game/countdown.ts";

describe("3-2-1-START countdown", () => {
  it("advances one label per 0.65s beat", () => {
    assert.equal(countdownLabelAt(0), "3");
    assert.equal(countdownLabelAt(COUNTDOWN_BEAT_SECONDS - 0.001), "3");
    assert.equal(countdownLabelAt(COUNTDOWN_BEAT_SECONDS), "2");
    assert.equal(countdownLabelAt(COUNTDOWN_BEAT_SECONDS * 2), "1");
    assert.equal(countdownLabelAt(COUNTDOWN_BEAT_SECONDS * 3), "START!");
    assert.equal(countdownFinished(COUNTDOWN_TOTAL_SECONDS - 0.001), false);
    assert.equal(countdownFinished(COUNTDOWN_TOTAL_SECONDS), true);
  });
});

describe("Endless Highway hidden 45s reset", () => {
  it("uses a 45 second threshold and stays quiet before that", () => {
    assert.equal(ENDLESS_RESET_SECONDS, 45);
    assert.equal(shouldResetEndlessHighway(0, 300), false);
    assert.equal(shouldResetEndlessHighway(44.9, 12), false);
    assert.equal(shouldResetEndlessHighway(45, 12), true);
    assert.equal(shouldResetEndlessHighway(12, 0), false);
    assert.equal(shouldResetEndlessHighway(45, 0), false);
  });
});

describe("Wrong route lesson", () => {
  it("announces the endless trap for 2.8 seconds before the countdown", () => {
    assert.equal(WRONG_ROUTE_SECONDS, 2.8);
    assert.equal(WRONG_ROUTE_HEADLINE, "YOU CHOSE THE WRONG ROUTE");
    assert.equal(wrongRouteMessage("kid"), WRONG_ROUTE_ROAD_MESSAGE);
    assert.equal(wrongRouteMessage("teen"), WRONG_ROUTE_ROAD_MESSAGE);
    assert.equal(wrongRouteMessage("young"), WRONG_ROUTE_ROAD_MESSAGE);
    assert.equal(wrongRouteMessage("adult"), WRONG_ROUTE_ROAD_MESSAGE);
    assert.equal(
      wrongRouteMessage("yacht"),
      "This route is never-ending and leads nowhere — this is a bad choice in life.",
    );
    assert.equal(WRONG_ROUTE_OCEAN_MESSAGE, wrongRouteMessage("yacht"));
    assert.equal(
      WRONG_ROUTE_ROAD_MESSAGE,
      "This road is never-ending and leads nowhere — this is a bad choice in life.",
    );
  });
});

describe("Bankruptcy reset", () => {
  it("declares bankruptcy at 0 points and plans BANKRUPT + 3-2-1-START", () => {
    assert.equal(shouldDeclareBankruptcy(1), false);
    assert.equal(shouldDeclareBankruptcy(0), true);
    assert.equal(shouldDeclareBankruptcy(-8), true);

    const plan = bankruptcyResetPlan(0);
    assert.ok(plan);
    assert.equal(plan.banner, "BANKRUPT — BACK TO START!");
    assert.equal(plan.banner, BANKRUPT_BANNER);
    assert.equal(plan.subtitle, BANKRUPT_SUBTITLE);
    assert.deepEqual(plan.countdown, ["3", "2", "1", "START!"]);
    assert.deepEqual(plan.countdown, COUNTDOWN_LABELS);
    assert.equal(plan.countdown[0], "3");
    assert.equal(plan.countdown[1], "2");
    assert.equal(plan.countdown[2], "1");
    assert.equal(plan.countdown[3], "START!");
    assert.equal(bankruptcyResetPlan(25), null);
  });

  it("restores each stage's safe starting points", () => {
    assert.equal(stageStartingPoints("kid"), 100);
    assert.equal(stageStartingPoints("teen"), 180);
    assert.equal(stageStartingPoints("young"), 320);
    assert.equal(stageStartingPoints("adult"), 620);
    assert.equal(stageStartingPoints("yacht"), 3200);
  });
});
