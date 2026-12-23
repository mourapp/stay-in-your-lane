import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ENTRANCE_LURE_CONTACT_DX,
  OUTER_LANE_LEFT_X,
  OUTER_LANE_RIGHT_X,
  ROAD_W,
  ROAD_X0,
  entranceLureClearsDriveway,
  entranceLureRestartsStage,
  entranceLureX,
  entranceLureY,
  lureContactEntersStore,
  storeEntryBlocksHazard,
} from "../src/game/polish.ts";

const STAGES = ["kid", "teen", "young", "adult", "yacht"] as const;

describe("Trap store entrances", () => {
  it("keeps lure characters beside the driveway on every stage", () => {
    for (const stage of STAGES) {
      assert.equal(entranceLureClearsDriveway("left"), true, stage);
      assert.equal(entranceLureClearsDriveway("right"), true, stage);
      assert.ok(entranceLureX("left") < ROAD_X0, stage);
      assert.ok(entranceLureX("right") > ROAD_X0 + ROAD_W, stage);
      assert.ok(Math.abs(entranceLureX("left") - OUTER_LANE_LEFT_X) > ENTRANCE_LURE_CONTACT_DX, stage);
      assert.ok(Math.abs(entranceLureX("right") - OUTER_LANE_RIGHT_X) > ENTRANCE_LURE_CONTACT_DX, stage);
      assert.equal(entranceLureY(400) < 400, true, stage);
    }
  });

  it("lets a brush with the trap guy enter the store instead of restarting", () => {
    assert.equal(entranceLureRestartsStage(), false);
    assert.equal(lureContactEntersStore(20, 24), true);
    assert.equal(lureContactEntersStore(90, 10), false);
  });

  it("keeps road hazards out of store, dock, and side-highway entry lanes", () => {
    const stores = [
      { side: "left" as const, y: -140 },
      { side: "right" as const, y: 40 },
    ];
    assert.equal(storeEntryBlocksHazard(stores, 0, -140), true);
    assert.equal(storeEntryBlocksHazard(stores, 1, -140), false);
    assert.equal(storeEntryBlocksHazard(stores, 3, 40), true);
    assert.equal(storeEntryBlocksHazard(stores, 2, 40), false);
    assert.equal(storeEntryBlocksHazard(stores, 0, 80), false);
  });
});
