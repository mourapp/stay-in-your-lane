/**
 * Multi-platform ads for Stay In Your Lane.
 *
 * Priority:
 * 1. CrazyGames SDK v3 when the game is hosted on CrazyGames.
 * 2. Google AdSense H5 Games Ads when VITE_ADSENSE_CLIENT_ID is set.
 * 3. Demo Preview Mode otherwise, so local play and tests stay uninterrupted.
 *
 * Interstitial breaks wait at least 3 minutes. Watching a rewarded ad
 * restarts that same cooldown.
 */

import { createInterstitialGate, INTERSTITIAL_COOLDOWN_MS } from "./adCooldown.ts";

export type AdMode = "demo" | "live";
export type AdPlatform = "demo" | "adsense" | "crazygames";
export type InterstitialKind = "start" | "next";

export interface RewardedAdResult {
  rewarded: boolean;
  mode: AdMode;
  reason?: string;
}

export interface InterstitialAdResult {
  shown: boolean;
  mode: AdMode;
  platform: AdPlatform;
  reason?: string;
}

export interface AdPlaybackHooks {
  onDemoTick?: (secondsLeft: number) => void;
  onAdStart?: () => void;
  onAdEnd?: () => void;
}

const DEMO_SECONDS = 5;
const ADSENSE_SCRIPT_ID = "siyl-adsense-h5";
const CRAZY_SCRIPT_ID = "siyl-crazygames-sdk";
const CRAZY_SDK_SRC = "https://sdk.crazygames.com/crazygames-sdk-v3.js";
const AD_TIMEOUT_MS = 120000;

const interstitialGate = createInterstitialGate();

let initPromise: Promise<void> | null = null;
let liveReady = false;
let crazyReady = false;
let gameplayActive = false;

function clientId(): string {
  const raw = import.meta.env.VITE_ADSENSE_CLIENT_ID;
  return typeof raw === "string" ? raw.trim() : "";
}

function crazySdk(): CrazyGamesSdk | undefined {
  return typeof window === "undefined" ? undefined : window.CrazyGames?.SDK;
}

export function hostedOnCrazyGames(): boolean {
  if (typeof window === "undefined") return false;
  if (window.CrazyGames?.SDK) return true;
  const host = window.location.hostname;
  if (host.includes("crazygames.")) return true;
  return new URLSearchParams(window.location.search).has("crazygames");
}

export function adPlatform(): AdPlatform {
  if (crazyReady) return "crazygames";
  if (clientId()) return "adsense";
  return "demo";
}

export function adsAreLive(): boolean {
  return adPlatform() !== "demo";
}

export function adMode(): AdMode {
  return adsAreLive() ? "live" : "demo";
}

export function interstitialCooldownMs(): number {
  return INTERSTITIAL_COOLDOWN_MS;
}

export function interstitialBreakDue(now?: number): boolean {
  return interstitialGate.canShowInterstitial(now);
}

export function shouldOfferInterstitial(now?: number): boolean {
  return adsAreLive() && interstitialGate.canShowInterstitial(now);
}

export function noteRewardedAdWatched(now?: number): void {
  interstitialGate.markRewardedWatched(now);
}

function loadScript(id: string, src: string, attrs?: Record<string, string>): Promise<void> {
  return new Promise((resolve, reject) => {
    if (document.getElementById(id)) {
      resolve();
      return;
    }
    const script = document.createElement("script");
    script.id = id;
    script.async = true;
    script.src = src;
    if (attrs) {
      for (const [key, value] of Object.entries(attrs)) script.setAttribute(key, value);
    }
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(id + " failed to load"));
    document.head.appendChild(script);
  });
}

function loadAdSenseScript(id: string): Promise<void> {
  return loadScript(
    ADSENSE_SCRIPT_ID,
    "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" + encodeURIComponent(id),
    { crossorigin: "anonymous", "data-ad-client": id, "data-ad-frequency-hint": "180s" },
  );
}

async function initCrazyGames(): Promise<boolean> {
  if (!hostedOnCrazyGames()) return false;
  try {
    if (!crazySdk()) await loadScript(CRAZY_SCRIPT_ID, CRAZY_SDK_SRC);
    const sdk = crazySdk();
    if (!sdk) return false;
    await sdk.init();
    const env = sdk.environment ?? "";
    crazyReady = env === "crazygames" || env === "local";
    return crazyReady;
  } catch {
    crazyReady = false;
    return false;
  }
}

function configureAdSense(id: string): void {
  void loadAdSenseScript(id)
    .then(() => {
      const configure = () => {
        if (typeof window.adConfig === "function") {
          window.adConfig({
            preloadAdBreaks: "on",
            sound: "on",
            onReady: () => {
              liveReady = true;
            },
          });
        }
      };
      if (typeof window.adConfig === "function") configure();
      else window.setTimeout(configure, 400);
    })
    .catch(() => {
      liveReady = false;
    });
}

export function initAds(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const onCrazy = await initCrazyGames();
    if (onCrazy) return;
    const id = clientId();
    if (id) configureAdSense(id);
  })();
  return initPromise;
}

export function notifyGameplayStart(): void {
  if (!crazyReady) return;
  if (gameplayActive) return;
  try {
    crazySdk()?.game.gameplayStart();
    gameplayActive = true;
  } catch {
    gameplayActive = false;
  }
}

export function notifyGameplayStop(): void {
  if (!crazyReady) return;
  if (!gameplayActive) return;
  try {
    crazySdk()?.game.gameplayStop();
  } catch {
    // Portal SDK calls must never break the run.
  }
  gameplayActive = false;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

async function runDemoAd(hooks?: AdPlaybackHooks): Promise<RewardedAdResult> {
  for (let left = DEMO_SECONDS; left >= 1; left -= 1) {
    hooks?.onDemoTick?.(left);
    await wait(1000);
  }
  hooks?.onDemoTick?.(0);
  return { rewarded: true, mode: "demo" };
}

function finishOnce<T>(resolve: (value: T) => void): (value: T) => void {
  let settled = false;
  return (value: T) => {
    if (settled) return;
    settled = true;
    resolve(value);
  };
}

function runCrazyAd(kind: "midgame" | "rewarded", hooks?: AdPlaybackHooks): Promise<{ ok: boolean; reason?: string }> {
  return new Promise((resolve) => {
    const sdk = crazySdk();
    if (!sdk) {
      resolve({ ok: false, reason: "crazygames sdk unavailable" });
      return;
    }
    const finish = finishOnce(resolve);
    let started = false;
    const end = (ok: boolean, reason?: string) => {
      if (started) hooks?.onAdEnd?.();
      finish({ ok, reason });
    };
    try {
      sdk.ad.requestAd(kind, {
        adStarted: () => {
          started = true;
          hooks?.onAdStart?.();
        },
        adFinished: () => end(true),
        adError: (error) => end(false, error?.code || error?.message || "ad error"),
      });
    } catch (error) {
      end(false, error instanceof Error ? error.message : "ad error");
    }
    window.setTimeout(() => end(false, "timeout"), AD_TIMEOUT_MS);
  });
}

function runLiveRewarded(hooks?: AdPlaybackHooks): Promise<RewardedAdResult> {
  return new Promise((resolve) => {
    if (typeof window.adBreak !== "function") {
      resolve({
        rewarded: false,
        mode: "live",
        reason: liveReady ? "adBreak unavailable" : "ads not ready",
      });
      return;
    }

    const finish = finishOnce(resolve);
    let viewed = false;
    let started = false;
    window.adBreak({
      type: "reward",
      name: "escape-endless-highway",
      beforeReward: (showAdFn) => {
        showAdFn();
      },
      beforeAd: () => {
        started = true;
        hooks?.onAdStart?.();
      },
      afterAd: () => {
        if (started) hooks?.onAdEnd?.();
      },
      adViewed: () => {
        viewed = true;
      },
      adDismissed: () => {
        viewed = false;
      },
      adBreakDone: (info) => {
        const status = info?.breakStatus ?? "";
        const rewarded = viewed || status === "viewed";
        finish({
          rewarded,
          mode: "live",
          reason: rewarded ? undefined : status || "dismissed",
        });
      },
    });

    window.setTimeout(() => {
      finish({ rewarded: false, mode: "live", reason: "timeout" });
    }, AD_TIMEOUT_MS);
  });
}

function runAdSenseInterstitial(kind: InterstitialKind, name: string, hooks?: AdPlaybackHooks): Promise<InterstitialAdResult> {
  return new Promise((resolve) => {
    if (typeof window.adBreak !== "function") {
      resolve({
        shown: false,
        mode: "live",
        platform: "adsense",
        reason: liveReady ? "adBreak unavailable" : "ads not ready",
      });
      return;
    }
    const finish = finishOnce(resolve);
    let started = false;
    window.adBreak({
      type: kind,
      name,
      beforeAd: () => {
        started = true;
        hooks?.onAdStart?.();
      },
      afterAd: () => {
        if (started) hooks?.onAdEnd?.();
      },
      adBreakDone: (info) => {
        const status = info?.breakStatus ?? "";
        finish({
          shown: started || status === "viewed",
          mode: "live",
          platform: "adsense",
          reason: status || undefined,
        });
      },
    });
    window.setTimeout(() => {
      if (started) hooks?.onAdEnd?.();
      finish({ shown: started, mode: "live", platform: "adsense", reason: "timeout" });
    }, AD_TIMEOUT_MS);
  });
}

export async function showRewardedAd(hooks?: AdPlaybackHooks): Promise<RewardedAdResult> {
  await initAds();
  let result: RewardedAdResult;
  if (crazyReady) {
    const crazy = await runCrazyAd("rewarded", hooks);
    result = { rewarded: crazy.ok, mode: "live", reason: crazy.reason };
  } else if (!clientId()) {
    result = await runDemoAd(hooks);
  } else {
    result = await runLiveRewarded(hooks);
  }
  if (result.rewarded) noteRewardedAdWatched();
  return result;
}

export async function showInterstitialBreak(
  kind: InterstitialKind,
  name: string,
  hooks?: AdPlaybackHooks,
): Promise<InterstitialAdResult> {
  await initAds();
  const platform = adPlatform();
  if (platform === "demo") {
    return { shown: false, mode: "demo", platform, reason: "demo" };
  }
  if (!interstitialGate.canShowInterstitial()) {
    return { shown: false, mode: "live", platform, reason: "cooldown" };
  }

  interstitialGate.markInterstitialShown();
  notifyGameplayStop();

  if (platform === "crazygames") {
    const crazy = await runCrazyAd("midgame", hooks);
    return {
      shown: crazy.ok,
      mode: "live",
      platform,
      reason: crazy.reason,
    };
  }

  return runAdSenseInterstitial(kind, name, hooks);
}
