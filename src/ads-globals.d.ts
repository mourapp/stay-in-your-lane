interface AdBreakPlacementInfo {
  breakType?: string;
  breakName?: string;
  breakFormat?: string;
  breakStatus?: string;
}

interface AdBreakOptions {
  type: "start" | "pause" | "next" | "browse" | "reward" | "preroll";
  name?: string;
  beforeAd?: () => void;
  afterAd?: () => void;
  beforeReward?: (showAdFn: () => void) => void;
  adDismissed?: () => void;
  adViewed?: () => void;
  adBreakDone?: (placementInfo: AdBreakPlacementInfo) => void;
}

interface AdConfigOptions {
  preloadAdBreaks?: "on" | "off" | "auto";
  sound?: "on" | "off";
  onReady?: () => void;
}

interface CrazyGamesAdCallbacks {
  adStarted: () => void;
  adFinished: () => void;
  adError: (error: { code?: string; message?: string }) => void;
}

interface CrazyGamesSdk {
  environment?: "local" | "crazygames" | "disabled" | string;
  init: () => Promise<void>;
  game: {
    gameplayStart: () => void;
    gameplayStop: () => void;
  };
  ad: {
    requestAd: (type: "midgame" | "rewarded", callbacks: CrazyGamesAdCallbacks) => void;
  };
}

interface Window {
  adsbygoogle?: unknown[];
  adBreak?: (options: AdBreakOptions) => void;
  adConfig?: (options: AdConfigOptions) => void;
  CrazyGames?: {
    SDK?: CrazyGamesSdk;
  };
}

interface ImportMetaEnv {
  readonly VITE_ADSENSE_CLIENT_ID?: string;
  readonly VITE_PORTAL?: string;
}
