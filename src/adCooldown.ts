/** Interstitial pacing shared by AdSense, CrazyGames, and tests. */

export const INTERSTITIAL_COOLDOWN_MS = 3 * 60 * 1000;

export interface InterstitialGate {
  canShowInterstitial: (now?: number) => boolean;
  msUntilInterstitial: (now?: number) => number;
  markInterstitialShown: (now?: number) => void;
  markRewardedWatched: (now?: number) => void;
  lastBreakAt: () => number;
}

export function createInterstitialGate(nowFn: () => number = () => Date.now()): InterstitialGate {
  let lastBreakAt = 0;

  const stamp = (now?: number) => (typeof now === "number" ? now : nowFn());

  return {
    canShowInterstitial(now) {
      const at = stamp(now);
      return lastBreakAt === 0 || at - lastBreakAt >= INTERSTITIAL_COOLDOWN_MS;
    },
    msUntilInterstitial(now) {
      const at = stamp(now);
      if (lastBreakAt === 0) return 0;
      return Math.max(0, INTERSTITIAL_COOLDOWN_MS - (at - lastBreakAt));
    },
    markInterstitialShown(now) {
      lastBreakAt = stamp(now);
    },
    markRewardedWatched(now) {
      // A rewarded view counts toward the same pacing window as an interstitial.
      lastBreakAt = stamp(now);
    },
    lastBreakAt() {
      return lastBreakAt;
    },
  };
}
