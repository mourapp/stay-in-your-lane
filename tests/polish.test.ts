import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { COUNTDOWN_CHIME_HZ, soundtrackVibeName } from "../src/game/audio.ts";
import {
  DRIVEWAY_CLEAR_Z,
  STAGE_CROSSING_BANNERS,
  STAGE_CROSSING_SECONDS,
  drivewayBlocksPedestrian,
  isOceanSceneryWorldX,
  isSidewalkWorldX,
  oceanSceneryWorldX,
  sidewalkCastForStage,
  sidewalkWorldX,
  stageCrossingBanner,
  endlessSideHighwayOuterX,
  isEndlessHighwayEntrance,
  isEndlessHighwayStage,
  ENDLESS_SIDE_HIGHWAY_REACH,
  ROAD_HALF_3D,
  SIGN_DRAW_Z_MAX,
  STORE_SPAWN_LEFT_Y,
} from "../src/game/polish.ts";

describe("Countdown chime", () => {
  it("uses a bright ding, ding, ding, DING racing-start pattern", () => {
    assert.equal(COUNTDOWN_CHIME_HZ["3"], COUNTDOWN_CHIME_HZ["2"]);
    assert.equal(COUNTDOWN_CHIME_HZ["2"], COUNTDOWN_CHIME_HZ["1"]);
    assert.ok(COUNTDOWN_CHIME_HZ["START!"] > COUNTDOWN_CHIME_HZ["1"]);
  });
});

describe("Stage crossing banners", () => {
  it("pops the four life-stage crossing lines for about 2.5 seconds", () => {
    assert.equal(STAGE_CROSSING_SECONDS, 2.5);
    assert.equal(stageCrossingBanner("teen"), "YOU CROSSED INTO TEENAGE YEARS!");
    assert.equal(stageCrossingBanner("young"), "YOU CROSSED INTO YOUNG ADULTHOOD!");
    assert.equal(stageCrossingBanner("adult"), "YOU CROSSED INTO FULL-GROWN ADULTHOOD!");
    assert.equal(stageCrossingBanner("yacht"), "YOU CROSSED INTO RETIREMENT & LEGACY!");
    assert.equal(stageCrossingBanner("teen"), STAGE_CROSSING_BANNERS.teen);
    assert.equal(stageCrossingBanner("kid"), null);
    assert.equal(stageCrossingBanner("bridge"), null);
  });
});

describe("Stage soundtracks", () => {
  it("maps each chapter of life to its own original vibe", () => {
    assert.equal(soundtrackVibeName("kid"), "arcade");
    assert.equal(soundtrackVibeName("teen"), "trap");
    assert.equal(soundtrackVibeName("young"), "trap");
    assert.equal(soundtrackVibeName("adult"), "coastal");
    assert.equal(soundtrackVibeName("yacht"), "tropical");
  });
});

describe("Sidewalk pedestrians", () => {
  it("keeps walkers on the sidewalk and clear of driveways", () => {
    assert.equal(isSidewalkWorldX(sidewalkWorldX(-1)), true);
    assert.equal(isSidewalkWorldX(sidewalkWorldX(1)), true);
    assert.equal(isSidewalkWorldX(0), false);
    assert.equal(isSidewalkWorldX(280), false);
    assert.equal(drivewayBlocksPedestrian(100, 100), true);
    assert.equal(drivewayBlocksPedestrian(100, 100 + DRIVEWAY_CLEAR_Z + 1), false);
  });

  it("casts stage-matched sidewalk crowds", () => {
    assert.ok(sidewalkCastForStage("kid").includes("backpack"));
    assert.ok(sidewalkCastForStage("kid").includes("family"));
    assert.ok(sidewalkCastForStage("teen").includes("hoodie"));
    assert.ok(sidewalkCastForStage("teen").includes("skater"));
    assert.ok(sidewalkCastForStage("young").includes("commuter"));
    assert.ok(sidewalkCastForStage("young").includes("escort"));
    assert.ok(sidewalkCastForStage("young").includes("dealer"));
    assert.ok(sidewalkCastForStage("adult").includes("exec"));
    assert.ok(sidewalkCastForStage("adult").includes("golfer"));
    assert.equal(sidewalkCastForStage("yacht").length, 0);
  });
});

describe("Endless Losing Highway entrances", () => {
  it("opens a wide side highway or ocean channel on all five stages", () => {
    assert.equal(isEndlessHighwayStage("kid"), true);
    assert.equal(isEndlessHighwayStage("teen"), true);
    assert.equal(isEndlessHighwayStage("young"), true);
    assert.equal(isEndlessHighwayStage("adult"), true);
    assert.equal(isEndlessHighwayStage("yacht"), true);
    assert.equal(isEndlessHighwayEntrance("teen", true), true);
    assert.equal(isEndlessHighwayEntrance("kid", true), true);
    assert.equal(isEndlessHighwayEntrance("yacht", true), true);
    assert.equal(isEndlessHighwayEntrance("young", false), false);
    assert.ok(Math.abs(endlessSideHighwayOuterX(1)) >= ROAD_HALF_3D + 260);
    assert.ok(ENDLESS_SIDE_HIGHWAY_REACH >= 260);
    assert.ok(ENDLESS_SIDE_HIGHWAY_REACH <= 360);
    assert.equal(isEndlessHighwayEntrance("young", true), true);
    assert.equal(isEndlessHighwayEntrance("adult", true), true);
    assert.ok(SIGN_DRAW_Z_MAX >= 1800);
    assert.ok(STORE_SPAWN_LEFT_Y <= -240);
  });
});

describe("Ocean scenery", () => {
  it("places wake figures in the side water, off the yacht lanes", () => {
    assert.equal(isOceanSceneryWorldX(oceanSceneryWorldX(0)), true);
    assert.equal(isOceanSceneryWorldX(oceanSceneryWorldX(1)), true);
    assert.equal(isOceanSceneryWorldX(oceanSceneryWorldX(4)), true);
    assert.equal(isOceanSceneryWorldX(220), false);
    assert.equal(isOceanSceneryWorldX(75), false);
  });
});
