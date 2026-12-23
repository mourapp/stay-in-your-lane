import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  LOW_LIFE_CALLOUT,
  isFamilyFeedStop,
  isLowLifePoints,
  lifeGateMessage,
  lifeHudLabel,
  meetsLifeGate,
  noStopDrainEmptiesStage,
  stageLifeDrain,
  stageLifeTarget,
} from "../src/game/lifePoints.ts";
import {
  FAMILY_CAUGHT_CALLOUT,
  familyDrainPerSecond,
  familyGroupSize,
  familyHasCaughtUp,
  familyHudLabel,
} from "../src/game/familyChase.ts";
import { vehicleKindForStage, vehicleLabelForStage } from "../src/game/vehicles.ts";
import { ESCAPE_CALLOUT, escapeSignName, isEscapeSignName, shouldSpawnEscapeRamp } from "../src/game/endlessEscape.ts";

describe("Life Points drain and gates", () => {
  it("drains a no-stop cruise to zero before each main stage ends", () => {
    assert.equal(noStopDrainEmptiesStage("kid", 100, 19.5), true);
    assert.equal(noStopDrainEmptiesStage("teen", 180, 20), true);
    assert.equal(noStopDrainEmptiesStage("young", 320, 30), true);
    assert.equal(noStopDrainEmptiesStage("adult", 620, 34), true);
    assert.equal(noStopDrainEmptiesStage("yacht", 3200, 30), true);
    assert.ok(stageLifeDrain("teen") > stageLifeDrain("kid"));
    assert.ok(stageLifeDrain("yacht") > stageLifeDrain("adult"));
  });

  it("gates advancement and warns when Life Points run low", () => {
    assert.equal(stageLifeTarget("kid"), 100);
    assert.equal(meetsLifeGate("kid", 99), false);
    assert.equal(meetsLifeGate("kid", 100), true);
    assert.equal(lifeHudLabel(65, "kid"), "LIFE POINTS: 65 / 100");
    assert.equal(lifeGateMessage("kid"), "NEED 100 LIFE POINTS TO ADVANCE — PULL OVER TO CHARGE UP!");
    assert.equal(isLowLifePoints("kid", 30), true);
    assert.equal(LOW_LIFE_CALLOUT, "LOW LIFE POINTS — PULL OVER TO RECHARGE!");
    assert.equal(isFamilyFeedStop("FAST FOOD"), true);
    assert.equal(isFamilyFeedStop("CANDY STORE"), false);
  });
});

describe("Family chase", () => {
  it("scales the running group and drain with the exact child count", () => {
    assert.deepEqual(familyGroupSize(1), { mother: 1, children: 1 });
    assert.deepEqual(familyGroupSize(2), { mother: 1, children: 2 });
    assert.deepEqual(familyGroupSize(3), { mother: 1, children: 3 });
    assert.ok(familyDrainPerSecond(3) > familyDrainPerSecond(1));
    assert.equal(familyHasCaughtUp(70), true);
    assert.equal(FAMILY_CAUGHT_CALLOUT, "FAMILY CAUGHT UP! FEED THEM OR GET AWAY!");
    assert.match(familyHudLabel(2, 160, false), /2 CHILDREN/);
  });
});

describe("Stage vehicles", () => {
  it("gives each life stage its own vehicle", () => {
    assert.equal(vehicleKindForStage("kid"), "bicycle");
    assert.equal(vehicleKindForStage("teen"), "sports-car");
    assert.equal(vehicleKindForStage("young"), "young-sedan");
    assert.equal(vehicleKindForStage("adult"), "executive-suv");
    assert.equal(vehicleKindForStage("yacht"), "luxury-yacht");
    assert.equal(vehicleLabelForStage("bridge"), "Sports Car");
    assert.equal(vehicleLabelForStage("ybridge"), "Young Adult Sedan");
  });
});

describe("Endless Highway escape ramps", () => {
  it("offers luminous better-choice exits on every stage, including the ocean channel", () => {
    assert.equal(escapeSignName(0, "kid"), "BACK TO MAIN HIGHWAY");
    assert.equal(escapeSignName(1, "teen"), "BETTER CHOICE EXIT");
    assert.equal(escapeSignName(2, "adult"), "RETURN TO YOUR LANE");
    assert.equal(escapeSignName(0, "yacht"), "BACK TO MAIN CHANNEL");
    assert.equal(isEscapeSignName("BACK TO MAIN HIGHWAY"), true);
    assert.equal(shouldSpawnEscapeRamp(true, 0), true);
    assert.equal(shouldSpawnEscapeRamp(false, 0), false);
    assert.equal(ESCAPE_CALLOUT, "GOOD CHOICE! BACK IN YOUR LANE!");
  });
});
