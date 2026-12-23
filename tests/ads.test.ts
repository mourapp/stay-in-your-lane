import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { INTERSTITIAL_COOLDOWN_MS, createInterstitialGate } from "../src/adCooldown.ts";

describe("Interstitial ad cooldown", () => {
  it("allows the first break, then waits 3 minutes before the next one", () => {
    const gate = createInterstitialGate();
    const start = 1_000_000;
    assert.equal(INTERSTITIAL_COOLDOWN_MS, 180_000);
    assert.equal(gate.canShowInterstitial(start), true);
    gate.markInterstitialShown(start);
    assert.equal(gate.canShowInterstitial(start + 179_999), false);
    assert.equal(gate.msUntilInterstitial(start + 60_000), 120_000);
    assert.equal(gate.canShowInterstitial(start + 180_000), true);
  });

  it("restarts the 3-minute cooldown after a rewarded ad", () => {
    const gate = createInterstitialGate();
    const start = 5_000_000;
    gate.markInterstitialShown(start);
    assert.equal(gate.canShowInterstitial(start + 180_000), true);

    const rewardedAt = start + 30_000;
    gate.markRewardedWatched(rewardedAt);
    assert.equal(gate.lastBreakAt(), rewardedAt);
    assert.equal(gate.canShowInterstitial(rewardedAt + 1_000), false);
    assert.equal(gate.canShowInterstitial(rewardedAt + 179_000), false);
    assert.equal(gate.canShowInterstitial(rewardedAt + 180_000), true);
  });
});
