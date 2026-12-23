import {
  useState,
  useEffect,
  useRef,
  useCallback,
  type CSSProperties,
} from "react";
import {
  adsAreLive,
  initAds,
  notifyGameplayStart,
  notifyGameplayStop,
  shouldOfferInterstitial,
  showInterstitialBreak,
  showRewardedAd,
} from "../ads";
import { sponsoredStop } from "../sponsors";
import { loadRecords, recordRun, stageRank, type RunRecords } from "../storage";
import { shareRun } from "../share";
import {
  BANKRUPT_BANNER,
  BANKRUPT_CARD_SECONDS,
  BANKRUPT_SUBTITLE,
  ENDLESS_RESET_BANNER,
  MISTAKE_BANNER,
  WRONG_ROUTE_HEADLINE,
  WRONG_ROUTE_SECONDS,
  wrongRouteMessage,
  countdownBeatIndex,
  countdownFinished,
  countdownLabelAt,
  playCountdownBeep,
  shouldDeclareBankruptcy,
  shouldResetEndlessHighway,
  stageStartingPoints,
  unlockCountdownAudio,
} from "./countdown";
import {
  playStageFanfare,
  playWrongRouteChime,
  setMusicEnabled,
  setSoundtrackScene,
  startSoundtrack,
  pauseGameAudio,
  resumeGameAudio,
  stopSoundtrack,
  unlockGameAudio,
} from "./audio";
import {
  STAGE_CROSSING_SECONDS,
  drivewayBlocksPedestrian,
  oceanCastLooks,
  oceanSceneryWorldX,
  sidewalkCastForStage,
  sidewalkWorldX,
  stageCrossingBanner,
  ENDLESS_RAMP_CLEAR_Z,
  ENDLESS_SIDE_HIGHWAY_HALF_Z,
  SIGN_DRAW_Z_MAX,
  STORE_SPAWN_LEFT_Y,
  STORE_SPAWN_RIGHT_Y,
  endlessSideHighwayOuterX,
  entranceLureX,
  entranceLureY,
  isEndlessHighwayEntrance,
  lureContactEntersStore,
  luminousSignSize,
  storeEntryBlocksHazard,
  SIDE_STOP_APRON_HALF_Z,
  SIDE_STOP_BEACON,
  SIDE_STOP_CHEVRON_COUNT,
  SIDE_STOP_CURB,
  SIDE_STOP_DRIVE_HALF_Z,
  SIDE_STOP_GLOW,
  sideStopChevronPhase,
} from "./polish";
import {
  OUTCOME_CARD_SECONDS,
  OUTCOME_PAUSE_SECONDS,
  buildOutcomeCard,
  type OutcomeCard,
} from "./outcome";
import {
  LOW_LIFE_CALLOUT,
  isFamilyFeedStop,
  isLowLifePoints,
  lifeGateMessage,
  lifeHudLabel,
  lifeProgress,
  meetsLifeGate,
  stageLifeDrain,
  stageLifeTarget,
} from "./lifePoints";
import {
  FAMILY_CAUGHT_CALLOUT,
  FAMILY_START_GAP,
  familyCatchClosesGap,
  familyDrainPerSecond,
  familyHasCaughtUp,
  familyHasEscaped,
  familyHudLabel,
} from "./familyChase";
import { vehicleKindForStage, vehicleLabelForStage } from "./vehicles";
import { ESCAPE_CALLOUT, escapeSignName } from "./endlessEscape";
import {
  TOUCH_HINT_TEXT,
  classifyTouchEnd,
  dragLaneDelta,
  isTouchPhone,
  loadControlMode,
  markTouchHintSeen,
  saveControlMode,
  touchHintSeen,
  type ControlMode,
} from "./controls";

const THEME = {
  bg: { base: "#070B16", subtle: "#10182A" },
  text: { primary: "#F8FAFC", secondary: "#94A3B8", onPrimary: "#0F172A" },
  border: { default: "rgba(148,163,184,0.28)", strong: "rgba(253,224,71,0.35)" },
  fill: { primary: "#FACC15", secondary: "rgba(30,41,59,0.92)" },
} as const;

function storefrontName(name: string): string {
  return sponsoredStop(name)?.sponsorName?.trim() || name;
}

function storefrontTagline(name: string): string | undefined {
  const tag = sponsoredStop(name)?.tagline?.trim();
  return tag || undefined;
}

type RiderId = "male" | "female" | "neutral";
type GamePhase = "select" | "playing" | "shop" | "gameover" | "victory";
type StageMode = "kid" | "bridge" | "teen" | "ybridge" | "young" | "adult" | "yacht";
type CarTier = "beater" | "coupe" | "supercar";
type FrozenProp =
  | "balloons"
  | "lollipop"
  | "icecream"
  | "cash"
  | "controller"
  | "dumbbell"
  | "moneybag"
  | "dripbag"
  | "briefcase";
type GuideProp = "books" | "fuel" | "foodbag" | "notebook" | "dumbbell" | "card" | "boat" | "golf" | "health" | "buoy";

interface RescueSnapshot {
  stage: StageMode;
  stageTime: number;
  carTier: CarTier;
  health: number;
  kidsCount: number;
  rank: string;
  trusts: number;
  orbs: number;
  upgrades: Upgrades;
  yachtT: number;
  bossActive: boolean;
  bossT: number;
}

const SECOND_CHANCE_BUFFER = 50;

interface RiderConfig {
  id: RiderId;
  label: string;
  bikeName: string;
  shirt: string;
  bike: string;
  hair: string;
  car: string;
  accent: string;
  bike2: string;
  pants: string;
  sleeve: string;
  skin: string;
}

const RIDERS: readonly RiderConfig[] = [
  {
    id: "male",
    label: "Male",
    bikeName: "Metallic Teal BMX",
    shirt: "#16A394",
    sleeve: "#F1E4C3",
    bike: "#1FB8A8",
    bike2: "#F1E4C3",
    hair: "#14110F",
    car: "#13A89A",
    accent: "#1B8F85",
    pants: "#6B7340",
    skin: "#8A5A3C",
  },
  {
    id: "female",
    label: "Female",
    bikeName: "Coral & Gold BMX",
    shirt: "#E5654D",
    sleeve: "#F4E4C6",
    bike: "#EE8A63",
    bike2: "#F3C14B",
    hair: "#1A0F0B",
    car: "#13A89A",
    accent: "#F3B63F",
    pants: "#1B1D24",
    skin: "#7A4B32",
  },
  {
    id: "neutral",
    label: "Neutral",
    bikeName: "Matte Black & Cyan BMX",
    shirt: "#20242E",
    sleeve: "#1A1D26",
    bike: "#2A2F3A",
    bike2: "#38E0FF",
    hair: "#0F1117",
    car: "#13A89A",
    accent: "#38E0FF",
    pants: "#16181F",
    skin: "#C99A74",
  },
];

interface StoreDef {
  name: string;
  roof: string;
  wall: string;
  accent: string;
  points: number;
  visitMsg: string;
  conquered?: boolean;
  isShop?: "bike" | "car";
  frozenProp?: FrozenProp;
  frozenTag?: string;
  spawnsDistraction?: "friend" | "admirer" | "stroller";
  spawnsGuide?: GuideProp;
  endlessTitle?: string; // Young Adult covert trap: themed Endless Highway title
}

const LEFT_KID_STORES: readonly StoreDef[] = [
  { name: "GAS STATION", roof: "#D73038", wall: "#9E1F27", accent: "#3B82F6", points: 25, visitMsg: "FUELED UP! +25", spawnsGuide: "fuel" },
  { name: "LIBRARY", roof: "#228B58", wall: "#16603D", accent: "#F5C341", points: 150, visitMsg: "KNOWLEDGE IS KEY! +150", spawnsGuide: "books" },
  { name: "BIKE SHOP", roof: "#0284C7", wall: "#0C4A6E", accent: "#FDE047", points: 0, visitMsg: "BIKE SHOP!", isShop: "bike" },
  { name: "TOY STORE", roof: "#D946AF", wall: "#9B257D", accent: "#FACC15", points: -20, visitMsg: "DISTRACTED! -20", frozenProp: "balloons", frozenTag: "TOYS", spawnsDistraction: "friend" },
  { name: "VIDEO GAME STORE", roof: "#4F46E5", wall: "#312E9F", accent: "#22D3EE", points: -20, visitMsg: "DISTRACTED! -20", frozenProp: "controller", frozenTag: "GAMES", spawnsDistraction: "friend" },
  { name: "ENDLESS ARCADE", roof: "#4F46E5", wall: "#1E1B4B", accent: "#22D3EE", points: -25, visitMsg: "ENDLESS ARCADE LOOP! -25", frozenProp: "controller", frozenTag: "ARCADE", spawnsDistraction: "friend", endlessTitle: "ENDLESS HIGHWAY: VIDEO GAME LOOP" },
];

const RIGHT_KID_STORES: readonly StoreDef[] = [
  { name: "CANDY STORE", roof: "#EC4899", wall: "#AD2B6D", accent: "#FDE047", points: -20, visitMsg: "DISTRACTED! -20", frozenProp: "lollipop", frozenTag: "CANDY", spawnsDistraction: "friend" },
  { name: "ICE CREAM SHOP", roof: "#2DD4BF", wall: "#1B9488", accent: "#FB7185", points: -20, visitMsg: "DISTRACTED! -20", frozenProp: "icecream", frozenTag: "ICE CREAM", spawnsDistraction: "friend" },
  { name: "FAST FOOD", roof: "#EA580C", wall: "#AC3A0A", accent: "#FACC15", points: 25, visitMsg: "QUICK BITE! +25", spawnsGuide: "foodbag" },
  { name: "SCHOOL", roof: "#2563EB", wall: "#1D46A8", accent: "#F87171", points: 40, visitMsg: "STAYED SHARP! +40", spawnsGuide: "notebook" },
  { name: "CANDY STORE", roof: "#EC4899", wall: "#AD2B6D", accent: "#FDE047", points: -20, visitMsg: "DISTRACTED! -20", frozenProp: "lollipop", frozenTag: "CANDY" },
  { name: "NEVER-GROW-UP PLAYLAND", roof: "#D946AF", wall: "#9B257D", accent: "#FACC15", points: -25, visitMsg: "NEVER GROW UP! -25", frozenProp: "balloons", frozenTag: "PLAYLAND", spawnsDistraction: "friend", endlessTitle: "ENDLESS HIGHWAY: NEVER GROW UP" },
];

const LEFT_TEEN_STORES: readonly StoreDef[] = [
  { name: "CAR SHOP", roof: "#0284C7", wall: "#0C4A6E", accent: "#FDE047", points: 0, visitMsg: "CAR SHOP!", isShop: "car" },
  { name: "GYM", roof: "#9333EA", wall: "#581C87", accent: "#F472B6", points: 40, visitMsg: "FITNESS BOOST! +40", frozenProp: "dumbbell", frozenTag: "GYM", spawnsGuide: "dumbbell" },
  { name: "BANK", roof: "#B45309", wall: "#78350F", accent: "#FDE047", points: 50, visitMsg: "SAVED UP! +50", frozenProp: "moneybag", frozenTag: "BANK", spawnsGuide: "card" },
  { name: "DEAD-END 9-TO-5", roof: "#475569", wall: "#1E293B", accent: "#FB7185", points: -85, visitMsg: "DEAD-END 9-TO-5! -85", frozenProp: "briefcase", frozenTag: "9-TO-5" },
  { name: "TOY STORE", roof: "#6B21A8", wall: "#3B0764", accent: "#94A3B8", points: -20, visitMsg: "STUCK IN PAST! -20", conquered: true, frozenProp: "balloons", frozenTag: "TOYS" },
];

const RIGHT_TEEN_STORES: readonly StoreDef[] = [
  { name: "VIP STRIP CLUB", roof: "#DB2777", wall: "#831843", accent: "#38E0FF", points: -75, visitMsg: "VIP TRAP! -75", frozenProp: "cash", frozenTag: "VIP CLUB", spawnsDistraction: "admirer" },
  { name: "DRIP SHOP", roof: "#0284C7", wall: "#0C4A6E", accent: "#F472B6", points: -35, visitMsg: "OVERSPENT! -35", frozenProp: "dripbag", frozenTag: "DRIP", spawnsDistraction: "admirer" },
  { name: "CANDY STORE", roof: "#9D174D", wall: "#500724", accent: "#94A3B8", points: -20, visitMsg: "STUCK IN PAST! -20", conquered: true, frozenProp: "lollipop", frozenTag: "CANDY" },
  { name: "NIGHT LOUNGE", roof: "#4338CA", wall: "#1E1B4B", accent: "#FACC15", points: -50, visitMsg: "DISTRACTED! -50", frozenProp: "cash", frozenTag: "LOUNGE", spawnsDistraction: "stroller" },
  { name: "VIP STRIP CLUB", roof: "#DB2777", wall: "#831843", accent: "#38E0FF", points: -75, visitMsg: "VIP TRAP! -75", frozenProp: "cash", frozenTag: "VIP CLUB" },
  { name: "GROCERY MARKET", roof: "#16A34A", wall: "#14532D", accent: "#FDE047", points: 30, visitMsg: "NOURISHED! +30", spawnsGuide: "foodbag" },
];

const ST_CHURCH: StoreDef = { name: "MEGA-CHURCH", roof: "#6D28D9", wall: "#3B0764", accent: "#FDE68A", points: -90, visitMsg: "BLIND DOGMA! -90", frozenProp: "moneybag", frozenTag: "DOGMA", spawnsDistraction: "admirer", endlessTitle: "ENDLESS HIGHWAY: BLIND RELIGION" };
const ST_SPORTSBOOK: StoreDef = { name: "SPORTSBOOK", roof: "#15803D", wall: "#14532D", accent: "#FACC15", points: -85, visitMsg: "EASY WIN? -85", frozenProp: "cash", frozenTag: "BETS", spawnsDistraction: "friend", endlessTitle: "ENDLESS HIGHWAY: GAMBLING & BETTING" };
const ST_CRIME: StoreDef = { name: "FAST CASH ALLEY", roof: "#1F2937", wall: "#0B1220", accent: "#F87171", points: -100, visitMsg: "FAST CASH ALLEY! -100", frozenProp: "cash", frozenTag: "ALLEY", spawnsDistraction: "friend", endlessTitle: "ENDLESS HIGHWAY: STREET CRIME & PRISON" };
const ST_CLOUT: StoreDef = { name: "CLOUT STUDIO", roof: "#0EA5E9", wall: "#075985", accent: "#F472B6", points: -55, visitMsg: "CHASED CLOUT! -55 • SNAP OUT OF IT", spawnsDistraction: "friend" };
const ST_RICHES: StoreDef = { name: "GUARANTEED RICHES", roof: "#CA8A04", wall: "#713F12", accent: "#FDE047", points: -95, visitMsg: "SCAM GURU! -95 • LESSON LEARNED", spawnsDistraction: "friend" };

const LEFT_YOUNG: readonly StoreDef[] = [
  { name: "LIBRARY", roof: "#228B58", wall: "#16603D", accent: "#F5C341", points: 150, visitMsg: "KNOWLEDGE IS KEY! +150", spawnsGuide: "books" },
  { name: "DRUG CORNER SPOT", roof: "#334155", wall: "#1E293B", accent: "#A3E635", points: -90, visitMsg: "CORNER SPOT! -90", frozenProp: "cash", frozenTag: "CORNER", spawnsDistraction: "friend", endlessTitle: "ENDLESS HIGHWAY: DRUG USE" },
  { name: "BANK", roof: "#B45309", wall: "#78350F", accent: "#FDE047", points: 60, visitMsg: "SAVED UP! +60", frozenProp: "moneybag", frozenTag: "BANK", spawnsGuide: "card" },
  { name: "GOOD NEW JOB", roof: "#0E7490", wall: "#155E75", accent: "#34D399", points: -85, visitMsg: "NO-REWARD 9-TO-5! -85", frozenProp: "briefcase", frozenTag: "NEW JOB", spawnsGuide: "card", endlessTitle: "ENDLESS HIGHWAY: NO-REWARD 9-TO-5" },
  { name: "TRADE SCHOOL", roof: "#2563EB", wall: "#1D46A8", accent: "#F87171", points: 90, visitMsg: "SKILLS LEVELED UP! +90", spawnsGuide: "notebook" },
  ST_CHURCH,
  ST_SPORTSBOOK,
  ST_CLOUT,
];

const RIGHT_YOUNG: readonly StoreDef[] = [
  { name: "CLUB & LIQUOR", roof: "#DB2777", wall: "#831843", accent: "#38E0FF", points: -80, visitMsg: "CLUB NIGHT! -80", frozenProp: "cash", frozenTag: "CLUB", spawnsDistraction: "admirer", endlessTitle: "ENDLESS HIGHWAY: CLUB HOPPING" },
  { name: "GYM", roof: "#9333EA", wall: "#581C87", accent: "#F472B6", points: 50, visitMsg: "FITNESS BOOST! +50", frozenProp: "dumbbell", frozenTag: "GYM", spawnsGuide: "dumbbell" },
  { name: "DATING LOUNGE", roof: "#BE185D", wall: "#701A45", accent: "#FB7185", points: -60, visitMsg: "VIP ROMANCE! -60", frozenProp: "dripbag", frozenTag: "ROMANCE", spawnsDistraction: "admirer", endlessTitle: "ENDLESS HIGHWAY: POLYGAMOUS DATING" },
  { name: "BUSINESS MENTOR", roof: "#B45309", wall: "#78350F", accent: "#FDE047", points: 120, visitMsg: "MENTOR TIPS! +120", spawnsGuide: "card" },
  { name: "LIBRARY", roof: "#228B58", wall: "#16603D", accent: "#F5C341", points: 150, visitMsg: "KNOWLEDGE IS KEY! +150", spawnsGuide: "books" },
  ST_CRIME,
  ST_RICHES,
  { name: "BANK", roof: "#B45309", wall: "#78350F", accent: "#FDE047", points: 60, visitMsg: "SAVED UP! +60", frozenProp: "moneybag", frozenTag: "BANK", spawnsGuide: "card" },
];

const ST_CHARTER: StoreDef = { name: "CHARTER CLUB", roof: "#0E7490", wall: "#164E63", accent: "#FDE047", points: 220, visitMsg: "CHARTER CLUB & BOAT YARD! +220", spawnsGuide: "boat" };
const ST_GOLF: StoreDef = { name: "GOLF CLUB", roof: "#15803D", wall: "#14532D", accent: "#FDE047", points: 190, visitMsg: "GOLF & COUNTRY CLUB! +190 • HEALTH UP", spawnsGuide: "golf" };
const ST_BUSINESS: StoreDef = { name: "STARTING BUSINESSES", roof: "#B45309", wall: "#78350F", accent: "#34D399", points: 250, visitMsg: "BUSINESS LAUNCHED! +250", spawnsGuide: "card" };
const ST_COLLEGE: StoreDef = { name: "CHILDREN IN COLLEGE", roof: "#7C3AED", wall: "#4C1D95", accent: "#FDE047", points: 200, visitMsg: "CHILDREN IN COLLEGE! +200", spawnsGuide: "notebook" };
const ST_BACK: StoreDef = { name: "GOING BACK TO SCHOOL", roof: "#2563EB", wall: "#1D46A8", accent: "#F87171", points: 180, visitMsg: "BACK TO SCHOOL! +180", spawnsGuide: "notebook" };
const ST_WELLNESS: StoreDef = { name: "WELLNESS CLINIC", roof: "#0D9488", wall: "#115E59", accent: "#F87171", points: 120, visitMsg: "HEALTH & WELLNESS! +120 • HEALTH RESTORED", spawnsGuide: "health" };
const ST_AFFAIR: StoreDef = { name: "PENTHOUSE LOUNGE", roof: "#BE185D", wall: "#500724", accent: "#FB7185", points: -110, visitMsg: "EXTRAMARITAL AFFAIR! -110", frozenProp: "dripbag", frozenTag: "AFFAIR", spawnsDistraction: "admirer", endlessTitle: "ENDLESS HIGHWAY: AFFAIR & SCANDAL" };
const ST_FORECLOSE: StoreDef = { name: "FORECLOSURE SALE", roof: "#B91C1C", wall: "#450A0A", accent: "#FCA5A5", points: -140, visitMsg: "FORECLOSED! BANKRUPTCY! -140" };

const ST_FLEX: StoreDef = { name: "VIP LUXURY LEASE", roof: "#312E81", wall: "#1E1B4B", accent: "#FDE047", points: -150, visitMsg: "LIFESTYLE INFLATION! BOTTLE FLEX! -150", spawnsDistraction: "friend" };

const LEFT_ADULT: readonly StoreDef[] = [ST_CHARTER, ST_AFFAIR, ST_COLLEGE, ST_GOLF, ST_FORECLOSE, ST_WELLNESS, ST_BACK, ST_BUSINESS, ST_FLEX, ST_WELLNESS];
const RIGHT_ADULT: readonly StoreDef[] = [ST_BUSINESS, ST_GOLF, ST_WELLNESS, ST_CHARTER, ST_BACK, ST_AFFAIR, ST_FORECLOSE, ST_COLLEGE, ST_GOLF, ST_CHARTER];

// Stage 5: Ocean Retirement & Legacy — floating docks / island pull-ins
const ST_VAULT: StoreDef = { name: "FAMILY TRUST VAULT", roof: "#B45309", wall: "#78350F", accent: "#FDE047", points: 300, visitMsg: "GENERATIONAL WEALTH LOCKED IN! +300", spawnsGuide: "buoy" };
const ST_ESTATE: StoreDef = { name: "ESTATE & LONGEVITY", roof: "#0D9488", wall: "#115E59", accent: "#F87171", points: 260, visitMsg: "ESTATE PROTECTED • HEALTH RESTORED! +260", spawnsGuide: "buoy" };
const ST_SANCTUARY: StoreDef = { name: "RETIREMENT SANCTUARY", roof: "#0284C7", wall: "#075985", accent: "#A7F3D0", points: 240, visitMsg: "PEACE FOUND! +240 • HEALTH UP", spawnsGuide: "buoy" };
const ST_FOUNDATION: StoreDef = { name: "LEGACY FOUNDATION", roof: "#7C3AED", wall: "#4C1D95", accent: "#FDE047", points: 280, visitMsg: "SCHOLARSHIP FUND LAUNCHED! +280", spawnsGuide: "buoy" };
const ST_SCAMMER: StoreDef = { name: "SCAMMER DOCK", roof: "#DC2626", wall: "#7F1D1D", accent: "#FDE047", points: -120, visitMsg: "BAD INVESTMENT! -120", spawnsDistraction: "admirer", endlessTitle: "ENDLESS OCEAN: BAD INVESTMENTS" };
const ST_PONZI: StoreDef = { name: "PONZI PIER", roof: "#9F1239", wall: "#4C0519", accent: "#FDE047", points: -90, visitMsg: "PONZI SCHEME! -90", spawnsDistraction: "admirer", endlessTitle: "ENDLESS OCEAN: BAD INVESTMENTS" };
const LEFT_OCEAN: readonly StoreDef[] = [ST_VAULT, ST_ESTATE, ST_SCAMMER, ST_SANCTUARY, ST_FOUNDATION, ST_PONZI];
const RIGHT_OCEAN: readonly StoreDef[] = [ST_FOUNDATION, ST_SANCTUARY, ST_VAULT, ST_ESTATE, ST_SCAMMER, ST_PONZI];
const LOSING_OCEAN_L: readonly StoreDef[] = [ST_SCAMMER, ST_PONZI];
const LOSING_OCEAN_R: readonly StoreDef[] = [ST_PONZI, ST_SCAMMER];

const LOSING_LEFT: readonly StoreDef[] = LEFT_TEEN_STORES.filter((d) => d.points < 0);
const LOSING_RIGHT: readonly StoreDef[] = RIGHT_TEEN_STORES.filter((d) => d.points < 0);

interface StoreInstance {
  id: number;
  side: "left" | "right";
  y: number;
  def: StoreDef;
  visited: boolean;
  spawnedFrozen: boolean;
  spawnedMover: boolean;
  loopBack?: boolean; // covert Teenage-stage loop-back trap (no visual difference!)
  escapeExit?: boolean; // luminous merge-back ramp on the Endless Losing Highway
}

type ObstacleKind =
  | "friend"
  | "guide"
  | "frozen"
  | "admirer"
  | "stroller"
  | "pothole"
  | "cone"
  | "barricade"
  | "debt"
  | "scandal"
  | "takeover"
  | "foreclosure"
  | "divorce"
  | "burnout"
  | "prison"
  | "reef"
  | "scamyacht"
  | "squall"
  | "wave"
  | "orb"
  | "speedboat"
  | "chaser";

interface Obstacle {
  id: number;
  kind: ObstacleKind;
  lane: number;
  x: number;
  targetX: number;
  y: number;
  triggered: boolean;
  pushDir: -1 | 1;
  pointSide?: "left" | "right";
  frozenProp?: FrozenProp;
  frozenTag?: string;
  guideProp?: GuideProp;
  guideStoreSide?: "left" | "right";
  look?: string; // distinct distractor costume (gamer, lovegirl, vip, ...)
  kids?: number; // chaser: how many children trail the baby mama
  lureEntrance?: boolean; // curb-side trap/lure: never restarts, funnels into the store
  storeId?: number;
}

interface FloatingText {
  text: string;
  x: number;
  y: number;
  color: string;
  life: number;
  maxLife: number;
}

interface Upgrades {
  shockTires: boolean;
  turboSteer: boolean;
  bumperGuard: boolean;
}

interface GameEngine {
  stage: StageMode;
  carTier: CarTier;
  upgrades: Upgrades;
  lane: number;
  drivewayPhase: "none" | "entering" | "reveal" | "loopback";
  drivewayLoopBack: boolean;
  drivewayLoopKind: "restart" | "endless";
  trapCounter: number;
  losing: boolean;
  drainRate: number;
  drainAcc: number;
  teenForkActive: boolean;
  teenForkY: number;
  teenForkResolved: boolean;
  teenForkCorrect: 0 | 1 | 2;
  teenPreSpawned: boolean;
  drivewayPause: number;
  drivewayStoreName: string;
  drivewayPoints: number;
  drivewayMsg: string;
  drivewaySide: "left" | "right";
  outcomeCard: OutcomeCard | null;
  stageResetTimer: number;
  playerX: number;
  speedMult: number;
  scrollY: number;
  stageTime: number;
  lifePoints: number;
  hearts: number;
  loops: number;
  dodged: number;
  invuln: number;
  shake: number;
  transformTimer: number;
  bannerText: string;
  bannerColor: string;
  bannerTimer: number;
  forkActive: boolean;
  forkY: number;
  forkResolved: boolean;
  preForkSpawned: boolean;
  goalActive: boolean;
  goalY: number;
  stores: StoreInstance[];
  nextStoreId: number;
  storeCursor: number;
  storeDistAcc: number;
  obstacles: Obstacle[];
  nextObsId: number;
  hazardDistAcc: number;
  floats: FloatingText[];
  time: number;
  autoPlayCooldown: number;
  jumpTimer: number;
  jumpCooldown: number;
  jumpDur: number;
  kidsCount: number;
  chaserTimer: number;
  chaseAcc: number;
  debtTimer: number;
  debtAcc: number;
  losingTitle: string;
  rank: string;
  youngForkActive: boolean;
  youngForkY: number;
  youngForkResolved: boolean;
  youngPreSpawned: boolean;
  health: number;
  healthWarned: boolean;
  healthAcc: number;
  yachtT: number;
  bossActive: boolean;
  bossT: number;
  bossDist: number;
  bossHit: number;
  bossDefeat: number;
  orbs: number;
  trusts: number;
  countdownActive: boolean;
  countdownElapsed: number;
  countdownBanner: string;
  countdownAnnouncedBeat: number;
  countdownSubtitle: string;
  losingElapsed: number;
  bankruptHold: boolean;
  wrongRouteHold: boolean;
  wrongRouteTimer: number;
  wrongRouteTrapName: string;
  wrongRouteOcean: boolean;
  stageBannerText: string;
  stageBannerTimer: number;
  lifeDrainAcc: number;
  lifeGateHold: boolean;
  familyGap: number;
  familyCaught: boolean;
  familyDrainAcc: number;
  drivewayEscape: boolean;
}

const LOOPBACK_TEEN: ReadonlySet<string> = new Set([
  "TOY STORE",
  "CANDY STORE",
  "VIP STRIP CLUB",
  "NIGHT LOUNGE",
  "DRIP SHOP",
  "DEAD-END 9-TO-5",
]);
const LOOPBACK_DURATION = 1.8;
const JUMP_DURATION = 0.6;
const JUMP_COOLDOWN = 0.25;
const JUMP_HEIGHT = 120;

const CW = 720; // logical 9:16 canvas (drawn at 540 x 960 internal pixels)
const CH = 1280;
const LOGIC_H = 580; // gameplay-space height used by the engine for cleanup
const ROAD_X0 = 240;
const ROAD_W = 480;
const LANE_W = ROAD_W / 4;
const PLAYER_Y = 460;
const KID_DURATION = 19.5;
const BRIDGE_DURATION = 5.5;
const TEEN_DURATION = 20.0;
const YBRIDGE_DURATION = 5.5;
const YOUNG_DURATION = 30.0;
const ADULT_DURATION = 34.0;
const OCEAN_DURATION = 30.0;

function isGroundHazard(k: ObstacleKind): boolean {
  return k === "pothole" || k === "cone" || k === "barricade" || k === "debt" || isAdultHazard(k);
}
// Hazards that cost points (and sometimes Health) but never restart the stage
function isAdultHazard(k: ObstacleKind): boolean {
  return k === "scandal" || k === "takeover" || k === "foreclosure" || k === "divorce" || k === "burnout" || k === "prison" || k === "reef" || k === "scamyacht" || k === "squall" || k === "wave";
}
const ADULT_HEALTH_HIT: Record<string, number> = { scandal: 28, takeover: 14, foreclosure: 12, divorce: 18, burnout: 42, reef: 8, scamyacht: 10, squall: 24, wave: 10 };
function legacyRankFor(pts: number): string {
  return pts >= 6500 ? "Legacy Immortal" : pts >= 5000 ? "Dynasty Builder" : pts >= 3500 ? "Legacy Keeper" : "Comfortable Retiree";
}
// Health restored (+) or lost (-) when pulling into these Full-Grown Adult stops
const HEALTH_CHANGE: Record<string, number> = { "WELLNESS CLINIC": 60, "GOLF CLUB": 35, "FORECLOSURE SALE": -12, "ESTATE & LONGEVITY": 60, "RETIREMENT SANCTUARY": 40 };
function hitLabel(k: ObstacleKind): string {
  return k === "barricade" ? "BARRICADE! -"
    : k === "debt" ? "CREDIT CARD DEBT! -"
    : k === "scandal" ? "SCANDAL! PAPARAZZI! -"
    : k === "takeover" ? "AGGRESSIVE TAKEOVER! -"
    : k === "foreclosure" ? "FORECLOSURE! BANKRUPTCY! -"
    : k === "divorce" ? "DIVORCE! ASSETS SPLIT! -"
    : k === "burnout" ? "24/7 HUSTLE BURNOUT! -"
    : k === "prison" ? "PRISON DETOUR! -"
    : k === "reef" ? "PROBATE REEF! -"
    : k === "scamyacht" ? "SCAMMER YACHT! BAD ADVICE! -"
    : k === "squall" ? "ISOLATION STORM! -"
    : k === "wave" ? "WAVE BLAST! -"
    : "CONE HIT! -";
}

function stageDuration(stage: StageMode): number {
  return stage === "kid"
    ? KID_DURATION
    : stage === "bridge"
    ? BRIDGE_DURATION
    : stage === "teen"
    ? TEEN_DURATION
    : stage === "ybridge"
    ? YBRIDGE_DURATION
    : stage === "young"
    ? YOUNG_DURATION
    : stage === "yacht"
    ? OCEAN_DURATION
    : ADULT_DURATION;
}

function stageName(stage: StageMode): string {
  return stage === "kid"
    ? "Adolescent Highway"
    : stage === "bridge"
    ? "Teenage Suspension Bridge"
    : stage === "teen"
    ? "Teenage City"
    : stage === "ybridge"
    ? "Young Adulthood Bridge"
    : stage === "young"
    ? "Young Adult City"
    : stage === "yacht"
    ? "Retirement Yacht"
    : "Full-Grown Adult";
}

// Test speed presets: Test Slow (default) is the base; Normal = previous build speed; Fast = original speed
// PROGRESSIVE DIFFICULTY: every stage opens calm & slow and ramps up; later stages ramp a bit more.
const STAGE_ORDER: StageMode[] = ["kid", "bridge", "teen", "ybridge", "young", "adult", "yacht"];
function stageWithin(eng: GameEngine): number {
  if (eng.losing) return 0.75;
  if (eng.stage === "yacht" && eng.bossActive) return 1;
  const w = eng.stageTime / (stageDuration(eng.stage) * 0.85);
  return Math.max(0, Math.min(1, w));
}
function rampSpeedFactor(eng: GameEngine): number {
  const w = stageWithin(eng);
  const ease = w * w * (3 - 2 * w);
  const idx = Math.max(0, STAGE_ORDER.indexOf(eng.stage));
  return (0.72 + 0.36 * ease) * (1 + 0.03 * idx);
}
function rampHazardFactor(eng: GameEngine): number {
  if (eng.losing) return 1;
  const w = stageWithin(eng);
  const idx = Math.max(0, STAGE_ORDER.indexOf(eng.stage));
  return (2.0 - 1.05 * w) * (1 - 0.035 * idx);
}
function baseSpeedFor(eng: GameEngine): number {
  const raw =
    eng.stage === "kid"
      ? 148
      : eng.stage === "yacht"
      ? 185
      : eng.stage === "bridge" || eng.stage === "ybridge"
      ? 199
      : eng.carTier === "supercar"
      ? 239
      : eng.carTier === "coupe"
      ? 214
      : 181;
  return raw * rampSpeedFactor(eng);
}

function rankFor(pts: number): string {
  if (pts >= 1400) return "Legacy Builder";
  if (pts >= 900) return "Respected Leader";
  if (pts >= 500) return "Established Adult";
  return "Rising Adult";
}

const ENDLESS_TITLES: Record<string, string> = {
  "DRUG CORNER SPOT": "ENDLESS HIGHWAY: DRUG USE",
  "CLUB & LIQUOR": "ENDLESS HIGHWAY: CLUB HOPPING",
  "DATING LOUNGE": "ENDLESS HIGHWAY: POLYGAMOUS DATING",
  "GOOD NEW JOB": "ENDLESS HIGHWAY: NO-REWARD 9-TO-5",
  "YOUNG FORK DECOY": "ENDLESS HIGHWAY: FLASHY SHORTCUT",
  "PENTHOUSE LOUNGE": "ENDLESS HIGHWAY: AFFAIR & SCANDAL",
  "CROSSROADS DECOY": "ENDLESS HIGHWAY: SCANDAL & RUIN",
  "MEGA-CHURCH": "ENDLESS HIGHWAY: BLIND RELIGION",
  "SPORTSBOOK": "ENDLESS HIGHWAY: GAMBLING & BETTING",
  "FAST CASH ALLEY": "ENDLESS HIGHWAY: STREET CRIME & PRISON",
  "SCAMMER DOCK": "ENDLESS OCEAN: BAD INVESTMENTS",
  "PONZI PIER": "ENDLESS OCEAN: BAD INVESTMENTS",
  "ENDLESS ARCADE": "ENDLESS HIGHWAY: VIDEO GAME LOOP",
  "NEVER-GROW-UP PLAYLAND": "ENDLESS HIGHWAY: NEVER GROW UP",
};

// Pull-in zone for store driveways: generous so LEFT / RIGHT from the outer lane never misses a store
function findPullInStore(eng: GameEngine, side: "left" | "right"): StoreInstance | undefined {
  const c = eng.stores.filter((s) => s.side === side && s.y > PLAYER_Y - 400 && s.y < PLAYER_Y + 190);
  if (c.length === 0) return undefined;
  c.sort((a, b) => Number(a.visited) - Number(b.visited) || Math.abs(a.y - PLAYER_Y) - Math.abs(b.y - PLAYER_Y));
  return c[0];
}

function startStorePullIn(eng: GameEngine, store: StoreInstance, autoPlay: boolean): boolean {
  if (store.visited || store.def.isShop) return false;
  if (store.loopBack && autoPlay) return false;
  store.visited = true;
  eng.lane = store.side === "left" ? -1 : 4;
  eng.drivewayPhase = "entering";
  eng.drivewayPause = OUTCOME_PAUSE_SECONDS;
  eng.drivewayStoreName = store.def.name;
  eng.drivewayPoints = store.def.points;
  eng.drivewayMsg = store.def.visitMsg + (storefrontTagline(store.def.name) ? " • " + storefrontTagline(store.def.name) : "");
  eng.drivewayLoopBack = !!store.loopBack && !eng.losing && !autoPlay;
  eng.drivewayEscape = !!store.escapeExit && eng.losing;
  eng.drivewaySide = store.side;
  eng.outcomeCard = null;
  eng.bannerText = eng.drivewayEscape
    ? "MERGING BACK TO YOUR LANE..."
    : eng.drivewayLoopBack && isEndlessHighwayEntrance(eng.stage, store.loopBack)
      ? eng.stage === "yacht"
        ? "STEERING INTO THE SIDE CHANNEL..."
        : "STEERING ONTO THE SIDE HIGHWAY..."
      : "PULLING INTO " + storefrontName(store.def.name) + "...";
  eng.bannerColor = "#38E0FF";
  eng.bannerTimer = 1.0;
  return true;
}

function findStoreForLure(eng: GameEngine, obs: Obstacle): StoreInstance | undefined {
  if (obs.storeId !== undefined) {
    const owned = eng.stores.find((s) => s.id === obs.storeId);
    if (owned) return owned;
  }
  const side = obs.guideStoreSide ?? obs.pointSide ?? "left";
  const nearby = eng.stores.filter((s) => s.side === side && Math.abs(s.y - obs.y) < 180);
  nearby.sort((a, b) => Number(a.visited) - Number(b.visited) || Math.abs(a.y - obs.y) - Math.abs(b.y - obs.y));
  return nearby[0];
}

// 3D Chase Camera constants
const HORIZON_Y = 500;
const GROUND_Y = 1120;
const FOCAL = 250;
const Z_MAX = SIGN_DRAW_Z_MAX;
const ROAD_HALF_3D = 300; // 4 lanes of 150px at z=0

function laneCenter(lane: number): number {
  if (lane < 0) return ROAD_X0 - 46;
  if (lane > 3) return ROAD_X0 + ROAD_W + 46;
  return ROAD_X0 + lane * LANE_W + LANE_W / 2;
}

// Convert top-down canvas x (240..720) to 3D worldX (-300..+300)
function toWorldX(topX: number): number {
  return ((topX - (ROAD_X0 + ROAD_W / 2)) / (ROAD_W / 2)) * ROAD_HALF_3D;
}

// Convert top-down y to 3D forward depth z (0 at player, >0 ahead toward horizon)
function toWorldZ(topY: number): number {
  return (PLAYER_Y - topY) * 2.25;
}

function project3D(
  worldX: number,
  worldYUp: number,
  z: number,
  camX: number,
  shakeX: number
): { sx: number; sy: number; scale: number } {
  const clampedZ = Math.max(-110, z);
  const scale = FOCAL / (FOCAL + clampedZ);
  const sx = CW / 2 + (worldX - camX) * scale + shakeX;
  const sy = HORIZON_Y + (GROUND_Y - HORIZON_Y - worldYUp) * scale;
  return { sx, sy, scale };
}

function tierFromPoints(pts: number): CarTier {
  if (pts >= 250) return "supercar";
  if (pts >= 100) return "coupe";
  return "beater";
}

function tierLabel(stage: StageMode, _tier: CarTier): string {
  return vehicleLabelForStage(stage);
}

function escapeStoreDef(index: number, stage: StageMode): StoreDef {
  const name = escapeSignName(index, stage);
  return {
    name,
    roof: "#047857",
    wall: "#064E3B",
    accent: "#6EE7B7",
    points: 0,
    visitMsg: ESCAPE_CALLOUT,
  };
}

function holdLifeGate(eng: GameEngine): boolean {
  if (meetsLifeGate(eng.stage, eng.lifePoints)) {
    eng.lifeGateHold = false;
    return false;
  }
  eng.lifeGateHold = true;
  eng.stageTime = Math.min(eng.stageTime, stageDuration(eng.stage));
  eng.bannerText = lifeGateMessage(eng.stage);
  eng.bannerColor = "#FB7185";
  eng.bannerTimer = Math.max(eng.bannerTimer, 2.4);
  return true;
}

function updateFamilyChase(eng: GameEngine, dt: number, lingering: boolean): void {
  if (eng.kidsCount <= 0) {
    eng.familyCaught = false;
    return;
  }
  const moving = eng.speedMult >= 0.62 && eng.drivewayPhase === "none" && !lingering;
  eng.familyGap = familyCatchClosesGap({
    gap: eng.familyGap,
    moving,
    lingering: lingering || eng.drivewayPhase !== "none" || eng.speedMult < 0.62,
    dt,
  });
  if (familyHasCaughtUp(eng.familyGap)) {
    if (!eng.familyCaught) {
      eng.bannerText = FAMILY_CAUGHT_CALLOUT;
      eng.bannerColor = "#FB7185";
      eng.bannerTimer = 2.6;
    }
    eng.familyCaught = true;
  } else if (eng.familyCaught && familyHasEscaped(eng.familyGap, moving, lingering)) {
    eng.familyCaught = false;
  }
  if (eng.familyCaught) {
    eng.familyDrainAcc += familyDrainPerSecond(eng.kidsCount) * dt;
    const whole = Math.floor(eng.familyDrainAcc);
    if (whole > 0) {
      eng.familyDrainAcc -= whole;
      eng.lifePoints = Math.max(0, eng.lifePoints - whole);
    }
  }
}

function feedFamilyChase(eng: GameEngine): void {
  if (eng.kidsCount <= 0) return;
  eng.familyGap = FAMILY_START_GAP;
  eng.familyCaught = false;
  eng.familyDrainAcc = 0;
}

function restoreFromEndless(eng: GameEngine, snap: RescueSnapshot | null): void {
  if (snap) {
    eng.stage = snap.stage;
    eng.stageTime = snap.stageTime;
    eng.carTier = snap.carTier;
    eng.health = snap.health;
    eng.kidsCount = snap.kidsCount;
    eng.rank = snap.rank;
    eng.trusts = snap.trusts;
    eng.orbs = snap.orbs;
    eng.upgrades = { ...snap.upgrades };
    eng.yachtT = snap.yachtT;
    eng.bossActive = snap.bossActive;
    eng.bossT = snap.bossT;
  }
  eng.losing = false;
  eng.losingElapsed = 0;
  eng.stores = [];
  eng.obstacles = [];
  eng.storeCursor = 0;
  eng.storeDistAcc = 175;
  eng.hazardDistAcc = 0;
  eng.drivewayPhase = "none";
  eng.drivewayPause = 0;
  eng.drivewayLoopBack = false;
  eng.drivewayEscape = false;
  eng.outcomeCard = null;
  eng.lane = 1;
  eng.playerX = laneCenter(1);
  eng.invuln = 1.2;
  eng.bannerText = ESCAPE_CALLOUT;
  eng.bannerColor = "#4ADE80";
  eng.bannerTimer = 2.8;
  eng.floats.push({
    text: ESCAPE_CALLOUT,
    x: CW / 2,
    y: 345,
    color: "#4ADE80",
    life: 1.8,
    maxLife: 1.8,
  });
}

function makeFreshEngine(startStage: StageMode = "kid", startPts?: number): GameEngine {
  const pts =
    startPts !== undefined
      ? startPts
      : startStage === "kid"
      ? 100
      : startStage === "young"
      ? 320
      : startStage === "adult"
      ? 620
      : startStage === "yacht"
      ? 3200
      : 180;
  return {
    stage: startStage,
    carTier: tierFromPoints(pts),
    upgrades: { shockTires: false, turboSteer: false, bumperGuard: false },
    lane: 1,
    drivewayPhase: "none",
    drivewayPause: 0,
    drivewayStoreName: "",
    drivewayPoints: 0,
    drivewayMsg: "",
    drivewaySide: "left",
    outcomeCard: null,
    drivewayLoopBack: false,
    drivewayLoopKind: "restart",
    losing: false,
    drainRate: 4,
    drainAcc: 0,
    teenForkActive: false,
    teenForkY: -260,
    teenForkResolved: false,
    teenForkCorrect: Math.floor(Math.random() * 3) as 0 | 1 | 2,
    teenPreSpawned: false,
    trapCounter: Math.random() < 0.5 ? 0 : 1,
    stageResetTimer: 0,
    playerX: laneCenter(1),
    speedMult: 1.0,
    scrollY: 0,
    stageTime: 0,
    lifePoints: pts,
    hearts: 3,
    loops: 0,
    dodged: 0,
    invuln: 0,
    shake: 0,
    transformTimer: startStage === "bridge" ? 1.2 : 0,
    bannerText:
      startStage === "kid"
        ? "KID STAGE • VISIT BIKE SHOP OR WISE DRIVEWAYS TO BUILD LIFE POINTS!"
        : startStage === "young"
        ? "YOUNG ADULT CITY • WATCH FOR DEBT & THE FAMILY CHASE — SOME STOPS ARE TRAPS!"
        : startStage === "yacht"
        ? "STAGE 5 • OCEAN RETIREMENT & LEGACY — PULL INTO DOCKS FOR LEGACY REWARDS!"
        : startStage === "adult"
        ? "FULL-GROWN ADULT • COASTAL BOULEVARD — PULL INTO REWARDS & WATCH YOUR HEALTH!"
        : "CROSSING BRIDGE TO TEENAGE CITY • VEHICLE: " + tierLabel("bridge", tierFromPoints(pts)).toUpperCase(),
    bannerColor: startStage === "kid" ? "#FACC15" : startStage === "young" ? "#F472B6" : startStage === "adult" ? "#FDE047" : "#38E0FF",
    bannerTimer: 3.4,
    forkActive: false,
    forkY: -260,
    forkResolved: false,
    preForkSpawned: false,
    goalActive: false,
    goalY: -180,
    stores: [],
    nextStoreId: 1,
    storeCursor: 0,
    storeDistAcc: 185,
    obstacles: [],
    nextObsId: 1,
    hazardDistAcc: 0,
    floats: [],
    time: 0,
    autoPlayCooldown: 0,
    jumpTimer: 0,
    jumpCooldown: 0,
    jumpDur: JUMP_DURATION,
    kidsCount: startStage === "young" || startStage === "adult" || startStage === "yacht" ? 1 : 0,
    chaserTimer: 2.5,
    chaseAcc: 0,
    debtTimer: 0,
    debtAcc: 0,
    losingTitle: "ENDLESS LOSING PATH",
    rank: rankFor(pts),
    youngForkActive: false,
    youngForkY: -260,
    youngForkResolved: false,
    youngPreSpawned: false,
    health: 100,
    healthWarned: false,
    healthAcc: 0,
    yachtT: startStage === "yacht" ? 7 : 0,
    bossActive: false,
    bossT: 0,
    bossDist: 0,
    bossHit: 0,
    bossDefeat: 0,
    orbs: 0,
    trusts: 0,
    countdownActive: false,
    countdownElapsed: 0,
    countdownBanner: "",
    countdownAnnouncedBeat: -1,
    countdownSubtitle: "",
    losingElapsed: 0,
    bankruptHold: false,
    wrongRouteHold: false,
    wrongRouteTimer: 0,
    wrongRouteTrapName: "",
    wrongRouteOcean: false,
    stageBannerText: "",
    stageBannerTimer: 0,
    lifeDrainAcc: 0,
    lifeGateHold: false,
    familyGap: FAMILY_START_GAP,
    familyCaught: false,
    familyDrainAcc: 0,
    drivewayEscape: false,
  };
}

function armStageCrossing(eng: GameEngine, stage: StageMode, soundOn: boolean): void {
  const text = stageCrossingBanner(stage);
  if (!text) return;
  eng.stageBannerText = text;
  eng.stageBannerTimer = STAGE_CROSSING_SECONDS;
  playStageFanfare(soundOn);
}

function armCountdown(eng: GameEngine, banner = "", subtitle = ""): void {
  eng.countdownActive = true;
  eng.countdownElapsed = 0;
  eng.countdownBanner = banner;
  eng.countdownSubtitle = subtitle;
  eng.countdownAnnouncedBeat = -1;
  eng.bankruptHold = false;
  eng.wrongRouteHold = false;
  eng.wrongRouteTimer = 0;
  eng.stageResetTimer = 0;
  eng.jumpTimer = 0;
  eng.jumpCooldown = 0;
  eng.lane = Math.max(0, Math.min(3, eng.lane < 0 || eng.lane > 3 ? 1 : eng.lane));
  if (eng.lane !== 1) {
    eng.lane = 1;
  }
  eng.playerX = laneCenter(1);
}

function sendToStageStartingLine(eng: GameEngine): void {
  eng.stageTime = 0;
  eng.speedMult = 1.0;
  eng.lane = 1;
  eng.playerX = laneCenter(1);
  eng.obstacles = [];
  eng.stores = [];
  eng.storeCursor = 0;
  eng.storeDistAcc = 185;
  eng.hazardDistAcc = 0;
  eng.forkActive = false;
  eng.preForkSpawned = false;
  eng.goalActive = false;
  eng.teenForkActive = false;
  eng.teenPreSpawned = false;
  eng.youngForkActive = false;
  eng.youngPreSpawned = false;
  eng.chaserTimer = 3;
  eng.jumpTimer = 0;
  eng.jumpCooldown = 0;
  eng.invuln = 1.2;
  eng.drivewayPhase = "none";
  eng.drivewayPause = 0;
  eng.drivewayLoopBack = false;
  eng.outcomeCard = null;
  eng.stageResetTimer = 0;
  eng.losingElapsed = 0;
  eng.lifeDrainAcc = 0;
  eng.lifeGateHold = false;
  eng.familyCaught = false;
  eng.familyGap = FAMILY_START_GAP;
  eng.familyDrainAcc = 0;
  eng.drivewayEscape = false;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawLuminousMarquee(
  ctx: CanvasRenderingContext2D,
  label: string,
  cx: number,
  cy: number,
  scale: number,
  accent: string,
  subtitle?: string,
  side?: -1 | 1
) {
  const text = label.trim() || "STOP";
  const size = luminousSignSize(scale, text);
  const w = Math.min(side ? 300 : 340, size.w);
  const h = subtitle ? size.h + 16 : size.h;
  let x = cx;
  if (side === -1) x = Math.min(x, CW * 0.5 - w / 2 - 10);
  if (side === 1) x = Math.max(x, CW * 0.5 + w / 2 + 10);
  x = Math.max(w / 2 + 8, Math.min(CW - w / 2 - 8, x));
  const y = Math.max(h / 2 + 96, Math.min(CH - 180, cy));
  const glow = accent || "#FDE047";
  ctx.save();
  ctx.shadowColor = glow;
  ctx.shadowBlur = 28;
  ctx.fillStyle = "#070B16";
  ctx.strokeStyle = glow;
  ctx.lineWidth = Math.max(3.4, 5.4 * Math.max(scale, 0.7));
  drawRoundedRect(ctx, x - w / 2, y - h / 2, w, h, 12);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 16;
  ctx.fillStyle = "#FFF7CC";
  ctx.font = "900 " + size.font + "px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, subtitle ? y - 8 : y, w * 0.92);
  if (subtitle) {
    ctx.shadowColor = "#67E8F9";
    ctx.fillStyle = "#67E8F9";
    ctx.font = "800 " + Math.max(12, Math.floor(size.font * 0.48)) + "px system-ui, sans-serif";
    ctx.fillText(subtitle, x, y + size.font * 0.55, w * 0.9);
  }
  ctx.restore();
}

function drawGlowingLaneEdge(
  ctx: CanvasRenderingContext2D,
  a: { sx: number; sy: number },
  b: { sx: number; sy: number },
  color: string,
  width: number
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 16;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(a.sx, a.sy);
  ctx.lineTo(b.sx, b.sy);
  ctx.stroke();
  ctx.restore();
}

function drawAnimatedEntryChevrons(
  ctx: CanvasRenderingContext2D,
  side: -1 | 1,
  innerX: number,
  outerX: number,
  z: number,
  camX: number,
  shakeX: number,
  color: string
) {
  const now = performance.now();
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (let k = 0; k < SIDE_STOP_CHEVRON_COUNT; k++) {
    const t = (k + 0.35) / SIDE_STOP_CHEVRON_COUNT;
    const cx0 = innerX + (outerX - innerX) * t;
    const pulse = sideStopChevronPhase(now, k);
    const tip = project3D(cx0 + side * 16, 0, z, camX, shakeX);
    const w1 = project3D(cx0, 0, z - 38, camX, shakeX);
    const w2 = project3D(cx0, 0, z + 38, camX, shakeX);
    ctx.globalAlpha = 0.55 + pulse * 0.45;
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 10 + pulse * 14;
    ctx.lineWidth = Math.max(3.2, 8.5 * tip.scale);
    ctx.beginPath();
    ctx.moveTo(w1.sx, w1.sy);
    ctx.lineTo(tip.sx, tip.sy);
    ctx.lineTo(w2.sx, w2.sy);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSideStopBeacon(
  ctx: CanvasRenderingContext2D,
  side: -1 | 1,
  z: number,
  camX: number,
  shakeX: number,
  accent: string
) {
  const mouth = project3D(side * (ROAD_HALF_3D + 18), 0, z, camX, shakeX);
  if (mouth.scale < 0.04) return;
  const pulse = 0.65 + 0.35 * Math.sin(performance.now() / 220);
  ctx.save();
  ctx.globalAlpha = 0.28 + pulse * 0.22;
  ctx.fillStyle = accent || SIDE_STOP_BEACON;
  ctx.shadowColor = SIDE_STOP_GLOW;
  ctx.shadowBlur = 22;
  ctx.beginPath();
  ctx.ellipse(mouth.sx, mouth.sy, Math.max(18, 54 * mouth.scale), Math.max(8, 18 * mouth.scale), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFarSideStopCue(
  ctx: CanvasRenderingContext2D,
  side: -1 | 1,
  z: number,
  camX: number,
  shakeX: number,
  accent: string
) {
  const mouth = project3D(side * ROAD_HALF_3D, 0, z, camX, shakeX);
  if (mouth.scale >= 0.28 || mouth.scale < 0.03) return;
  const pulse = sideStopChevronPhase(performance.now(), 1);
  const s = Math.max(16, 22 + (0.28 - mouth.scale) * 40);
  const x = Math.max(18, Math.min(CW - 18, mouth.sx + side * (8 + s * 0.55)));
  const y = mouth.sy;
  ctx.save();
  ctx.globalAlpha = 0.78 + pulse * 0.22;
  ctx.shadowColor = SIDE_STOP_GLOW;
  ctx.shadowBlur = 16 + pulse * 10;
  ctx.fillStyle = accent || SIDE_STOP_GLOW;
  ctx.beginPath();
  ctx.moveTo(x + side * s, y);
  ctx.lineTo(x - side * s * 0.28, y - s * 0.72);
  ctx.lineTo(x + side * s * 0.08, y);
  ctx.lineTo(x - side * s * 0.28, y + s * 0.72);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = SIDE_STOP_CURB;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.restore();
}

// --- 3D CHASE CAMERA RENDERING HELPERS ---


// --- GOLDEN-HOUR LIFELIKE RENDERING HELPERS ---
function hash01(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function hexToRgb(hex: string): [number, number, number] {
  if (hex.startsWith("rgb")) {
    const m = hex.match(/[\d.]+/g) ?? ["0", "0", "0"];
    return [Number(m[0]), Number(m[1]), Number(m[2])];
  }
  const h = hex.replace("#", "");
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function mixHex(a: string, b: string, t: number): string {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return "rgb(" + r + "," + g + "," + bl + ")";
}

function fillEll(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  fill: string
) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function quadPath(
  ctx: CanvasRenderingContext2D,
  a: { sx: number; sy: number },
  b: { sx: number; sy: number },
  c: { sx: number; sy: number },
  d: { sx: number; sy: number }
) {
  ctx.beginPath();
  ctx.moveTo(a.sx, a.sy);
  ctx.lineTo(b.sx, b.sy);
  ctx.lineTo(c.sx, c.sy);
  ctx.lineTo(d.sx, d.sy);
  ctx.closePath();
}

function draw3DSkyAndHorizon(
  ctx: CanvasRenderingContext2D,
  stage: StageMode,
  t: number,
  losing: boolean = false
) {
  const H = HORIZON_Y;
  const isTeen = stage === "teen" || stage === "young";
  const isBridge = stage === "bridge" || stage === "ybridge";

  // Warm golden-hour sky (cinematic dusk in Teenage City)
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  if (isTeen) {
    grad.addColorStop(0, "#070A22");
    grad.addColorStop(0.38, "#2A1B5C");
    grad.addColorStop(0.68, "#B23C7C");
    grad.addColorStop(0.88, "#FF8A5B");
    grad.addColorStop(1, "#FFC27A");
  } else if (isBridge) {
    grad.addColorStop(0, "#24498A");
    grad.addColorStop(0.4, "#6C86BD");
    grad.addColorStop(0.72, "#F2A06A");
    grad.addColorStop(1, "#FFD79A");
  } else {
    grad.addColorStop(0, "#2B58A3");
    grad.addColorStop(0.36, "#7C8FC4");
    grad.addColorStop(0.64, "#F4A261");
    grad.addColorStop(0.86, "#FFC37A");
    grad.addColorStop(1, "#FFE2A8");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CW, H + 2);

  // Sun glow + disc
  const sunX = CW * 0.66;
  const sunY = H - 40;
  const glow = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 340);
  glow.addColorStop(0, "rgba(255,244,210,0.96)");
  glow.addColorStop(0.14, "rgba(255,214,140,0.72)");
  glow.addColorStop(0.5, "rgba(255,150,80,0.22)");
  glow.addColorStop(1, "rgba(255,120,60,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, CW, H + 2);
  fillEll(ctx, sunX, sunY, isTeen ? 44 : 36, isTeen ? 44 : 36, "#FFF3C9");
  if (stage === "adult" || stage === "yacht") {
    // Bright, sunlit upscale boulevard: warm god-rays fanning from the sun
    ctx.save();
    ctx.globalAlpha = 0.16 + 0.05 * Math.sin(t * 1.4);
    ctx.fillStyle = "#FFF1B8";
    for (let k = 0; k < 7; k++) {
      const a = -Math.PI * 0.95 + k * 0.28;
      ctx.beginPath();
      ctx.moveTo(sunX, sunY);
      ctx.lineTo(sunX + Math.cos(a) * 760, sunY + Math.sin(a) * 760);
      ctx.lineTo(sunX + Math.cos(a + 0.09) * 760, sunY + Math.sin(a + 0.09) * 760);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Sunlit clouds (warm lit tops, rosy shaded undersides)
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 210 + t * 7) % (CW + 320)) - 160;
    const cy = 70 + (i % 3) * 58 + hash01(i + 3) * 26;
    const w = 90 + (i % 3) * 34;
    fillEll(ctx, cx, cy + 9, w, 16, isTeen ? "rgba(120,60,140,0.55)" : "rgba(214,120,110,0.5)");
    fillEll(ctx, cx + w * 0.5, cy + 11, w * 0.6, 13, isTeen ? "rgba(120,60,140,0.5)" : "rgba(214,120,110,0.45)");
    const lit = isTeen ? "rgba(255,150,170,0.62)" : "rgba(255,238,204,0.93)";
    fillEll(ctx, cx, cy, w * 0.95, 14, lit);
    fillEll(ctx, cx + w * 0.45, cy - 7, w * 0.55, 13, lit);
    fillEll(ctx, cx - w * 0.4, cy - 3, w * 0.45, 11, lit);
  }

  // Distant suspension bridge silhouette on the horizon (kid + teen)
  if (!isBridge) {
    const bx1 = CW * 0.2;
    const bx2 = CW * 0.8;
    const deckY = H - 12;
    const topY = H - 118;
    const col = isTeen ? "rgba(30,18,70,0.92)" : "rgba(86,62,84,0.82)";
    ctx.fillStyle = col;
    ctx.fillRect(0, deckY, CW, 5);
    ctx.fillRect(bx1 - 4, topY, 8, deckY - topY);
    ctx.fillRect(bx2 - 4, topY, 8, deckY - topY);
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, H - 46);
    ctx.quadraticCurveTo(bx1 * 0.5, H - 70, bx1, topY + 2);
    ctx.quadraticCurveTo((bx1 + bx2) / 2, H - 26, bx2, topY + 2);
    ctx.quadraticCurveTo(bx2 + (CW - bx2) * 0.5, H - 70, CW, H - 46);
    ctx.stroke();
    ctx.lineWidth = 1;
    for (let hx = bx1 + 16; hx < bx2 - 8; hx += 17) {
      const u = (hx - bx1) / (bx2 - bx1);
      const cy = (1 - u) * (1 - u) * (topY + 2) + 2 * (1 - u) * u * (H - 26) + u * u * (topY + 2);
      ctx.beginPath();
      ctx.moveTo(hx, cy);
      ctx.lineTo(hx, deckY);
      ctx.stroke();
    }
    if (isTeen) {
      fillEll(ctx, bx1, topY - 2, 4, 4, "#FF5C8A");
      fillEll(ctx, bx2, topY - 2, 4, 4, "#38E0FF");
    }
  }

  // Realistic city skyline: far haze layer + near layer with lit windows
  for (let layer = 0; layer < 2; layer++) {
    const far = layer === 0;
    ctx.fillStyle = far
      ? isTeen ? "rgba(58,34,110,0.85)" : "rgba(128,112,150,0.72)"
      : isTeen ? "#17123A" : "#3F3753";
    let x = far ? -12 : -30;
    let k = layer * 50;
    while (x < CW + 40) {
      const w = (far ? 30 : 38) + hash01(k + 1) * (far ? 24 : 34);
      const nearCenter = Math.abs(x + w / 2 - CW * 0.5) / (CW * 0.5);
      const hMax = far ? 150 : 96;
      const h = (far ? 52 : 30) + hash01(k + 7) * hMax * (0.45 + 0.55 * nearCenter);
      ctx.fillRect(x, H - h, w, h);
      if (!far) {
        // roof-top details & warm lit windows
        ctx.fillRect(x + w * 0.3, H - h - 8, 4, 8);
        for (let wy = H - h + 8; wy < H - 6; wy += 9) {
          for (let wx = x + 5; wx < x + w - 6; wx += 8) {
            if (hash01(wx * 0.37 + wy * 1.7 + k) > (isTeen ? 0.42 : 0.7)) {
              ctx.fillStyle = isTeen ? "rgba(255,206,120,0.92)" : "rgba(255,214,140,0.55)";
              ctx.fillRect(wx, wy, 3.4, 4.6);
            }
          }
        }
        ctx.fillStyle = isTeen ? "#17123A" : "#3F3753";
      } else {
        // sunlit edge on the far buildings
        ctx.fillStyle = isTeen ? "rgba(255,140,170,0.25)" : "rgba(255,206,150,0.35)";
        ctx.fillRect(x + w - 3, H - h, 3, h);
        ctx.fillStyle = "rgba(128,112,150,0.72)";
        if (isTeen) ctx.fillStyle = "rgba(58,34,110,0.85)";
      }
      x += w + 1 + hash01(k + 11) * 6;
      k++;
    }
  }

  // Horizon haze
  const haze = ctx.createLinearGradient(0, H - 110, 0, H + 6);
  haze.addColorStop(0, "rgba(255,200,140,0)");
  haze.addColorStop(1, isTeen ? "rgba(255,120,150,0.5)" : "rgba(255,214,150,0.62)");
  ctx.fillStyle = haze;
  ctx.fillRect(0, H - 110, CW, 116);

  // Coastal waterfront: ocean strip, sparkles, moored yachts and far-shore palms
  if (stage === "adult" || stage === "yacht") {
    const wy = stage === "yacht" ? H - 96 : H - 54;
    const og = ctx.createLinearGradient(0, wy, 0, H + 2);
    og.addColorStop(0, "#A5F3EA");
    og.addColorStop(1, "#1FA8C9");
    ctx.fillStyle = og;
    ctx.fillRect(0, wy, CW, H - wy + 2);
    for (let i = 0; i < 46; i++) {
      const tw = 0.5 + 0.5 * Math.sin(t * 3 + i * 1.7);
      ctx.fillStyle = "rgba(255,250,220," + (0.7 * tw).toFixed(2) + ")";
      ctx.fillRect(hash01(i + 200) * CW, wy + hash01(i + 300) * (H - wy), 6, 1.6);
    }
    for (let i = 0; i < 7; i++) {
      drawDockedYacht(ctx, (i * 113 + 40) % CW, H - 4 - (i % 3) * 9, 0.2 + (i % 3) * 0.035);
    }
    ctx.strokeStyle = "rgba(24,82,52,0.85)";
    ctx.lineWidth = 2;
    for (const px of [28, 96, CW - 40, CW - 112]) {
      ctx.beginPath();
      ctx.moveTo(px, H - 1);
      ctx.quadraticCurveTo(px + 4, H - 20, px + 1, H - 36);
      ctx.stroke();
      for (let k = 0; k < 5; k++) {
        const a = -Math.PI + (k / 4) * Math.PI;
        ctx.beginPath();
        ctx.moveTo(px + 1, H - 36);
        ctx.quadraticCurveTo(px + 1 + Math.cos(a) * 9, H - 44, px + 1 + Math.cos(a) * 17, H - 32 + Math.abs(Math.sin(a)) * 4);
        ctx.stroke();
      }
    }
  }

  // Glowing SUCCESSFUL LIFE arch hint on the Teenage City horizon
  if (isTeen && !losing) {
    ctx.strokeStyle = "#FACC15";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(CW / 2, H + 4, 70, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#FEF08A";
    ctx.font = "800 10px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(stage === "young" ? "FULL ADULTHOOD" : "YOUNG ADULTHOOD BRIDGE", CW / 2, H - 58);
  }

  // Ground plane below the horizon
  if (isBridge) {
    const waterGrad = ctx.createLinearGradient(0, H, 0, CH);
    waterGrad.addColorStop(0, "#F0B27A");
    waterGrad.addColorStop(0.08, "#5E93C0");
    waterGrad.addColorStop(0.4, "#2E6C9E");
    waterGrad.addColorStop(1, "#0B3A63");
    ctx.fillStyle = waterGrad;
    ctx.fillRect(0, H, CW, CH - H);
    // golden sun glitter on the water
    for (let i = 0; i < 40; i++) {
      const yy = H + 6 + Math.pow(hash01(i + 40), 1.6) * 360;
      const spread = 30 + (yy - H) * 0.7;
      const xx = sunX + (hash01(i + 90) - 0.5) * spread * 2;
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 2 + i));
      ctx.fillStyle = "rgba(255,233,170," + (0.55 * tw).toFixed(2) + ")";
      ctx.fillRect(xx, yy, 6 + (yy - H) * 0.05, 1.8 + (yy - H) * 0.006);
    }
  } else {
    const gGrad = ctx.createLinearGradient(0, H, 0, CH);
    if (isTeen) {
      gGrad.addColorStop(0, "#241446");
      gGrad.addColorStop(0.3, "#150F33");
      gGrad.addColorStop(1, "#0A0A1E");
    } else {
      gGrad.addColorStop(0, "#A8B35A");
      gGrad.addColorStop(0.2, "#6F9A3E");
      gGrad.addColorStop(1, "#3A6A2A");
    }
    ctx.fillStyle = gGrad;
    ctx.fillRect(0, H, CW, CH - H);
    if (isTeen) {
      // Neon reflections on wet city ground
      for (let i = 0; i < 18; i++) {
        const x = hash01(i + 5) * CW;
        const g = ctx.createLinearGradient(0, H, 0, H + 190);
        const c = i % 2 === 0 ? "255,70,160" : "56,224,255";
        g.addColorStop(0, "rgba(" + c + ",0.5)");
        g.addColorStop(1, "rgba(" + c + ",0)");
        ctx.fillStyle = g;
        ctx.fillRect(x, H, 2 + hash01(i + 9) * 5, 190);
      }
    }
  }
}


// Small white-and-gold moored yacht (seen from behind-left); sc = world-unit scale
function drawDockedYacht(ctx: CanvasRenderingContext2D, sx: number, sy: number, sc: number) {
  if (sc < 0.04) return;
  const W = 150 * sc;
  fillEll(ctx, sx, sy + 2 * sc, W * 0.62, 6 * sc, "rgba(8,60,90,0.28)");
  ctx.fillStyle = "#F8FAFC";
  ctx.beginPath();
  ctx.moveTo(sx - W / 2, sy - 24 * sc);
  ctx.lineTo(sx + W / 2, sy - 24 * sc);
  ctx.lineTo(sx + W * 0.4, sy);
  ctx.lineTo(sx - W * 0.4, sy);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#E9B949";
  ctx.fillRect(sx - W * 0.47, sy - 14 * sc, W * 0.94, 3.2 * sc);
  ctx.fillStyle = "#E2E8F0";
  ctx.fillRect(sx - W * 0.3, sy - 50 * sc, W * 0.6, 27 * sc);
  ctx.fillStyle = "#1E3A5F";
  ctx.fillRect(sx - W * 0.26, sy - 44 * sc, W * 0.52, 9 * sc);
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(sx - W * 0.18, sy - 68 * sc, W * 0.36, 18 * sc);
  ctx.strokeStyle = "#CBD5E1";
  ctx.lineWidth = Math.max(1, 2 * sc);
  ctx.beginPath();
  ctx.moveTo(sx, sy - 68 * sc);
  ctx.lineTo(sx, sy - 92 * sc);
  ctx.stroke();
}

// Floating dock / island pull-in for Stage 5 (Retirement & Legacy rewards and traps)
function draw3DOceanDock(
  ctx: CanvasRenderingContext2D,
  st: StoreInstance,
  z: number,
  camX: number,
  shakeX: number
) {
  if (z < -70 || z > Z_MAX - 20) return;
  const side = st.side === "left" ? -1 : 1;
  const cx = side * (ROAD_HALF_3D + 230);
  const c = project3D(cx, 0, z, camX, shakeX);
  const sc = c.scale;
  if (sc < 0.055) return;
  drawSideStopBeacon(ctx, side as -1 | 1, z, camX, shakeX, st.def.accent || SIDE_STOP_BEACON);
  // wooden walkway from the water lane to the island
  const dockHalf = 42;
  ctx.fillStyle = "#F6D27A";
  quadPath(
    ctx,
    project3D(side * ROAD_HALF_3D, 0, z + dockHalf + 16, camX, shakeX),
    project3D(side * (ROAD_HALF_3D + 168), 0, z + dockHalf + 16, camX, shakeX),
    project3D(side * (ROAD_HALF_3D + 168), 0, z - dockHalf - 16, camX, shakeX),
    project3D(side * ROAD_HALF_3D, 0, z - dockHalf - 16, camX, shakeX)
  );
  ctx.fill();
  ctx.fillStyle = "#E8B45A";
  quadPath(
    ctx,
    project3D(side * ROAD_HALF_3D, 0, z + dockHalf, camX, shakeX),
    project3D(side * (ROAD_HALF_3D + 168), 0, z + dockHalf, camX, shakeX),
    project3D(side * (ROAD_HALF_3D + 168), 0, z - dockHalf, camX, shakeX),
    project3D(side * ROAD_HALF_3D, 0, z - dockHalf, camX, shakeX)
  );
  ctx.fill();
  drawGlowingLaneEdge(
    ctx,
    project3D(side * ROAD_HALF_3D, 0, z + dockHalf, camX, shakeX),
    project3D(side * (ROAD_HALF_3D + 168), 0, z + dockHalf, camX, shakeX),
    SIDE_STOP_CURB,
    Math.max(3, 6 * sc)
  );
  drawGlowingLaneEdge(
    ctx,
    project3D(side * ROAD_HALF_3D, 0, z - dockHalf, camX, shakeX),
    project3D(side * (ROAD_HALF_3D + 168), 0, z - dockHalf, camX, shakeX),
    SIDE_STOP_GLOW,
    Math.max(3, 6 * sc)
  );
  if (!st.visited) {
    drawAnimatedEntryChevrons(ctx, side as -1 | 1, side * ROAD_HALF_3D, side * (ROAD_HALF_3D + 150), z, camX, shakeX, SIDE_STOP_GLOW);
  }
  // sand island + foam
  fillEll(ctx, c.sx, c.sy + 3 * sc, 210 * sc, 46 * sc, "rgba(255,255,255,0.72)");
  fillEll(ctx, c.sx, c.sy, 188 * sc, 38 * sc, "#FFE7A8");
  fillEll(ctx, c.sx, c.sy - 6 * sc, 160 * sc, 26 * sc, "#F3D48A");
  // pavilion
  const w = 204 * sc;
  const h = 128 * sc;
  const bx = c.sx - w / 2;
  const by = c.sy - 8 * sc - h;
  ctx.save();
  ctx.shadowColor = st.def.accent || SIDE_STOP_GLOW;
  ctx.shadowBlur = 18;
  ctx.fillStyle = mixHex(st.def.wall, "#FFFFFF", 0.48);
  ctx.fillRect(bx, by, w, h);
  ctx.restore();
  ctx.fillStyle = "rgba(255,244,214,0.7)";
  for (let k = 0; k < 3; k++) ctx.fillRect(bx + w * (0.12 + k * 0.3), by + h * 0.3, w * 0.18, h * 0.32);
  ctx.fillStyle = "#3B2A14";
  ctx.fillRect(bx + w * 0.42, by + h * 0.55, w * 0.16, h * 0.45);
  ctx.save();
  ctx.shadowColor = st.def.accent || SIDE_STOP_GLOW;
  ctx.shadowBlur = 20;
  ctx.fillStyle = mixHex(st.def.roof, "#FFFFFF", 0.12);
  ctx.beginPath();
  ctx.moveTo(bx - 16 * sc, by + 4 * sc);
  ctx.lineTo(bx + w / 2, by - 46 * sc);
  ctx.lineTo(bx + w + 16 * sc, by + 4 * sc);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = st.def.accent;
  ctx.fillRect(bx - 16 * sc, by + 1 * sc, w + 32 * sc, 8 * sc);
  // palms
  for (const px of [bx - 22 * sc, bx + w + 22 * sc]) {
    ctx.strokeStyle = "#7A5230";
    ctx.lineWidth = Math.max(2, 8 * sc);
    ctx.beginPath();
    ctx.moveTo(px, c.sy - 4 * sc);
    ctx.quadraticCurveTo(px + 6 * sc, c.sy - 60 * sc, px, c.sy - 120 * sc);
    ctx.stroke();
    ctx.strokeStyle = "#2F8F3E";
    ctx.lineWidth = Math.max(2, 6 * sc);
    for (let k = 0; k < 5; k++) {
      const a = Math.PI + (k / 4) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(px, c.sy - 120 * sc);
      ctx.lineTo(px + Math.cos(a) * 40 * sc, c.sy - 120 * sc + Math.sin(a) * -10 * sc + 22 * sc);
      ctx.stroke();
    }
  }
  drawLuminousMarquee(
    ctx,
    storefrontName(st.def.name),
    c.sx,
    by - 78 * Math.max(sc, 0.42),
    sc,
    st.def.accent,
    storefrontTagline(st.def.name),
    side
  );
  if (st.loopBack && !st.visited) {
    const look = st.def.spawnsDistraction ? distractLook(st.def.name) : guideLook(st.def.spawnsGuide);
    drawTurnThisWay(ctx, side as -1 | 1, z - 92, look, camX, shakeX);
  }
  if (!st.visited) drawFarSideStopCue(ctx, side as -1 | 1, z, camX, shakeX, st.def.accent || SIDE_STOP_GLOW);
}

// Final Boss: FATHER TIME / THE LEGACY STORM — golden-crimson storm sky
function drawBossSky(ctx: CanvasRenderingContext2D, eng: GameEngine) {
  const H = HORIZON_Y;
  const arrive = Math.min(1, eng.bossT / 3);
  const fade = eng.bossDefeat > 0 ? Math.max(0, 1 - eng.bossDefeat / 2.6) : 1;
  const a = arrive * fade;
  if (a <= 0) return;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "rgba(40,0,20," + (0.88 * a).toFixed(2) + ")");
  g.addColorStop(0.55, "rgba(170,24,44," + (0.62 * a).toFixed(2) + ")");
  g.addColorStop(1, "rgba(255,170,50," + (0.55 * a).toFixed(2) + ")");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CW, H + 2);
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 190 + eng.time * 14) % (CW + 300)) - 150;
    fillEll(ctx, cx, 60 + (i % 3) * 52, 120, 26, "rgba(20,4,16," + (0.7 * a).toFixed(2) + ")");
  }
  if (Math.sin(eng.time * 2.3) > 0.93 || Math.sin(eng.time * 5.1) > 0.985) {
    ctx.fillStyle = "rgba(255,244,214," + (0.3 * a).toFixed(2) + ")";
    ctx.fillRect(0, 0, CW, H);
    ctx.strokeStyle = "#FFF7D6";
    ctx.lineWidth = 3;
    ctx.beginPath();
    const bx = 160 + hash01(Math.floor(eng.time * 2)) * 400;
    ctx.moveTo(bx, 0);
    ctx.lineTo(bx - 20, 120);
    ctx.lineTo(bx + 10, 130);
    ctx.lineTo(bx - 26, 280);
    ctx.stroke();
  }
}

function drawBossGalleon(ctx: CanvasRenderingContext2D, eng: GameEngine) {
  const H = HORIZON_Y;
  const arrive = Math.min(1, eng.bossT / 3);
  const defeat = eng.bossDefeat > 0 ? Math.min(1, eng.bossDefeat / 3) : 0;
  // storm-darkened water
  ctx.fillStyle = "rgba(60,0,24," + (0.34 * arrive * (1 - defeat)).toFixed(2) + ")";
  ctx.fillRect(0, H, CW, CH - H);
  const s = 0.55 + 0.45 * arrive;
  const sway = Math.sin(eng.time * 1.3) * 6;
  const hit = eng.bossHit > 0 ? Math.sin(eng.time * 60) * 6 * eng.bossHit : 0;
  ctx.save();
  ctx.translate(CW / 2 + sway + hit, H + 10);
  ctx.globalAlpha = Math.max(0, 1 - defeat * 1.1);
  if (defeat > 0) ctx.translate(0, defeat * 90);
  ctx.scale(s, s);
  // storm wall of waves
  ctx.fillStyle = "rgba(25,6,24,0.92)";
  ctx.beginPath();
  ctx.moveTo(-460, 20);
  for (let x = -460; x <= 460; x += 20) ctx.lineTo(x, -6 - Math.abs(Math.sin(x * 0.03 + eng.time * 2)) * 18);
  ctx.lineTo(460, 20);
  ctx.closePath();
  ctx.fill();
  // hull
  ctx.fillStyle = "#2A1408";
  ctx.strokeStyle = "#7C2D12";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-230, -34);
  ctx.lineTo(230, -34);
  ctx.lineTo(190, 14);
  ctx.lineTo(-190, 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  for (let k = 0; k < 7; k++) {
    fillEll(ctx, -150 + k * 50, -14, 9, 6, Math.sin(eng.time * 6 + k) > 0 ? "#FB923C" : "#7C2D12");
  }
  ctx.fillStyle = "#3A1D0A";
  ctx.fillRect(-250, -64, 60, 34);
  ctx.fillRect(180, -76, 70, 44);
  // masts + torn crimson sails
  ctx.strokeStyle = "#1F0E05";
  ctx.lineWidth = 8;
  for (const mx of [-120, 0, 120]) {
    ctx.beginPath();
    ctx.moveTo(mx, -34);
    ctx.lineTo(mx, -250);
    ctx.stroke();
  }
  ctx.fillStyle = "#9F1239";
  for (const [mx, w, top] of [[-120, 90, -210], [120, 90, -210], [0, 140, -240]] as [number, number, number][]) {
    ctx.beginPath();
    ctx.moveTo(mx - w / 2, top);
    ctx.lineTo(mx + w / 2, top);
    ctx.lineTo(mx + w / 2 - 6, top + 110 + Math.sin(eng.time * 3 + mx) * 6);
    ctx.lineTo(mx, top + 96);
    ctx.lineTo(mx - w / 2 + 6, top + 118);
    ctx.closePath();
    ctx.fill();
  }
  // giant clock face on the main sail
  const cxk = 0;
  const cyk = -170;
  ctx.save();
  ctx.shadowColor = "#FACC15";
  ctx.shadowBlur = 22;
  ctx.fillStyle = "#FEF3C7";
  ctx.beginPath();
  ctx.arc(cxk, cyk, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = "#92400E";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cxk, cyk, 52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 3;
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cxk + Math.cos(a) * 42, cyk + Math.sin(a) * 42);
    ctx.lineTo(cxk + Math.cos(a) * 50, cyk + Math.sin(a) * 50);
    ctx.stroke();
  }
  ctx.strokeStyle = "#7F1D1D";
  ctx.lineWidth = 5;
  const ha = eng.time * 1.4;
  ctx.beginPath();
  ctx.moveTo(cxk, cyk);
  ctx.lineTo(cxk + Math.cos(ha) * 36, cyk + Math.sin(ha) * 36);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cxk, cyk);
  ctx.lineTo(cxk + Math.cos(ha * 12) * 46, cyk + Math.sin(ha * 12) * 46);
  ctx.stroke();
  // Father Time figurehead: glowing eyes + name banner
  fillEll(ctx, -12, -44, 5, 5, "#FDE047");
  fillEll(ctx, 12, -44, 5, 5, "#FDE047");
  ctx.fillStyle = "rgba(15,5,20,0.85)";
  drawRoundedRect(ctx, -150, 22, 300, 34, 8);
  ctx.fill();
  ctx.fillStyle = "#FDE047";
  ctx.font = "900 20px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("FATHER TIME • THE LEGACY STORM", 0, 39, 290);
  ctx.restore();
  // shatter sparks
  if (defeat > 0) {
    for (let k = 0; k < 40; k++) {
      const a = hash01(k + 5) * Math.PI * 2;
      const r = defeat * (80 + hash01(k + 9) * 360);
      ctx.fillStyle = "rgba(255,230,140," + (1 - defeat).toFixed(2) + ")";
      ctx.fillRect(CW / 2 + Math.cos(a) * r, H - 80 + Math.sin(a) * r * 0.6, 7, 7);
    }
    ctx.fillStyle = "rgba(255,248,214," + (Math.max(0, 0.7 - defeat * 0.9)).toFixed(2) + ")";
    ctx.fillRect(0, 0, CW, CH);
  }
}

function spawnBossAttack(eng: GameEngine, phase: number) {
  const openLane = Math.floor(Math.random() * 4);
  const others = [0, 1, 2, 3].filter((l) => l !== openLane);
  let use = others.slice();
  if (phase === 1) use.splice(Math.floor(Math.random() * use.length), 1);
  const push = (kind: ObstacleKind, lane: number, y: number) =>
    eng.obstacles.push({ id: eng.nextObsId++, kind, lane, x: laneCenter(lane), targetX: laneCenter(lane), y, triggered: false, pushDir: 1, look: "boss" });
  use.forEach((l, i) => {
    const kind: ObstacleKind = phase === 1 ? "wave" : phase === 2 ? (i % 2 === 0 ? "reef" : "wave") : i === 0 ? "scamyacht" : i === 1 ? "wave" : "reef";
    push(kind, l, -120);
  });
  if (phase === 3) {
    const two = others.slice().sort(() => Math.random() - 0.5).slice(0, 2);
    for (const l of two) push("wave", l, -270);
  }
  const inflight = eng.obstacles.filter((o) => o.kind === "orb" && !o.triggered).length;
  if (eng.orbs + inflight < 3) {
    eng.obstacles.push({
      id: eng.nextObsId++,
      kind: "orb",
      lane: openLane,
      x: laneCenter(openLane),
      targetX: laneCenter(openLane),
      y: -120,
      triggered: false,
      pushDir: 1,
      frozenTag: ["TRUST", "LONGEVITY", "PEACE"][Math.min(2, eng.orbs + inflight)],
    });
  }
  eng.bannerText = "WAVE BLAST INCOMING! GRAB THE GOLDEN ORB IN THE OPEN LANE!";
  eng.bannerColor = "#FB7185";
  eng.bannerTimer = 1.6;
}

// Rear view of the sleek white & gold Luxury Yacht (player vessel after the elevation)
function draw3DYachtRear(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  t: number,
  alpha: number,
  bob: number,
  roll: number
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(sx, sy + bob);
  // wake + foam trailing toward the camera
  ctx.fillStyle = "rgba(255,255,255,0.26)";
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 66, 8);
    ctx.lineTo(s * 28, 8);
    ctx.lineTo(s * 150, 170);
    ctx.lineTo(s * 230, 170);
    ctx.closePath();
    ctx.fill();
  }
  for (let i = 0; i < 10; i++) {
    const yy = 12 + i * 15 + ((t * 70) % 15);
    for (const s of [-1, 1]) fillEll(ctx, s * (34 + i * 10), yy, 16 + i * 1.2, 4 + i * 0.4, "rgba(255,255,255," + (0.5 - i * 0.04).toFixed(2) + ")");
  }
  fillEll(ctx, 0, 14, 96, 16, "rgba(255,255,255,0.42)");
  ctx.rotate(roll);
  ctx.scale(1.7, 1.7);
  // transom / hull
  const hg = ctx.createLinearGradient(-80, -34, 80, 0);
  hg.addColorStop(0, "#FFFFFF");
  hg.addColorStop(1, "#D5DEE9");
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.moveTo(-84, -36);
  ctx.lineTo(84, -36);
  ctx.lineTo(70, 0);
  ctx.lineTo(-70, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#E9B949";
  ctx.beginPath();
  ctx.moveTo(-80, -24);
  ctx.lineTo(80, -24);
  ctx.lineTo(77, -18);
  ctx.lineTo(-77, -18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#A9781A";
  ctx.font = "900 10px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("STAY IN YOUR LANE", 0, -9);
  // swim platform
  ctx.fillStyle = "#C79A5B";
  ctx.fillRect(-58, 0, 116, 7);
  ctx.fillStyle = "#9A7240";
  ctx.fillRect(-58, 5, 116, 2);
  // main salon
  const sg = ctx.createLinearGradient(0, -72, 0, -36);
  sg.addColorStop(0, "#FFFFFF");
  sg.addColorStop(1, "#E5EBF3");
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.moveTo(-70, -36);
  ctx.lineTo(70, -36);
  ctx.lineTo(60, -72);
  ctx.lineTo(-60, -72);
  ctx.closePath();
  ctx.fill();
  const gg = ctx.createLinearGradient(0, -64, 0, -46);
  gg.addColorStop(0, "#1D4E7A");
  gg.addColorStop(1, "#08203A");
  ctx.fillStyle = gg;
  drawRoundedRect(ctx, -52, -64, 104, 18, 4);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.28)";
  ctx.fillRect(-48, -62, 40, 3);
  // gold railing
  ctx.strokeStyle = "#E9B949";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-76, -38);
  ctx.lineTo(76, -38);
  ctx.stroke();
  ctx.lineWidth = 1.6;
  for (let x = -72; x <= 72; x += 12) {
    ctx.beginPath();
    ctx.moveTo(x, -38);
    ctx.lineTo(x, -30);
    ctx.stroke();
  }
  // flybridge + radar arch
  ctx.fillStyle = "#FFFFFF";
  drawRoundedRect(ctx, -42, -92, 84, 20, 6);
  ctx.fill();
  ctx.fillStyle = "#0B2A4A";
  ctx.fillRect(-34, -86, 68, 8);
  ctx.strokeStyle = "#E9B949";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-30, -92);
  ctx.lineTo(-30, -108);
  ctx.lineTo(30, -108);
  ctx.lineTo(30, -92);
  ctx.stroke();
  fillEll(ctx, 0, -112, 7, 3.2, "#CBD5E1");
  ctx.fillStyle = "#E9B949";
  ctx.beginPath();
  ctx.moveTo(0, -112);
  ctx.lineTo(0, -128);
  ctx.lineTo(14, -123);
  ctx.lineTo(0, -118);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// Marina pier + turquoise ocean for the Car -> Luxury Yacht elevation
function drawYachtWater(ctx: CanvasRenderingContext2D, eng: GameEngine, camX: number, shakeX: number) {
  const t = eng.yachtT;
  const H = HORIZON_Y;
  const scrollZ = eng.scrollY * 2.25;
  const og = ctx.createLinearGradient(0, H, 0, CH);
  og.addColorStop(0, "#A5F3EA");
  og.addColorStop(0.12, "#3CC8D6");
  og.addColorStop(0.5, "#119BC0");
  og.addColorStop(1, "#0A6590");
  ctx.fillStyle = og;
  ctx.fillRect(0, H, CW, CH - H);
  const sunX = CW * 0.66;
  for (let i = 0; i < 70; i++) {
    const yy = H + 4 + Math.pow(hash01(i + 11), 1.5) * (CH - H - 10);
    const spread = 20 + (yy - H) * 0.55;
    const xx = sunX + (hash01(i + 71) - 0.5) * spread * 2;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(eng.time * 2.2 + i));
    ctx.fillStyle = "rgba(255,246,200," + (0.6 * tw).toFixed(2) + ")";
    ctx.fillRect(xx, yy, 5 + (yy - H) * 0.05, 1.6 + (yy - H) * 0.004);
  }
  ctx.strokeStyle = "rgba(255,255,255,0.4)";
  for (let k = 0; k < 22; k++) {
    const z = (((k * 92 - scrollZ) % 1500) + 1500) % 1500;
    const x = -1000 + hash01(k * 3 + 1) * 2000;
    const p = project3D(x, 0, z, camX, shakeX);
    ctx.lineWidth = Math.max(1, 2.4 * p.scale);
    ctx.beginPath();
    ctx.moveTo(p.sx - 60 * p.scale, p.sy);
    ctx.quadraticCurveTo(p.sx, p.sy - 5 * p.scale, p.sx + 60 * p.scale, p.sy);
    ctx.stroke();
  }
  // Four ocean lanes: foam dividers, marker buoys and coastal islands (after the launch)
  const laneA = Math.max(0, Math.min(1, (t - 5) / 1.5));
  if (laneA > 0) {
    ctx.save();
    ctx.globalAlpha = laneA;
    ctx.setLineDash([16, 22]);
    ctx.strokeStyle = "rgba(255,255,255,0.3)";
    for (let i = 0; i <= 4; i++) {
      const wx = -ROAD_HALF_3D + i * (ROAD_HALF_3D / 2);
      const a = project3D(wx, 0, Z_MAX, camX, shakeX);
      const b = project3D(wx, 0, -90, camX, shakeX);
      ctx.lineWidth = Math.max(1.5, 5 * b.scale);
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    const bz: { z: number; x: number }[] = [];
    for (let k = 0; k < 4; k++) {
      const z = (((k * 400 - scrollZ) % 1600) + 1600) % 1600;
      bz.push({ z, x: -ROAD_HALF_3D - 20 });
      bz.push({ z: z + 120, x: ROAD_HALF_3D + 20 });
    }
    bz.sort((a, b) => b.z - a.z);
    for (const b of bz) {
      if (b.z > Z_MAX - 20) continue;
      const p = project3D(b.x, 0, b.z, camX, shakeX);
      const sc = p.scale * 1.6;
      fillEll(ctx, p.sx, p.sy + 2 * sc, 16 * sc, 4 * sc, "rgba(255,255,255,0.5)");
      ctx.fillStyle = "#DC2626";
      ctx.beginPath();
      ctx.moveTo(p.sx - 9 * sc, p.sy);
      ctx.lineTo(p.sx + 9 * sc, p.sy);
      ctx.lineTo(p.sx + 5 * sc, p.sy - 28 * sc);
      ctx.lineTo(p.sx - 5 * sc, p.sy - 28 * sc);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#F8FAFC";
      ctx.fillRect(p.sx - 7 * sc, p.sy - 17 * sc, 14 * sc, 5 * sc);
      fillEll(ctx, p.sx, p.sy - 30 * sc, 3 * sc, 3 * sc, Math.sin(eng.time * 4 + b.z) > 0 ? "#FDE047" : "#FFFFFF");
    }
    for (let k = 0; k < 6; k++) {
      const z = (((k * 520 - scrollZ * 0.8) % 3120) + 3120) % 3120;
      if (z > Z_MAX - 30) continue;
      for (const s of [-1, 1]) {
        const p = project3D(s * (900 + hash01(k * 2 + (s > 0 ? 1 : 0)) * 700), 0, z, camX, shakeX);
        fillEll(ctx, p.sx, p.sy, 150 * p.scale, 26 * p.scale, "#E6C98B");
        fillEll(ctx, p.sx, p.sy - 14 * p.scale, 110 * p.scale, 30 * p.scale, "#3F9D4A");
        ctx.strokeStyle = "#7A5230";
        ctx.lineWidth = Math.max(1.5, 5 * p.scale);
        ctx.beginPath();
        ctx.moveTo(p.sx + 30 * p.scale, p.sy - 20 * p.scale);
        ctx.lineTo(p.sx + 34 * p.scale, p.sy - 80 * p.scale);
        ctx.stroke();
        ctx.strokeStyle = "#2F8F3E";
        for (let f = 0; f < 4; f++) {
          const a = Math.PI + (f / 3) * Math.PI;
          ctx.beginPath();
          ctx.moveTo(p.sx + 34 * p.scale, p.sy - 80 * p.scale);
          ctx.lineTo(p.sx + 34 * p.scale + Math.cos(a) * 34 * p.scale, p.sy - 70 * p.scale + Math.sin(a) * -8 * p.scale);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }
  if (t >= 5.2) drawOceanWakeCast(ctx, eng, camX, shakeX);
  // Golden marina pier (the car drives down it, then the yacht launches off its end)
  const pierEnd = t < 2.6 ? 1400 - 1340 * (t / 2.6) : t < 5.4 ? 60 : 60 - (t - 5.4) * 230;
  if (pierEnd > -100) {
    const half = 175;
    const zN = -90;
    const zF = Math.min(pierEnd, Z_MAX);
    // moored yachts alongside the pier
    const ymoor: number[] = [];
    for (let j = 0; j < 5; j++) {
      const z = pierEnd - 160 - j * 330;
      if (z > -60 && z < Z_MAX) ymoor.push(z);
    }
    for (const z of ymoor) {
      for (const s of [-1, 1]) {
        const p = project3D(s * (half + 150 + (s > 0 ? 24 : 0)), 0, z, camX, shakeX);
        drawDockedYacht(ctx, p.sx, p.sy, p.scale * 1.25);
      }
    }
    const dg = ctx.createLinearGradient(0, project3D(0, 0, zF, camX, shakeX).sy, 0, project3D(0, 0, zN, camX, shakeX).sy);
    dg.addColorStop(0, "#E9C98A");
    dg.addColorStop(1, "#B98340");
    ctx.fillStyle = dg;
    quadPath(
      ctx,
      project3D(-half, 0, zF, camX, shakeX),
      project3D(half, 0, zF, camX, shakeX),
      project3D(half, 0, zN, camX, shakeX),
      project3D(-half, 0, zN, camX, shakeX)
    );
    ctx.fill();
    ctx.strokeStyle = "rgba(92,58,22,0.55)";
    for (let z = zF - 6; z > zN; z -= 44) {
      const a = project3D(-half, 0, z, camX, shakeX);
      const b = project3D(half, 0, z, camX, shakeX);
      ctx.lineWidth = Math.max(1, 2.6 * a.scale);
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.stroke();
    }
    // end edge of the pier
    if (zF === pierEnd) {
      const eL = project3D(-half, 0, zF, camX, shakeX);
      const eR = project3D(half, 0, zF, camX, shakeX);
      const dL = project3D(-half, -46, zF, camX, shakeX);
      const dR = project3D(half, -46, zF, camX, shakeX);
      ctx.fillStyle = "#7A5A2E";
      quadPath(ctx, eL, eR, dR, dL);
      ctx.fill();
    }
    // gold rails + lamp posts
    for (const s of [-1, 1]) {
      const a = project3D(s * half, 0, zF, camX, shakeX);
      const b = project3D(s * half, 0, zN, camX, shakeX);
      ctx.strokeStyle = "#F2C94C";
      ctx.lineWidth = Math.max(2, 5 * b.scale);
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.stroke();
      for (let z = zF - 8; z > zN; z -= 176) {
        const bp = project3D(s * half, 0, z, camX, shakeX);
        const tp = project3D(s * half, 70, z, camX, shakeX);
        ctx.strokeStyle = "#F2C94C";
        ctx.lineWidth = Math.max(2, 5 * bp.scale);
        ctx.beginPath();
        ctx.moveTo(bp.sx, bp.sy);
        ctx.lineTo(tp.sx, tp.sy);
        ctx.stroke();
        const gl = ctx.createRadialGradient(tp.sx, tp.sy, 1, tp.sx, tp.sy, 44 * tp.scale + 6);
        gl.addColorStop(0, "rgba(255,236,170,0.9)");
        gl.addColorStop(1, "rgba(255,220,120,0)");
        ctx.fillStyle = gl;
        ctx.fillRect(tp.sx - 50 * tp.scale - 6, tp.sy - 50 * tp.scale - 6, 100 * tp.scale + 12, 100 * tp.scale + 12);
        fillEll(ctx, tp.sx, tp.sy, 5 * tp.scale + 1, 5 * tp.scale + 1, "#FFF6D0");
      }
    }
    if (t < 2.6) {
      const gp = project3D(0, 0, Math.min(Z_MAX - 40, pierEnd - 30), camX, shakeX);
      if (gp.scale > 0.1) {
        ctx.fillStyle = "#FFF6D0";
        ctx.font = "900 " + Math.max(10, Math.floor(30 * gp.scale)) + "px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("MARINA PIER ⚓", gp.sx, gp.sy - 30 * gp.scale);
      }
    }
  }
}

function draw3DRoadAndBridge(
  ctx: CanvasRenderingContext2D,
  eng: GameEngine,
  camX: number,
  shakeX: number
) {
  const isBridge = eng.stage === "bridge" || eng.stage === "ybridge";
  const isTeen = eng.stage === "teen" || eng.stage === "young";
  const scrollZ = eng.scrollY * 2.25;
  const ZN = -90;
  const SW = ROAD_HALF_3D + 48;

  // Water shimmer waves on Bridge
  if (isBridge) {
    ctx.strokeStyle = "rgba(255,236,190,0.32)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      const z = ((i * 150 - (eng.scrollY * 1.4) % 150) + 1500) % 1400;
      const pL = project3D(-560, 0, z, camX, shakeX);
      const pR = project3D(560, 0, z, camX, shakeX);
      ctx.beginPath();
      ctx.moveTo(pL.sx - 40 * pL.scale, pL.sy);
      ctx.lineTo(pL.sx + 40 * pL.scale, pL.sy);
      ctx.moveTo(pR.sx - 40 * pR.scale, pR.sy);
      ctx.lineTo(pR.sx + 40 * pR.scale, pR.sy);
      ctx.stroke();
    }
  } else {
    // Mown-grass / city-ground depth bands on both sides
    const period = 260;
    const off = scrollZ % (period * 2);
    for (let k = -1; k < Math.ceil(Z_MAX / period) + 2; k++) {
      const z0 = Math.max(ZN, k * period - off);
      const z1 = Math.min(Z_MAX, k * period - off + period);
      if (z1 <= z0) continue;
      ctx.fillStyle =
        k % 2 === 0
          ? isTeen ? "rgba(140,90,240,0.08)" : "rgba(255,232,150,0.13)"
          : isTeen ? "rgba(0,0,0,0.14)" : "rgba(0,40,0,0.12)";
      for (const s of [-1, 1]) {
        quadPath(
          ctx,
          project3D(s * SW, 0, z1, camX, shakeX),
          project3D(s * 1700, 0, z1, camX, shakeX),
          project3D(s * 1700, 0, z0, camX, shakeX),
          project3D(s * SW, 0, z0, camX, shakeX)
        );
        ctx.fill();
      }
    }
  }

  // Full-Grown Adult: golden beach + turquoise ocean on the right-hand shoreline
  if (eng.stage === "adult") {
    ctx.fillStyle = "#F1DDAA";
    quadPath(
      ctx,
      project3D(SW, 0, Z_MAX, camX, shakeX),
      project3D(SW + 95, 0, Z_MAX, camX, shakeX),
      project3D(SW + 95, 0, ZN, camX, shakeX),
      project3D(SW, 0, ZN, camX, shakeX)
    );
    ctx.fill();
    const fy = project3D(0, 0, Z_MAX, camX, shakeX).sy;
    const ny = project3D(0, 0, ZN, camX, shakeX).sy;
    const wg = ctx.createLinearGradient(0, fy, 0, ny);
    wg.addColorStop(0, "#A5F3EA");
    wg.addColorStop(0.5, "#27B6CF");
    wg.addColorStop(1, "#0E7FA8");
    ctx.fillStyle = wg;
    quadPath(
      ctx,
      project3D(SW + 95, 0, Z_MAX, camX, shakeX),
      project3D(2400, 0, Z_MAX, camX, shakeX),
      project3D(2400, 0, ZN, camX, shakeX),
      project3D(SW + 95, 0, ZN, camX, shakeX)
    );
    ctx.fill();
    for (let k = 0; k < 40; k++) {
      const z = (((k * 131 - scrollZ) % 1500) + 1500) % 1500;
      const p = project3D(SW + 150 + hash01(k + 7) * 1100, 0, z, camX, shakeX);
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(eng.time * 2 + k));
      ctx.fillStyle = "rgba(255,248,214," + (0.7 * tw).toFixed(2) + ")";
      ctx.fillRect(p.sx, p.sy, 30 * p.scale, Math.max(1, 2.4 * p.scale));
    }
  }

  // Sidewalk / bridge deck with warm concrete tone
  const swNearL = project3D(-SW, 0, ZN, camX, shakeX);
  const swNearR = project3D(SW, 0, ZN, camX, shakeX);
  const swFarL = project3D(-SW, 0, Z_MAX, camX, shakeX);
  const swFarR = project3D(SW, 0, Z_MAX, camX, shakeX);
  const swGrad = ctx.createLinearGradient(0, swFarL.sy, 0, swNearL.sy);
  if (isBridge) {
    swGrad.addColorStop(0, "#C9B79A");
    swGrad.addColorStop(1, "#8E9AAE");
  } else if (isTeen) {
    swGrad.addColorStop(0, "#5A4A7E");
    swGrad.addColorStop(1, "#2E2850");
  } else {
    swGrad.addColorStop(0, "#EBD4A8");
    swGrad.addColorStop(1, "#C9B591");
  }
  ctx.fillStyle = swGrad;
  quadPath(ctx, swFarL, swFarR, swNearR, swNearL);
  ctx.fill();

  // Sidewalk expansion joints
  ctx.strokeStyle = isTeen ? "rgba(10,6,30,0.45)" : "rgba(110,84,52,0.35)";
  {
    const jp = 120;
    const first = Math.floor(scrollZ / jp);
    for (let k = first; k < first + Math.ceil(Z_MAX / jp) + 2; k++) {
      const z = k * jp - scrollZ;
      if (z < ZN || z > Z_MAX) continue;
      for (const s of [-1, 1]) {
        const a = project3D(s * ROAD_HALF_3D, 0, z, camX, shakeX);
        const b = project3D(s * SW, 0, z, camX, shakeX);
        ctx.lineWidth = Math.max(0.8, 2 * a.scale);
        ctx.beginPath();
        ctx.moveTo(a.sx, a.sy);
        ctx.lineTo(b.sx, b.sy);
        ctx.stroke();
      }
    }
  }

  // Weathered multi-tone asphalt (hazy far -> deep near)
  const rNearL = project3D(-ROAD_HALF_3D, 0, ZN, camX, shakeX);
  const rNearR = project3D(ROAD_HALF_3D, 0, ZN, camX, shakeX);
  const rFarL = project3D(-ROAD_HALF_3D, 0, Z_MAX, camX, shakeX);
  const rFarR = project3D(ROAD_HALF_3D, 0, Z_MAX, camX, shakeX);
  const rg = ctx.createLinearGradient(0, rFarL.sy, 0, rNearL.sy);
  if (isBridge) {
    rg.addColorStop(0, "#7C7F8E");
    rg.addColorStop(0.5, "#3F4558");
    rg.addColorStop(1, "#262B3A");
  } else if (isTeen) {
    rg.addColorStop(0, "#5A4478");
    rg.addColorStop(0.5, "#271F47");
    rg.addColorStop(1, "#0F0E26");
  } else {
    rg.addColorStop(0, "#8E8A90");
    rg.addColorStop(0.5, "#4A4D58");
    rg.addColorStop(1, "#2B2E37");
  }
  ctx.fillStyle = rg;
  quadPath(ctx, rFarL, rFarR, rNearR, rNearL);
  ctx.fill();

  // Asphalt patches, tar seams & oil stains (scroll with the road)
  {
    const P = 210;
    const first = Math.floor(scrollZ / P);
    for (let k = first; k < first + Math.ceil(Z_MAX / P) + 2; k++) {
      const zc = k * P - scrollZ;
      for (let j = 0; j < 3; j++) {
        const hv = hash01(k * 3 + j);
        const z0 = Math.max(ZN, zc + j * 70);
        const z1 = Math.min(Z_MAX, zc + j * 70 + 40 + hv * 50);
        if (z1 <= z0) continue;
        const cx = (hash01(k * 5 + j + 2) - 0.5) * 480;
        const hw = 30 + hv * 50;
        ctx.fillStyle = hv > 0.5 ? "rgba(0,0,0,0.11)" : "rgba(255,240,220,0.045)";
        quadPath(
          ctx,
          project3D(cx - hw, 0, z1, camX, shakeX),
          project3D(cx + hw, 0, z1, camX, shakeX),
          project3D(cx + hw, 0, z0, camX, shakeX),
          project3D(cx - hw, 0, z0, camX, shakeX)
        );
        ctx.fill();
      }
      // transverse tar seam
      const zs = k * P + 100 - scrollZ;
      if (zs > ZN && zs < Z_MAX) {
        const a = project3D(-ROAD_HALF_3D, 0, zs, camX, shakeX);
        const b = project3D(ROAD_HALF_3D, 0, zs, camX, shakeX);
        ctx.strokeStyle = "rgba(0,0,0,0.3)";
        ctx.lineWidth = Math.max(0.8, 2.4 * a.scale);
        ctx.beginPath();
        ctx.moveTo(a.sx, a.sy);
        ctx.lineTo(b.sx, b.sy);
        ctx.stroke();
      }
    }
  }

  // Long golden-hour shadow cast across the left lane
  {
    const sh = ctx.createLinearGradient(rFarL.sx, 0, rFarL.sx + 120, 0);
    sh.addColorStop(0, "rgba(14,10,40,0.30)");
    sh.addColorStop(1, "rgba(14,10,40,0)");
    ctx.fillStyle = sh;
    quadPath(
      ctx,
      project3D(-ROAD_HALF_3D, 0, Z_MAX, camX, shakeX),
      project3D(-ROAD_HALF_3D + 120, 0, Z_MAX, camX, shakeX),
      project3D(-ROAD_HALF_3D + 120, 0, ZN, camX, shakeX),
      project3D(-ROAD_HALF_3D, 0, ZN, camX, shakeX)
    );
    ctx.fill();
  }

  // Raised curbs (sunlit top + shaded face)
  for (const s of [-1, 1]) {
    const nT = project3D(s * ROAD_HALF_3D, 9, ZN, camX, shakeX);
    const fT = project3D(s * ROAD_HALF_3D, 9, Z_MAX, camX, shakeX);
    const nT2 = project3D(s * (ROAD_HALF_3D + 12), 9, ZN, camX, shakeX);
    const fT2 = project3D(s * (ROAD_HALF_3D + 12), 9, Z_MAX, camX, shakeX);
    ctx.fillStyle = isTeen ? "#6C5C96" : "#F4E6C6";
    quadPath(ctx, fT, fT2, nT2, nT);
    ctx.fill();
    ctx.fillStyle = isTeen ? "#1A1236" : "#8C7C66";
    quadPath(ctx, project3D(s * ROAD_HALF_3D, 0, Z_MAX, camX, shakeX), fT, nT, project3D(s * ROAD_HALF_3D, 0, ZN, camX, shakeX));
    ctx.fill();
  }

  // Crisp road edge lines
  ctx.strokeStyle = isTeen ? "#7FE9FF" : "#F8E8B0";
  ctx.lineWidth = 3;
  for (const s of [-1, 1]) {
    const a = project3D(s * (ROAD_HALF_3D - 12), 0, Z_MAX, camX, shakeX);
    const b = project3D(s * (ROAD_HALF_3D - 12), 0, ZN, camX, shakeX);
    ctx.beginPath();
    ctx.moveTo(a.sx, a.sy);
    ctx.lineTo(b.sx, b.sy);
    ctx.stroke();
  }

  // Perspective dashed lane dividers (locked 1:1 to eng.scrollY * 2.25!)
  const dashPeriodZ = 160;
  const zOffset = scrollZ % dashPeriodZ;
  ctx.strokeStyle = isTeen ? "#B5EEFF" : "#FFF6DC";
  for (const laneEdgeX of [-150, 0, 150]) {
    for (let z = Z_MAX; z > -60; z -= dashPeriodZ) {
      const z1 = z - zOffset;
      const z0 = z1 - 76;
      if (z1 < -80 || z0 > Z_MAX) continue;
      const p0 = project3D(laneEdgeX, 0, Math.max(-80, z0), camX, shakeX);
      const p1 = project3D(laneEdgeX, 0, Math.min(Z_MAX, z1), camX, shakeX);
      ctx.lineWidth = Math.max(1.4, 6.5 * p0.scale);
      ctx.beginPath();
      ctx.moveTo(p0.sx, p0.sy);
      ctx.lineTo(p1.sx, p1.sy);
      ctx.stroke();
    }
  }

  // Street trees & warm streetlights along both sidewalks
  if (!isBridge) {
    const P = 340;
    const first = Math.floor(scrollZ / P);
    const items: { z: number; s: number; kind: number }[] = [];
    for (let k = first - 1; k < first + Math.ceil(Z_MAX / P) + 2; k++) {
      for (const s of [-1, 1]) {
        const z = k * P + (s > 0 ? 170 : 0) - scrollZ;
        if (z < -60 || z > Z_MAX) continue;
        items.push({ z, s, kind: (k + (s > 0 ? 1 : 0)) % 2 });
      }
    }
    items.sort((a, b) => b.z - a.z);
    for (const it of items) {
      const x = it.s * (ROAD_HALF_3D + 26);
      const b = project3D(x, 0, it.z, camX, shakeX);
      if (b.scale < 0.1) continue;
      const sc = b.scale;
      // ground shadow
      fillEll(ctx, b.sx + it.s * 10 * sc, b.sy + 2 * sc, 34 * sc, 8 * sc, "rgba(12,8,30,0.32)");
      if (it.kind === 0 && eng.stage === "adult") {
        // Coastal palm tree
        const topP = project3D(x - it.s * 14, 175, it.z, camX, shakeX);
        ctx.strokeStyle = "#7A5230";
        ctx.lineWidth = Math.max(2.5, 10 * sc);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(b.sx, b.sy);
        ctx.quadraticCurveTo(b.sx - it.s * 18 * sc, (b.sy + topP.sy) / 2, topP.sx, topP.sy);
        ctx.stroke();
        const sway = Math.sin(eng.time * 1.6 + it.z * 0.01) * 4 * sc;
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          const len = (62 + (k % 2) * 14) * sc;
          ctx.strokeStyle = k % 2 ? "#2F8F3E" : "#46B04F";
          ctx.lineWidth = Math.max(2, 7 * sc);
          ctx.beginPath();
          ctx.moveTo(topP.sx, topP.sy);
          ctx.quadraticCurveTo(
            topP.sx + Math.cos(a) * len * 0.5 + sway * 0.5,
            topP.sy - 14 * sc,
            topP.sx + Math.cos(a) * len + sway,
            topP.sy + Math.sin(a) * len * 0.45 + 22 * sc
          );
          ctx.stroke();
        }
        fillEll(ctx, topP.sx - 4 * sc, topP.sy + 7 * sc, 4.5 * sc, 4.5 * sc, "#5A3A1E");
        fillEll(ctx, topP.sx + 5 * sc, topP.sy + 9 * sc, 4.5 * sc, 4.5 * sc, "#5A3A1E");
      } else if (it.kind === 0) {
        const trunkTop = project3D(x, 78, it.z, camX, shakeX);
        ctx.strokeStyle = isTeen ? "#2B1E3A" : "#5A3E2A";
        ctx.lineWidth = Math.max(2, 9 * sc);
        ctx.beginPath();
        ctx.moveTo(b.sx, b.sy);
        ctx.lineTo(trunkTop.sx, trunkTop.sy);
        ctx.stroke();
        const c = project3D(x, 118, it.z, camX, shakeX);
        const dark = isTeen ? "#142B2E" : "#2C5A2A";
        const mid = isTeen ? "#1F4B4A" : "#4C8A38";
        const lit = isTeen ? "#37857A" : "#A6C94E";
        fillEll(ctx, c.sx - 14 * sc, c.sy + 6 * sc, 40 * sc, 34 * sc, dark);
        fillEll(ctx, c.sx + 16 * sc, c.sy + 8 * sc, 38 * sc, 32 * sc, dark);
        fillEll(ctx, c.sx, c.sy - 6 * sc, 44 * sc, 38 * sc, mid);
        fillEll(ctx, c.sx + 14 * sc, c.sy - 14 * sc, 24 * sc, 20 * sc, lit);
      } else {
        const top = project3D(x, 150, it.z, camX, shakeX);
        ctx.strokeStyle = "#2D3040";
        ctx.lineWidth = Math.max(2, 6 * sc);
        ctx.beginPath();
        ctx.moveTo(b.sx, b.sy);
        ctx.lineTo(top.sx, top.sy);
        ctx.lineTo(top.sx - it.s * 40 * sc, top.sy + 4 * sc);
        ctx.stroke();
        const lampX = top.sx - it.s * 40 * sc;
        const lampY = top.sy + 8 * sc;
        const gl = ctx.createRadialGradient(lampX, lampY, 1, lampX, lampY, 70 * sc);
        gl.addColorStop(0, isTeen ? "rgba(255,214,140,0.85)" : "rgba(255,226,160,0.55)");
        gl.addColorStop(1, "rgba(255,200,120,0)");
        ctx.fillStyle = gl;
        ctx.fillRect(lampX - 70 * sc, lampY - 70 * sc, 140 * sc, 140 * sc);
        fillEll(ctx, lampX, lampY, 7 * sc, 4 * sc, "#FFF1C2");
      }
    }
  }

  // Full-Grown Adult: private yachts docked along the coast
  if (eng.stage === "adult") {
    const YP = 560;
    const yfirst = Math.floor(scrollZ / YP);
    const ys: { z: number; k: number }[] = [];
    for (let k = yfirst - 1; k < yfirst + Math.ceil(Z_MAX / YP) + 2; k++) {
      const z = k * YP + 120 - scrollZ;
      if (z < -60 || z > Z_MAX) continue;
      ys.push({ z, k });
    }
    ys.sort((a, b) => b.z - a.z);
    for (const y of ys) {
      const j0 = project3D(SW + 95, 0, y.z + 14, camX, shakeX);
      const j1 = project3D(SW + 300, 0, y.z + 14, camX, shakeX);
      const j2 = project3D(SW + 300, 0, y.z - 14, camX, shakeX);
      const j3 = project3D(SW + 95, 0, y.z - 14, camX, shakeX);
      ctx.fillStyle = "#B98340";
      quadPath(ctx, j0, j1, j2, j3);
      ctx.fill();
      const p = project3D(SW + 360 + (y.k % 2) * 60, 0, y.z, camX, shakeX);
      if (p.scale >= 0.1) drawDockedYacht(ctx, p.sx, p.sy + 2, p.scale * 1.25);
    }
  }

  // Rising Suspension Bridge Towers, railings & Cables
  if (isBridge) {
    for (const s of [-1, 1]) {
      const a = project3D(s * (ROAD_HALF_3D + 18), 30, Z_MAX, camX, shakeX);
      const b = project3D(s * (ROAD_HALF_3D + 18), 30, ZN, camX, shakeX);
      ctx.strokeStyle = "#C0422B";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.stroke();
    }
    const towerPeriod = 460;
    const tzOff = scrollZ % towerPeriod;
    for (let tz = Z_MAX; tz > -40; tz -= towerPeriod) {
      const z = tz - tzOff;
      if (z < -20 || z > Z_MAX) continue;
      for (const sideX of [-ROAD_HALF_3D - 36, ROAD_HALF_3D + 36]) {
        const b = project3D(sideX, 0, z, camX, shakeX);
        const top = project3D(sideX, 230, z, camX, shakeX);
        const tg = ctx.createLinearGradient(b.sx - 8 * b.scale, 0, b.sx + 8 * b.scale, 0);
        tg.addColorStop(0, "#E2603F");
        tg.addColorStop(1, "#8E2A1A");
        ctx.strokeStyle = tg;
        ctx.lineWidth = Math.max(3, 15 * b.scale);
        ctx.beginPath();
        ctx.moveTo(b.sx, b.sy);
        ctx.lineTo(top.sx, top.sy);
        ctx.stroke();
        fillEll(ctx, top.sx, top.sy, Math.max(2, 7 * b.scale), Math.max(2, 7 * b.scale), "#FFE9A8");
      }
      const tL = project3D(-ROAD_HALF_3D - 36, 210, z, camX, shakeX);
      const tR = project3D(ROAD_HALF_3D + 36, 210, z, camX, shakeX);
      ctx.strokeStyle = "#C0422B";
      ctx.lineWidth = Math.max(2, 10 * tL.scale);
      ctx.beginPath();
      ctx.moveTo(tL.sx, tL.sy);
      ctx.lineTo(tR.sx, tR.sy);
      ctx.stroke();
    }
  }

  drawSidewalkLife(ctx, eng, camX, shakeX);
}


function drawSidewalkExtra(ctx: CanvasRenderingContext2D, look: string, t: number) {
  const bob = Math.sin(t * 10) * 2;
  if (look === "backpack" || look === "student") {
    ctx.fillStyle = look === "student" ? "#2563EB" : "#DC2626";
    drawRoundedRect(ctx, -18, -58 + bob, 12, 18, 3);
    ctx.fill();
  } else if (look === "balloon") {
    ctx.strokeStyle = "#F8FAFC";
    ctx.beginPath();
    ctx.moveTo(16, -50);
    ctx.lineTo(22, -92 + Math.sin(t * 3) * 4);
    ctx.stroke();
    fillEll(ctx, 22, -100 + Math.sin(t * 3) * 4, 8, 10, "#F472B6");
  } else if (look === "skater") {
    ctx.fillStyle = "#0F172A";
    drawRoundedRect(ctx, -16, 1, 32, 5, 2);
    ctx.fill();
    fillEll(ctx, -10, 7, 3, 3, "#F8FAFC");
    fillEll(ctx, 10, 7, 3, 3, "#F8FAFC");
  } else if (look === "dogwalker") {
    fillEll(ctx, 24, -8, 10, 6, "#A16207");
    fillEll(ctx, 32, -12, 5, 4, "#A16207");
    ctx.strokeStyle = "#FDE68A";
    ctx.beginPath();
    ctx.moveTo(12, -40);
    ctx.lineTo(24, -10);
    ctx.stroke();
  } else if (look === "family") {
    ctx.save();
    ctx.translate(20, 4);
    ctx.scale(0.62, 0.62);
    drawNpc(ctx, "toykid", t + 1, 1);
    ctx.restore();
  } else if (look === "escort") {
    ctx.fillStyle = "#F472B6";
    drawRoundedRect(ctx, 14, -48 + bob, 10, 8, 2);
    ctx.fill();
    ctx.fillStyle = "#FDE047";
    ctx.fillRect(-7, -4, 5, 6);
    ctx.fillRect(3, -4, 5, 6);
  } else if (look === "dealer") {
    ctx.fillStyle = "#16A34A";
    drawRoundedRect(ctx, 16, -46 + bob, 12, 8, 2);
    ctx.fill();
  } else if (look === "exec") {
    ctx.fillStyle = "#111827";
    ctx.fillRect(-3, -64 + bob, 6, 22);
  }
}

function sidewalkNpcLook(look: string): string {
  if (look === "backpack" || look === "balloon" || look === "student" || look === "family" || look === "dogwalker") return "toykid";
  if (look === "hoodie" || look === "skater" || look === "partycrew") return "clout";
  if (look === "peercrowd") return "vip";
  if (look === "jogger" || look === "coastwalker") return "trainer";
  if (look === "commuter" || look === "shopper") return "chef";
  if (look === "exec") return "banker";
  if (look === "escort") return "lovegirl";
  return look;
}

function drawSidewalkLife(
  ctx: CanvasRenderingContext2D,
  eng: GameEngine,
  camX: number,
  shakeX: number
) {
  const cast = sidewalkCastForStage(eng.stage);
  if (cast.length === 0) return;
  const scrollZ = eng.scrollY * 2.25;
  const items: { z: number; side: -1 | 1; look: string; walk: number }[] = [];
  for (const side of [-1, 1] as const) {
    for (let i = 0; i < 8; i++) {
      const z = (((i * 210 + (side > 0 ? 90 : 0) - scrollZ + eng.time * 28) % 1680) + 1680) % 1680;
      if (z < -40 || z > Z_MAX - 30) continue;
      let blocked = false;
      for (const st of eng.stores) {
        if ((st.side === "left" ? -1 : 1) !== side) continue;
        const clearZ = st.escapeExit || isEndlessHighwayEntrance(eng.stage, st.loopBack) ? ENDLESS_RAMP_CLEAR_Z : undefined;
        if (clearZ ? Math.abs(z - toWorldZ(st.y)) < clearZ : drivewayBlocksPedestrian(z, toWorldZ(st.y))) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;
      items.push({
        z,
        side,
        look: cast[(i + (side > 0 ? 3 : 0)) % cast.length],
        walk: eng.time * 8 + i,
      });
    }
  }
  items.sort((a, b) => b.z - a.z);
  for (const it of items) {
    const x = sidewalkWorldX(it.side, 20 + (it.look === "family" ? 2 : 0));
    const p = project3D(x, 0, it.z, camX, shakeX);
    if (p.scale < 0.12) continue;
    ctx.save();
    ctx.translate(p.sx, p.sy);
    ctx.scale(p.scale * 2.35, p.scale * 2.35);
    fillEll(ctx, 0, 3, 22, 6, "rgba(0,0,0,0.28)");
    drawNpc(ctx, sidewalkNpcLook(it.look), it.walk, it.side);
    drawSidewalkExtra(ctx, it.look, it.walk);
    ctx.restore();
  }
}

function drawOceanWakeCast(
  ctx: CanvasRenderingContext2D,
  eng: GameEngine,
  camX: number,
  shakeX: number
) {
  const looks = oceanCastLooks();
  const scrollZ = eng.scrollY * 2.25;
  const items: { z: number; i: number }[] = [];
  for (let i = 0; i < 14; i++) {
    const z = (((i * 160 - scrollZ * 0.92) % 1680) + 1680) % 1680;
    if (z < -30 || z > Z_MAX - 20) continue;
    items.push({ z, i });
  }
  items.sort((a, b) => b.z - a.z);
  for (const it of items) {
    const x = oceanSceneryWorldX(it.i);
    if (Math.abs(x) <= ROAD_HALF_3D && it.z < 520) continue;
    const bob = Math.sin(eng.time * 3.2 + it.i) * 7;
    const sink = 10 + (Math.sin(eng.time * 1.7 + it.i * 0.8) + 1) * 8;
    const p = project3D(x, bob - sink, it.z, camX, shakeX);
    if (p.scale < 0.1) continue;
    const ring = 0.35 + 0.35 * Math.abs(Math.sin(eng.time * 2.4 + it.i));
    ctx.strokeStyle = "rgba(255,255,255," + ring.toFixed(2) + ")";
    ctx.lineWidth = Math.max(1, 2.2 * p.scale);
    ctx.beginPath();
    ctx.ellipse(p.sx, p.sy + 8 * p.scale, 28 * p.scale, 8 * p.scale, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.save();
    ctx.translate(p.sx, p.sy);
    ctx.scale(p.scale * 1.85, p.scale * 1.85);
    ctx.beginPath();
    ctx.rect(-40, -120, 80, 108);
    ctx.clip();
    drawNpc(ctx, looks[it.i % looks.length], eng.time * 6 + it.i, it.i % 2 === 0 ? -1 : 1);
    ctx.restore();
    fillEll(ctx, p.sx, p.sy + 2 * p.scale, 20 * p.scale, 6 * p.scale, "rgba(14,116,144,0.45)");
  }
}


// Every Endless Losing Highway entrance is baited: the matching distractor stands at the road edge
// beside a glowing "TURN THIS WAY" neon arrow pointing into the driveway.
function drawTurnThisWay(
  ctx: CanvasRenderingContext2D,
  side: -1 | 1,
  z: number,
  look: string,
  camX: number,
  shakeX: number,
  xOverride?: number
) {
  const t = performance.now() / 1000;
  const bx = xOverride ?? side * (ROAD_HALF_3D + 22);
  const zz = Math.max(-60, z);
  const pole = project3D(bx, 0, zz, camX, shakeX);
  const board = project3D(bx, 250, zz, camX, shakeX);
  const sc = board.scale;
  if (sc < 0.12) return;
  const on = Math.sin(t * 7) > -0.55;
  const col = Math.sin(t * 3.4) > 0 ? "#FF2E8C" : "#38E0FF";
  // matching distractor at the road edge
  const npc = project3D(bx + side * 44, 0, Math.max(-60, zz + 14), camX, shakeX);
  ctx.save();
  ctx.translate(npc.sx, npc.sy);
  ctx.scale(npc.scale * 1.8, npc.scale * 1.8);
  fillEll(ctx, 0, 3, 30, 8, "rgba(0,0,0,0.3)");
  drawNpc(ctx, look, t, side);
  ctx.restore();
  // neon board
  const w = Math.max(168, Math.min(236, 228 * Math.max(sc, 0.72)));
  const h = Math.max(34, 52 * Math.max(sc, 0.72));
  const boardX = Math.max(w / 2 + 10, Math.min(CW - w / 2 - 10, board.sx));
  const boardY = Math.max(h / 2 + 118, Math.min(CH - 210, board.sy));
  ctx.save();
  ctx.strokeStyle = "#4B3A66";
  ctx.lineWidth = Math.max(2, 5 * sc);
  ctx.beginPath();
  ctx.moveTo(pole.sx, pole.sy);
  ctx.lineTo(boardX, boardY + h / 2);
  ctx.stroke();
  ctx.shadowColor = col;
  ctx.shadowBlur = on ? 22 : 4;
  ctx.fillStyle = "#12061F";
  ctx.strokeStyle = on ? col : "#6B5A88";
  ctx.lineWidth = Math.max(2, 4 * sc);
  drawRoundedRect(ctx, boardX - w / 2, boardY - h / 2, w, h, 12 * sc);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = on ? "#FFF1F7" : "#8B7BA8";
  ctx.font = "900 " + Math.max(13, Math.floor(22 * Math.max(sc, 0.78))) + "px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const nudge = Math.sin(t * 8) * 5 * sc * side;
  ctx.fillText(side < 0 ? "◄ TURN THIS WAY" : "TURN THIS WAY →", boardX + nudge, boardY, w * 0.92);
}

function drawEndlessSideHighway(
  ctx: CanvasRenderingContext2D,
  st: StoreInstance,
  z: number,
  stage: StageMode,
  camX: number,
  shakeX: number
) {
  if (z < -90 || z > Z_MAX - 10) return;
  const side = st.side === "left" ? -1 : 1;
  const ocean = stage === "yacht";
  const inner = side * ROAD_HALF_3D;
  const outer = endlessSideHighwayOuterX(side);
  const zN = z - ENDLESS_SIDE_HIGHWAY_HALF_Z;
  const zF = z + ENDLESS_SIDE_HIGHWAY_HALF_Z;
  const look = st.def.spawnsDistraction ? distractLook(st.def.name) : guideLook(st.def.spawnsGuide);
  const branch = 78;

  drawSideStopBeacon(ctx, side, z, camX, shakeX, st.def.accent || SIDE_STOP_GLOW);
  const shoulder = ocean ? "#CCFBF1" : "#FFE7A3";
  ctx.fillStyle = shoulder;
  quadPath(
    ctx,
    project3D(inner, 0, zF + 36, camX, shakeX),
    project3D(outer + side * 28, 0, zF + branch + 36, camX, shakeX),
    project3D(outer + side * 28, 0, zN - 30, camX, shakeX),
    project3D(inner, 0, zN - 36, camX, shakeX)
  );
  ctx.fill();

  const roadGrad = ctx.createLinearGradient(0, project3D(0, 0, zF, camX, shakeX).sy, 0, project3D(0, 0, zN, camX, shakeX).sy);
  if (ocean) {
    roadGrad.addColorStop(0, "#ECFEFF");
    roadGrad.addColorStop(1, "#0891B2");
  } else {
    roadGrad.addColorStop(0, "#E5E7EB");
    roadGrad.addColorStop(1, "#4B5563");
  }
  ctx.fillStyle = roadGrad;
  quadPath(
    ctx,
    project3D(inner, 0, zF, camX, shakeX),
    project3D(outer, 0, zF + branch, camX, shakeX),
    project3D(outer, 0, zN, camX, shakeX),
    project3D(inner, 0, zN, camX, shakeX)
  );
  ctx.fill();

  const edgePairs: Array<[number, number, number, number]> = [
    [inner, zN, outer, zN],
    [inner, zF, outer, zF + branch],
  ];
  for (const [x0, ez0, x1, ez1] of edgePairs) {
    drawGlowingLaneEdge(
      ctx,
      project3D(x0, 0, ez0, camX, shakeX),
      project3D(x1, 0, ez1, camX, shakeX),
      ocean ? "#F0FDFA" : SIDE_STOP_CURB,
      5.4
    );
  }
  if (!st.visited) {
    drawAnimatedEntryChevrons(ctx, side, inner, outer, z, camX, shakeX, ocean ? "#FDE047" : SIDE_STOP_GLOW);
  }

  ctx.setLineDash([16, 14]);
  ctx.strokeStyle = ocean ? "rgba(255,255,255,0.82)" : "#FDE68A";
  ctx.lineWidth = 2.6;
  for (const t of [0.32, 0.68]) {
    const laneZ0 = zN + (zF - zN) * t;
    const laneZ1 = zN + (zF + branch - zN) * t;
    const a = project3D(inner + side * 16, 0, laneZ0, camX, shakeX);
    const b = project3D(outer - side * 22, 0, laneZ1, camX, shakeX);
    ctx.beginPath();
    ctx.moveTo(a.sx, a.sy);
    ctx.lineTo(b.sx, b.sy);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  ctx.save();
  ctx.fillStyle = ocean ? "#FDE047" : "#FFF7CC";
  ctx.shadowColor = SIDE_STOP_GLOW;
  ctx.shadowBlur = 14;
  for (let i = 0; i < 4; i++) {
    const pulse = sideStopChevronPhase(performance.now(), i);
    ctx.globalAlpha = 0.6 + pulse * 0.4;
    const cx = inner + side * (42 + i * 58);
    const cz = z + 6 + i * 14;
    const tip = project3D(cx + side * 34, 0, cz + 12, camX, shakeX);
    const backA = project3D(cx, 0, cz - 20, camX, shakeX);
    const backB = project3D(cx, 0, cz + 20, camX, shakeX);
    ctx.beginPath();
    ctx.moveTo(tip.sx, tip.sy);
    ctx.lineTo(backA.sx, backA.sy);
    ctx.lineTo(backB.sx, backB.sy);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const lureLooks =
    stage === "kid"
      ? look === "gamer"
        ? ["gamer", "gamer", "toykid"]
        : ["toykid", "candykid", "icekid"]
      : stage === "yacht"
      ? ["scammer", "scammer", "flexer"]
      : [look, look === "vip" ? "lovegirl" : "vip", look === "clout" ? "flexer" : "clout"];
  for (let i = 0; i < lureLooks.length; i++) {
    const lx = side * (ROAD_HALF_3D + 62 + i * 34);
    const lz = z - 28 + i * 30;
    const p = project3D(lx, 0, lz, camX, shakeX);
    if (p.scale < 0.12) continue;
    ctx.save();
    ctx.translate(p.sx, p.sy);
    ctx.scale(p.scale * 2.35, p.scale * 2.35);
    fillEll(ctx, 0, 3, 26, 7, ocean ? "rgba(8,47,73,0.35)" : "rgba(0,0,0,0.3)");
    drawNpc(ctx, lureLooks[i], performance.now() / 1000 + i, side);
    ctx.restore();
  }

  drawTurnThisWay(ctx, side, z - 86, look, camX, shakeX, side * (ROAD_HALF_3D + 78));

  const sign = project3D(outer - side * 36, 92, z + 24, camX, shakeX);
  drawLuminousMarquee(
    ctx,
    storefrontName(st.def.name),
    sign.sx,
    sign.sy,
    Math.max(sign.scale, 0.42),
    st.def.accent || "#FDE047",
    ocean ? "SIDE CHANNEL" : "SIDE HIGHWAY",
    side
  );
  if (!st.visited) drawFarSideStopCue(ctx, side, z, camX, shakeX, st.def.accent || SIDE_STOP_GLOW);
}

function drawEscapeRamp(
  ctx: CanvasRenderingContext2D,
  st: StoreInstance,
  z: number,
  stage: StageMode,
  camX: number,
  shakeX: number
) {
  if (z < -90 || z > Z_MAX - 10) return;
  const side = st.side === "left" ? -1 : 1;
  const ocean = stage === "yacht";
  const inner = side * ROAD_HALF_3D;
  const outer = endlessSideHighwayOuterX(side);
  const zN = z - ENDLESS_SIDE_HIGHWAY_HALF_Z;
  const zF = z + ENDLESS_SIDE_HIGHWAY_HALF_Z;
  const glow = "#4ADE80";

  drawSideStopBeacon(ctx, side, z, camX, shakeX, glow);
  ctx.fillStyle = ocean ? "#CCFBF1" : "#D1FAE5";
  quadPath(
    ctx,
    project3D(inner, 0, zF + 36, camX, shakeX),
    project3D(outer + side * 28, 0, zF + 114, camX, shakeX),
    project3D(outer + side * 28, 0, zN - 30, camX, shakeX),
    project3D(inner, 0, zN - 36, camX, shakeX)
  );
  ctx.fill();
  ctx.fillStyle = ocean ? "#5EEAD4" : "#34D399";
  quadPath(
    ctx,
    project3D(inner, 0, zF, camX, shakeX),
    project3D(outer, 0, zF + 78, camX, shakeX),
    project3D(outer, 0, zN, camX, shakeX),
    project3D(inner, 0, zN, camX, shakeX)
  );
  ctx.fill();
  drawGlowingLaneEdge(
    ctx,
    project3D(inner, 0, zN, camX, shakeX),
    project3D(outer, 0, zN, camX, shakeX),
    "#ECFDF5",
    5.4
  );
  if (!st.visited) {
    drawAnimatedEntryChevrons(ctx, side, inner, outer, z, camX, shakeX, glow);
  }
  const sign = project3D(side * (ROAD_HALF_3D + 78), 150, z + 8, camX, shakeX);
  drawLuminousMarquee(
    ctx,
    storefrontName(st.def.name),
    sign.sx,
    sign.sy,
    Math.max(sign.scale, 0.55),
    glow,
    ocean ? "MERGE BACK" : "BETTER CHOICE",
    side
  );
  if (!st.visited) drawFarSideStopCue(ctx, side, z, camX, shakeX, glow);
}

type StoreMaterial = "brick" | "stone" | "stucco";

function storeMaterial(name: string): StoreMaterial {
  if (name === "LIBRARY" || name === "SCHOOL" || name === "FAST FOOD" || name === "GAS STATION" || name === "TRADE SCHOOL" || name === "CHILDREN IN COLLEGE" || name === "GOING BACK TO SCHOOL") return "brick";
  if (name === "BANK" || name === "CAR SHOP" || name === "BIKE SHOP" || name === "DEAD-END 9-TO-5" || name === "GOOD NEW JOB" || name === "BUSINESS MENTOR" || name === "STARTING BUSINESSES" || name === "CHARTER CLUB" || name === "MEGA-CHURCH" || name === "GUARANTEED RICHES") return "stone";
  return "stucco";
}

function draw3DStoreBuilding(
  ctx: CanvasRenderingContext2D,
  st: StoreInstance,
  z: number,
  isTeen: boolean,
  camX: number,
  shakeX: number
) {
  if (z < -70 || z > Z_MAX - 20) return;

  const isLeft = st.side === "left";
  const sign = isLeft ? -1 : 1;
  const zFront = Math.max(-75, z - 68);
  const zBack = Math.min(Z_MAX, z + 68);
  const innerX = sign * (ROAD_HALF_3D + 56);
  const outerX = sign * (ROAD_HALF_3D + 270);
  const bH = 240;
  const conquered = !!st.def.conquered;

  // Material colors (sunlit on the left side of the street, shaded on the right)
  const mat = storeMaterial(st.def.name);
  let base =
    mat === "brick"
      ? mixHex("#A24E36", st.def.wall, 0.3)
      : mat === "stone"
      ? mixHex("#BDB39E", st.def.wall, 0.28)
      : mixHex("#E4D3AE", st.def.roof, 0.42);
  if (conquered) base = mixHex(base, "#6B7280", 0.55);
  const nightTint = isTeen ? 0.5 : 0;
  const wallLit = mixHex(mixHex(base, "#FFC27A", 0.16), "#241A52", nightTint);
  const wallShade = mixHex(mixHex(base, "#2A1F4A", 0.42), "#120E30", nightTint);
  const innerWallCol = isLeft ? wallLit : wallShade;
  const frontCol = mixHex(mixHex(base, "#2A1F4A", 0.18), "#1B1442", nightTint);
  const trimCol = mixHex(mixHex(base, "#FFF4D6", 0.55), "#5C4C9A", nightTint * 0.8);

  const dNear = Math.max(-75, z - SIDE_STOP_DRIVE_HALF_Z);
  const dFar = Math.min(Z_MAX, z + SIDE_STOP_DRIVE_HALF_Z);
  const aNear = Math.max(-75, z - SIDE_STOP_APRON_HALF_Z);
  const aFar = Math.min(Z_MAX, z + SIDE_STOP_APRON_HALF_Z);
  const apronOuter = sign * (ROAD_HALF_3D + 78);

  drawSideStopBeacon(ctx, sign as -1 | 1, z, camX, shakeX, st.def.accent || SIDE_STOP_GLOW);

  // 1. Concrete apron + asphalt driveway branching from the road to the storefront
  const apRoadN = project3D(sign * ROAD_HALF_3D, 0, aNear, camX, shakeX);
  const apRoadF = project3D(sign * ROAD_HALF_3D, 0, aFar, camX, shakeX);
  const apStoreN = project3D(apronOuter, 0, aNear, camX, shakeX);
  const apStoreF = project3D(apronOuter, 0, aFar, camX, shakeX);
  ctx.fillStyle = isTeen ? "#7C6BB8" : "#FFE7A8";
  quadPath(ctx, apRoadF, apStoreF, apStoreN, apRoadN);
  ctx.fill();

  const dNearRoad = project3D(sign * ROAD_HALF_3D, 0, dNear, camX, shakeX);
  const dFarRoad = project3D(sign * ROAD_HALF_3D, 0, dFar, camX, shakeX);
  const dNearStore = project3D(apronOuter, 0, dNear, camX, shakeX);
  const dFarStore = project3D(apronOuter, 0, dFar, camX, shakeX);
  const dg = ctx.createLinearGradient(0, dFarStore.sy, 0, dNearStore.sy);
  if (st.def.isShop) {
    dg.addColorStop(0, "#60A5FA");
    dg.addColorStop(1, "#1D4ED8");
  } else if (isTeen) {
    dg.addColorStop(0, "#6D5BB0");
    dg.addColorStop(1, "#312E81");
  } else {
    dg.addColorStop(0, "#D1D5DB");
    dg.addColorStop(1, "#6B7280");
  }
  ctx.fillStyle = dg;
  quadPath(ctx, dFarRoad, dFarStore, dNearStore, dNearRoad);
  ctx.fill();

  const curb = st.def.isShop ? "#BAE6FD" : SIDE_STOP_CURB;
  const curbW = Math.max(3.2, 6.4 * dNearRoad.scale);
  drawGlowingLaneEdge(ctx, dFarRoad, dFarStore, curb, curbW);
  drawGlowingLaneEdge(ctx, dNearRoad, dNearStore, SIDE_STOP_GLOW, curbW);
  drawGlowingLaneEdge(
    ctx,
    project3D(sign * ROAD_HALF_3D, 0, aNear, camX, shakeX),
    project3D(apronOuter, 0, aNear, camX, shakeX),
    SIDE_STOP_BEACON,
    Math.max(2.4, 4.4 * dNearRoad.scale)
  );
  drawGlowingLaneEdge(
    ctx,
    project3D(sign * ROAD_HALF_3D, 0, aFar, camX, shakeX),
    project3D(apronOuter, 0, aFar, camX, shakeX),
    SIDE_STOP_BEACON,
    Math.max(2.4, 4.4 * dNearRoad.scale)
  );

  if (!conquered) {
    drawAnimatedEntryChevrons(
      ctx,
      sign as -1 | 1,
      sign * ROAD_HALF_3D,
      apronOuter,
      z,
      camX,
      shakeX,
      st.def.isShop ? "#FDE047" : SIDE_STOP_GLOW
    );
  }

  // Building contact shadow on the sidewalk
  const shadowW = 36;
  const sNearIn = project3D(innerX - sign * shadowW, 0, zFront, camX, shakeX);
  const sFarIn = project3D(innerX - sign * shadowW, 0, zBack, camX, shakeX);
  const sNearW = project3D(innerX, 0, zFront, camX, shakeX);
  const sFarW = project3D(innerX, 0, zBack, camX, shakeX);
  ctx.fillStyle = "rgba(10,6,30," + (isLeft ? "0.18" : "0.32") + ")";
  quadPath(ctx, sFarIn, sFarW, sNearW, sNearIn);
  ctx.fill();

  // 2. 3D Building Box Vertices
  const bFI = project3D(innerX, 0, zFront, camX, shakeX);
  const tFI = project3D(innerX, bH, zFront, camX, shakeX);
  const bFO = project3D(outerX, 0, zFront, camX, shakeX);
  const tFO = project3D(outerX, bH, zFront, camX, shakeX);
  const bBI = project3D(innerX, 0, zBack, camX, shakeX);
  const tBI = project3D(innerX, bH, zBack, camX, shakeX);
  const tBO = project3D(outerX, bH, zBack, camX, shakeX);

  // Inner street-facing wall (receding in perspective) with material shading
  const wg = ctx.createLinearGradient(0, tBI.sy, 0, bFI.sy);
  wg.addColorStop(0, mixHex(innerWallCol, "#1A1230", 0.14));
  wg.addColorStop(1, innerWallCol);
  ctx.fillStyle = wg;
  quadPath(ctx, bFI, tFI, tBI, bBI);
  ctx.fill();

  // Brick / stone courses
  if (mat !== "stucco") {
    const step = mat === "brick" ? 9 : 26;
    ctx.strokeStyle = mat === "brick" ? "rgba(40,16,10,0.26)" : "rgba(60,50,40,0.28)";
    ctx.lineWidth = Math.max(0.6, 1.1 * bFI.scale);
    ctx.beginPath();
    for (let h = step; h < bH; h += step) {
      const a = project3D(innerX, h, zFront, camX, shakeX);
      const b = project3D(innerX, h, zBack, camX, shakeX);
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
    }
    ctx.stroke();
  }

  // Recessed dark-glass windows with warm interior light & diagonal reflections
  const drawWallWindow = (h0: number, h1: number, za: number, zb: number) => {
    const f1 = project3D(innerX, h0 - 4, za - 4, camX, shakeX);
    const f2 = project3D(innerX, h1 + 4, za - 4, camX, shakeX);
    const f3 = project3D(innerX, h1 + 4, zb + 4, camX, shakeX);
    const f4 = project3D(innerX, h0 - 4, zb + 4, camX, shakeX);
    ctx.fillStyle = trimCol;
    quadPath(ctx, f1, f2, f3, f4);
    ctx.fill();
    const p1 = project3D(innerX, h0, za, camX, shakeX);
    const p2 = project3D(innerX, h1, za, camX, shakeX);
    const p3 = project3D(innerX, h1, zb, camX, shakeX);
    const p4 = project3D(innerX, h0, zb, camX, shakeX);
    const gg = ctx.createLinearGradient(0, Math.min(p2.sy, p3.sy), 0, Math.max(p1.sy, p4.sy));
    if (conquered) {
      gg.addColorStop(0, "#1E2430");
      gg.addColorStop(1, "#4B5563");
    } else if (isTeen) {
      gg.addColorStop(0, "#1B1240");
      gg.addColorStop(0.55, "#B2457F");
      gg.addColorStop(1, "#FFB35C");
    } else {
      gg.addColorStop(0, "#1A2232");
      gg.addColorStop(0.5, "#5A4A3A");
      gg.addColorStop(1, "#FFC46B");
    }
    ctx.fillStyle = gg;
    quadPath(ctx, p1, p2, p3, p4);
    ctx.fill();
    // diagonal sky reflection
    ctx.save();
    quadPath(ctx, p1, p2, p3, p4);
    ctx.clip();
    const minX = Math.min(p1.sx, p2.sx, p3.sx, p4.sx);
    const maxX = Math.max(p1.sx, p2.sx, p3.sx, p4.sx);
    const minY = Math.min(p1.sy, p2.sy, p3.sy, p4.sy);
    const maxY = Math.max(p1.sy, p2.sy, p3.sy, p4.sy);
    const w = maxX - minX;
    ctx.fillStyle = "rgba(255,255,255,0.17)";
    ctx.beginPath();
    ctx.moveTo(minX + w * 0.4, minY);
    ctx.lineTo(minX + w * 0.72, minY);
    ctx.lineTo(minX + w * 0.32, maxY);
    ctx.lineTo(minX, maxY);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  const span = zBack - zFront;
  drawWallWindow(24, 92, zFront + span * 0.1, zFront + span * 0.4);
  drawWallWindow(24, 92, zFront + span * 0.6, zFront + span * 0.9);
  drawWallWindow(140, 205, zFront + span * 0.1, zFront + span * 0.4);
  drawWallWindow(140, 205, zFront + span * 0.6, zFront + span * 0.9);
  // Door (warm light inside)
  {
    const d1 = project3D(innerX, 0, z - 11, camX, shakeX);
    const d2 = project3D(innerX, 74, z - 11, camX, shakeX);
    const d3 = project3D(innerX, 74, z + 11, camX, shakeX);
    const d4 = project3D(innerX, 0, z + 11, camX, shakeX);
    ctx.fillStyle = trimCol;
    quadPath(ctx, d1, d2, d3, d4);
    ctx.fill();
    const e1 = project3D(innerX, 0, z - 8, camX, shakeX);
    const e2 = project3D(innerX, 68, z - 8, camX, shakeX);
    const e3 = project3D(innerX, 68, z + 8, camX, shakeX);
    const e4 = project3D(innerX, 0, z + 8, camX, shakeX);
    ctx.fillStyle = conquered ? "#374151" : "#FFD98A";
    quadPath(ctx, e1, e2, e3, e4);
    ctx.fill();
  }

  // Awning shadow on the wall + striped awning with ground-side valance
  {
    const sh1 = project3D(innerX, 62, zFront + 8, camX, shakeX);
    const sh2 = project3D(innerX, 104, zFront + 8, camX, shakeX);
    const sh3 = project3D(innerX, 104, zBack - 8, camX, shakeX);
    const sh4 = project3D(innerX, 62, zBack - 8, camX, shakeX);
    ctx.fillStyle = "rgba(10,6,30,0.26)";
    quadPath(ctx, sh1, sh2, sh3, sh4);
    ctx.fill();
    const stripes = 8;
    const outX = innerX - sign * 28;
    for (let i = 0; i < stripes; i++) {
      const za = zFront + 6 + ((span - 12) * i) / stripes;
      const zb = zFront + 6 + ((span - 12) * (i + 1)) / stripes;
      const aCol = i % 2 === 0 ? st.def.accent : "#F6F0E2";
      ctx.fillStyle = conquered ? (i % 2 === 0 ? "#64748B" : "#CBD5E1") : isTeen ? mixHex(aCol, "#1B1442", 0.3) : aCol;
      quadPath(
        ctx,
        project3D(innerX, 106, za, camX, shakeX),
        project3D(outX, 88, za, camX, shakeX),
        project3D(outX, 88, zb, camX, shakeX),
        project3D(innerX, 106, zb, camX, shakeX)
      );
      ctx.fill();
      ctx.fillStyle = "rgba(10,6,30,0.38)";
      quadPath(
        ctx,
        project3D(outX, 88, za, camX, shakeX),
        project3D(outX, 80, za, camX, shakeX),
        project3D(outX, 80, zb, camX, shakeX),
        project3D(outX, 88, zb, camX, shakeX)
      );
      ctx.fill();
    }
  }

  // Roof cornice ledge on the street wall
  ctx.fillStyle = trimCol;
  quadPath(
    ctx,
    project3D(innerX, bH - 12, zFront, camX, shakeX),
    project3D(innerX, bH, zFront, camX, shakeX),
    project3D(innerX, bH, zBack, camX, shakeX),
    project3D(innerX, bH - 12, zBack, camX, shakeX)
  );
  ctx.fill();
  ctx.fillStyle = mixHex(trimCol, "#1A1230", 0.45);
  quadPath(
    ctx,
    project3D(innerX - sign * 10, bH - 12, zFront, camX, shakeX),
    project3D(innerX, bH - 12, zFront, camX, shakeX),
    project3D(innerX, bH - 12, zBack, camX, shakeX),
    project3D(innerX - sign * 10, bH - 12, zBack, camX, shakeX)
  );
  ctx.fill();
  if (isTeen && !conquered) {
    ctx.strokeStyle = st.def.accent;
    ctx.lineWidth = Math.max(1.4, 3 * bFI.scale);
    ctx.beginPath();
    const n1 = project3D(innerX - sign * 10, bH - 6, zFront, camX, shakeX);
    const n2 = project3D(innerX - sign * 10, bH - 6, zBack, camX, shakeX);
    ctx.moveTo(n1.sx, n1.sy);
    ctx.lineTo(n2.sx, n2.sy);
    ctx.stroke();
  }

  // Front facade facing the approaching player
  const fg = ctx.createLinearGradient(0, tFI.sy, 0, bFI.sy);
  fg.addColorStop(0, mixHex(frontCol, "#1A1230", 0.15));
  fg.addColorStop(1, frontCol);
  ctx.fillStyle = fg;
  quadPath(ctx, bFI, bFO, tFO, tFI);
  ctx.fill();
  if (mat !== "stucco") {
    const step = mat === "brick" ? 9 : 26;
    ctx.strokeStyle = "rgba(20,10,10,0.22)";
    ctx.lineWidth = Math.max(0.6, 1.1 * bFI.scale);
    ctx.beginPath();
    for (let h = step; h < bH; h += step) {
      const a = project3D(innerX, h, zFront, camX, shakeX);
      const b = project3D(outerX, h, zFront, camX, shakeX);
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
    }
    ctx.stroke();
  }
  // Front windows (two floors, lit)
  for (const [h0, h1] of [[26, 88], [140, 200]]) {
    for (const u of [0.14, 0.58]) {
      const xa = innerX + (outerX - innerX) * u;
      const xb = innerX + (outerX - innerX) * (u + 0.28);
      const q1 = project3D(xa, h0, zFront, camX, shakeX);
      const q2 = project3D(xa, h1, zFront, camX, shakeX);
      const q3 = project3D(xb, h1, zFront, camX, shakeX);
      const q4 = project3D(xb, h0, zFront, camX, shakeX);
      ctx.fillStyle = trimCol;
      ctx.fillRect(Math.min(q1.sx, q4.sx) - 2, Math.min(q2.sy, q3.sy) - 2, Math.abs(q4.sx - q1.sx) + 4, Math.abs(q1.sy - q2.sy) + 4);
      const wgr = ctx.createLinearGradient(0, q2.sy, 0, q1.sy);
      wgr.addColorStop(0, "#1A2232");
      wgr.addColorStop(1, conquered ? "#4B5563" : isTeen ? "#FF9E6B" : "#FFC46B");
      ctx.fillStyle = wgr;
      quadPath(ctx, q1, q2, q3, q4);
      ctx.fill();
    }
  }

  // Roof cap with parapet
  ctx.save();
  ctx.shadowColor = conquered ? "#94A3B8" : st.def.accent || SIDE_STOP_GLOW;
  ctx.shadowBlur = 18;
  ctx.fillStyle = mixHex(st.def.roof, "#FFFFFF", conquered ? 0.08 : 0.18);
  quadPath(ctx, tFI, tFO, tBO, tBI);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = conquered ? "rgba(226,232,240,0.7)" : SIDE_STOP_CURB;
  ctx.lineWidth = Math.max(2, 3.4 * bFI.scale);
  ctx.beginPath();
  ctx.moveTo(tFI.sx, tFI.sy);
  ctx.lineTo(tFO.sx, tFO.sy);
  ctx.stroke();

  const signCx = (tFI.sx + tFO.sx) / 2;
  const signCy = tFI.sy - 28 * Math.max(bFI.scale, 0.45);
  const subtitle = st.def.isShop
    ? "PULL IN • UPGRADES"
    : conquered
    ? "OLD STORE • CONQUERED"
    : storefrontTagline(st.def.name);
  drawLuminousMarquee(
    ctx,
    storefrontName(st.def.name),
    signCx,
    signCy,
    bFI.scale,
    st.def.isShop ? "#FDE047" : conquered ? "#94A3B8" : st.def.accent,
    subtitle,
    isLeft ? -1 : 1
  );

  if (st.loopBack && !st.visited && !conquered) {
    const look = st.def.spawnsDistraction ? distractLook(st.def.name) : guideLook(st.def.spawnsGuide);
    drawTurnThisWay(ctx, isLeft ? -1 : 1, z - 92, look, camX, shakeX);
  }
  if (!st.visited && !conquered) {
    drawFarSideStopCue(ctx, isLeft ? -1 : 1, z, camX, shakeX, st.def.accent || SIDE_STOP_GLOW);
  }
}

function draw3DStandingEntity(
  ctx: CanvasRenderingContext2D,
  obs: Obstacle,
  sx: number,
  sy: number,
  sc: number,
  t: number
) {
  if (sc < 0.14) return;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(sc * 1.5, sc * 1.5);

  if (obs.kind === "pothole") {
    // Deep shadowed cracked pothole with broken-asphalt rim
    fillEll(ctx, 2, 3, 62, 22, "rgba(0,0,0,0.25)");
    ctx.fillStyle = "#3A3C44";
    ctx.strokeStyle = "#9094A0";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const jit = 0.86 + hash01(obs.id * 7 + i) * 0.28;
      const px = Math.cos(a) * 50 * jit;
      const py = Math.sin(a) * 17 * jit;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    const hole = ctx.createRadialGradient(0, 2, 2, 0, 2, 38);
    hole.addColorStop(0, "#000000");
    hole.addColorStop(0.7, "#0C0D12");
    hole.addColorStop(1, "#1E2028");
    ctx.fillStyle = hole;
    ctx.beginPath();
    ctx.ellipse(1, 2, 38, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    // lit far lip + cracks radiating out
    ctx.strokeStyle = "rgba(255,226,170,0.45)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(1, 0, 38, 12, 0, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    ctx.strokeStyle = "#14161C";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = hash01(obs.id * 3 + i) * Math.PI * 2;
      ctx.moveTo(Math.cos(a) * 46, Math.sin(a) * 15);
      ctx.lineTo(Math.cos(a + 0.12) * 66, Math.sin(a + 0.12) * 22);
    }
    ctx.stroke();
    ctx.fillStyle = "#6B6E78";
    for (let i = 0; i < 7; i++) {
      const a = hash01(obs.id + i * 5) * Math.PI * 2;
      ctx.fillRect(Math.cos(a) * 54, Math.sin(a) * 18, 3, 2);
    }
  } else if (obs.kind === "cone") {
    // Reflective orange traffic cone with soft shadow
    fillEll(ctx, -16, 3, 40, 8, "rgba(0,0,0,0.30)");
    ctx.fillStyle = "#1B1B22";
    drawRoundedRect(ctx, -23, -9, 46, 13, 3);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.fillRect(-21, -9, 42, 3);
    const cg = ctx.createLinearGradient(-17, 0, 17, 0);
    cg.addColorStop(0, "#E8650F");
    cg.addColorStop(0.4, "#FFA04D");
    cg.addColorStop(1, "#B5420A");
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.moveTo(-3, -64);
    ctx.lineTo(3, -64);
    ctx.lineTo(17, -8);
    ctx.lineTo(-17, -8);
    ctx.closePath();
    ctx.fill();
    const coneHw = (yy: number) => 3 + (14 * (yy + 64)) / 56;
    for (const [y0, y1] of [[-46, -36], [-30, -21]]) {
      const w0 = coneHw(y0);
      const w1 = coneHw(y1);
      const bg = ctx.createLinearGradient(-w1, 0, w1, 0);
      bg.addColorStop(0, "#D9DEE6");
      bg.addColorStop(0.45, "#FFFFFF");
      bg.addColorStop(1, "#B8BFCB");
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(-w0, y0);
      ctx.lineTo(w0, y0);
      ctx.lineTo(w1, y1);
      ctx.lineTo(-w1, y1);
      ctx.closePath();
      ctx.fill();
    }
  } else if (obs.kind === "barricade") {
    // Yellow/black metal barricade with legs, rails & amber warning lamp
    fillEll(ctx, -18, 3, 74, 10, "rgba(0,0,0,0.30)");
    ctx.strokeStyle = "#5B6372";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-46, -52);
    ctx.lineTo(-56, 2);
    ctx.moveTo(46, -52);
    ctx.lineTo(56, 2);
    ctx.stroke();
    for (const [y0, y1] of [[-62, -44], [-40, -22]]) {
      const bg = ctx.createLinearGradient(0, y0, 0, y1);
      bg.addColorStop(0, "#FFE04A");
      bg.addColorStop(1, "#D99F0B");
      ctx.fillStyle = bg;
      ctx.strokeStyle = "#1F2430";
      ctx.lineWidth = 2.5;
      drawRoundedRect(ctx, -58, y0, 116, y1 - y0, 4);
      ctx.fill();
      ctx.stroke();
      ctx.save();
      drawRoundedRect(ctx, -58, y0, 116, y1 - y0, 4);
      ctx.clip();
      ctx.fillStyle = "#171A22";
      for (let x = -66; x < 62; x += 24) {
        ctx.beginPath();
        ctx.moveTo(x, y0);
        ctx.lineTo(x + 12, y0);
        ctx.lineTo(x + 4, y1);
        ctx.lineTo(x - 8, y1);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      ctx.fillStyle = "rgba(255,255,255,0.28)";
      ctx.fillRect(-56, y0 + 2, 112, 2);
    }
    fillEll(ctx, 0, -68, 11, 7, "rgba(255,170,40,0.38)");
    fillEll(ctx, 0, -66, 5, 4, "#FFB02E");
    } else if (obs.kind === "frozen") {
    // Stationary upright grayscale person on a flat perspective glowing blue clock ring!
    ctx.strokeStyle = "#38E0FF";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 42, 13, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(165, 243, 252, 0.55)";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, 28, 8, 0, 0, Math.PI * 2);
    ctx.stroke();

    const dir = obs.lureEntrance
      ? (obs.pointSide ?? "left") === "left"
        ? 1
        : -1
      : (obs.pointSide ?? "left") === "left"
        ? -1
        : 1;

    // Sculpted stone-gray body with sun-side highlights
    fillEll(ctx, -20, 3, 44, 9, "rgba(0,0,0,0.32)");
    const stoneG = ctx.createLinearGradient(-16, 0, 16, 0);
    stoneG.addColorStop(0, "#8590A0");
    stoneG.addColorStop(0.55, "#C7CED9");
    stoneG.addColorStop(1, "#F0F3F7");
    ctx.fillStyle = "#6B7380";
    drawRoundedRect(ctx, -14, 0, 11, 6, 3);
    ctx.fill();
    drawRoundedRect(ctx, 3, 0, 11, 6, 3);
    ctx.fill();
    ctx.fillStyle = stoneG;
    drawRoundedRect(ctx, -12, -32, 9, 33, 3);
    ctx.fill();
    drawRoundedRect(ctx, 3, -32, 9, 33, 3);
    ctx.fill();
    ctx.strokeStyle = "#5B6472";
    ctx.lineWidth = 1.5;
    ctx.fillStyle = stoneG;
    drawRoundedRect(ctx, -16, -68, 32, 40, 10);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "rgba(60,68,82,0.45)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-8, -56);
    ctx.quadraticCurveTo(0, -48, 8, -56);
    ctx.moveTo(-6, -40);
    ctx.quadraticCurveTo(0, -35, 6, -40);
    ctx.stroke();
    ctx.fillStyle = "#AEB6C2";
    ctx.fillRect(-4, -72, 8, 7);
    ctx.fillStyle = stoneG;
    ctx.beginPath();
    ctx.ellipse(0, -80, 11, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#586170";
    ctx.beginPath();
    ctx.ellipse(0, -86, 11.5, 8, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(60,68,82,0.5)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-5, -80);
    ctx.lineTo(-2, -80);
    ctx.moveTo(2, -80);
    ctx.lineTo(5, -80);
    ctx.stroke();

    // Outstretched pointing arm directly toward matching store!
    ctx.strokeStyle = "#CBD5E1";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(dir * 12, -54);
    ctx.lineTo(dir * 46, -54);
    ctx.stroke();
    ctx.fillStyle = "#38E0FF";
    ctx.beginPath();
    ctx.moveTo(dir * 56, -54);
    ctx.lineTo(dir * 44, -61);
    ctx.lineTo(dir * 44, -47);
    ctx.closePath();
    ctx.fill();

    // Other arm raised UP holding store-specific prop!
    const px = -dir * 24;
    const py = -94;
    ctx.strokeStyle = "#CBD5E1";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-dir * 12, -56);
    ctx.lineTo(px, py + 12);
    ctx.stroke();

    const prop = obs.frozenProp ?? "balloons";
    ctx.save();
    ctx.translate(px, py);
    if (prop === "balloons") {
      ctx.strokeStyle = "#E2E8F0";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, 10);
      ctx.lineTo(-9, -14);
      ctx.moveTo(0, 10);
      ctx.lineTo(9, -16);
      ctx.moveTo(0, 10);
      ctx.lineTo(0, -22);
      ctx.stroke();
      ctx.fillStyle = "#EF4444";
      ctx.beginPath();
      ctx.arc(-9, -16, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FACC15";
      ctx.beginPath();
      ctx.arc(9, -18, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#3B82F6";
      ctx.beginPath();
      ctx.arc(0, -24, 8, 0, Math.PI * 2);
      ctx.fill();
    } else if (prop === "lollipop") {
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 10);
      ctx.lineTo(0, -6);
      ctx.stroke();
      ctx.fillStyle = "#EC4899";
      ctx.strokeStyle = "#FDE047";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -14, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (prop === "icecream") {
      ctx.fillStyle = "#F59E0B";
      ctx.beginPath();
      ctx.moveTo(-7, -4);
      ctx.lineTo(7, -4);
      ctx.lineTo(0, 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#F472B6";
      ctx.beginPath();
      ctx.arc(0, -9, 9, 0, Math.PI * 2);
      ctx.fill();
    } else if (prop === "cash") {
      ctx.fillStyle = "#22C55E";
      ctx.strokeStyle = "#DCFCE7";
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, -14, -14, 28, 16, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#052E16";
      ctx.font = "900 12px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("$", 0, -6);
    } else if (prop === "controller") {
      ctx.fillStyle = "#6366F1";
      ctx.strokeStyle = "#E0E7FF";
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, -14, -12, 28, 15, 5);
      ctx.fill();
      ctx.stroke();
    } else if (prop === "dumbbell") {
      ctx.fillStyle = "#E2E8F0";
      ctx.fillRect(-12, -8, 24, 5);
      ctx.fillStyle = "#334155";
      ctx.fillRect(-16, -14, 6, 17);
      ctx.fillRect(10, -14, 6, 17);
    } else {
      ctx.fillStyle = "#FACC15";
      ctx.strokeStyle = "#78350F";
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, -12, -12, 24, 16, 4);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // Compact tag at feet
    ctx.fillStyle = "#0F1E34";
    ctx.strokeStyle = "#38E0FF";
    ctx.lineWidth = 1.6;
    drawRoundedRect(ctx, -42, 6, 84, 18, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#A5F3FC";
    ctx.font = "800 10px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("STUCK: " + (obs.frozenTag ?? "TIME"), 0, 15);
  } else if (obs.kind === "debt") {
    // Credit Card Debt: giant glowing card on the road (jump it!)
    const pulse = 0.5 + 0.5 * Math.sin(t * 6);
    fillEll(ctx, 2, 3, 62, 14, "rgba(0,0,0,0.38)");
    ctx.save();
    ctx.shadowColor = "#FF2E4D";
    ctx.shadowBlur = 16 + 12 * pulse;
    const cg = ctx.createLinearGradient(-52, -74, 52, -8);
    cg.addColorStop(0, "#1F2937");
    cg.addColorStop(1, "#7F1D1D");
    ctx.fillStyle = cg;
    ctx.strokeStyle = "#FF4D6D";
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, -52, -74, 104, 66, 10);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = "#0B0F1A";
    ctx.fillRect(-52, -62, 104, 13);
    ctx.fillStyle = "#FACC15";
    drawRoundedRect(ctx, -42, -44, 22, 16, 3);
    ctx.fill();
    ctx.fillStyle = "#FFE4E6";
    ctx.font = "900 12px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("DEBT 29.9% APR", -14, -35);
    ctx.fillStyle = "#FCA5A5";
    ctx.font = "800 9px system-ui, sans-serif";
    ctx.fillText("•••• •••• •••• 0000", -42, -17);
    ctx.fillStyle = "#FF4D6D";
    ctx.font = "900 20px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("-$$$", 0, -90 - Math.abs(Math.sin(t * 4)) * 8);
  } else if (obs.kind === "scandal") {
    // SCANDAL: flashing paparazzi cameras (jump or dodge!)
    fillEll(ctx, 0, 3, 70, 12, "rgba(0,0,0,0.34)");
    const sxs = [-40, 0, 40];
    const bodyCols = ["#334155", "#7C2D12", "#1E293B"];
    for (let i = 0; i < 3; i++) {
      const x = sxs[i];
      ctx.fillStyle = bodyCols[i];
      drawRoundedRect(ctx, x - 10, -46, 20, 44, 6);
      ctx.fill();
      ctx.fillStyle = "#F0C9A0";
      ctx.beginPath();
      ctx.arc(x, -56, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#0B1220";
      drawRoundedRect(ctx, x - 14, -64, 28, 16, 3);
      ctx.fill();
      ctx.fillStyle = "#38BDF8";
      ctx.beginPath();
      ctx.arc(x, -56, 5.4, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 3; i++) {
      if (Math.sin(t * 13 + i * 2.1) > 0.35) {
        const x = sxs[i];
        const fg = ctx.createRadialGradient(x, -56, 2, x, -56, 52);
        fg.addColorStop(0, "rgba(255,255,255,0.95)");
        fg.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(x, -56, 52, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = "#DC2626";
    drawRoundedRect(ctx, -46, -108, 92, 22, 6);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "900 15px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("SCANDAL!", 0, -97);
  } else if (obs.kind === "takeover") {
    // AGGRESSIVE TAKEOVER: dark corporate shark barricade
    const pulse = 0.5 + 0.5 * Math.sin(t * 5);
    fillEll(ctx, 0, 3, 70, 12, "rgba(0,0,0,0.38)");
    ctx.save();
    ctx.shadowColor = "#EF4444";
    ctx.shadowBlur = 8 + 10 * pulse;
    ctx.fillStyle = "#0B1220";
    ctx.strokeStyle = "#94A3B8";
    ctx.lineWidth = 2.4;
    drawRoundedRect(ctx, -62, -40, 124, 36, 5);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = "#475569";
    ctx.beginPath();
    ctx.moveTo(-18, -40);
    ctx.quadraticCurveTo(-8, -88, 14, -104);
    ctx.quadraticCurveTo(10, -72, 28, -40);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#CBD5E1";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = "#F8FAFC";
    for (let x = -58; x < 56; x += 14) {
      ctx.beginPath();
      ctx.moveTo(x, -40);
      ctx.lineTo(x + 7, -27);
      ctx.lineTo(x + 14, -40);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = "#111827";
    drawRoundedRect(ctx, -46, -62, 28, 18, 3);
    ctx.fill();
    ctx.strokeStyle = "#94A3B8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-38, -62);
    ctx.lineTo(-38, -68);
    ctx.lineTo(-26, -68);
    ctx.lineTo(-26, -62);
    ctx.stroke();
    ctx.fillStyle = "#EF4444";
    ctx.font = "900 11px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("HOSTILE TAKEOVER", 0, -17);
  } else if (obs.kind === "foreclosure") {
    // FORECLOSURE / BANKRUPTCY: bold red notice board on posts
    const pulse = 0.5 + 0.5 * Math.sin(t * 6);
    fillEll(ctx, 0, 3, 66, 11, "rgba(0,0,0,0.36)");
    ctx.strokeStyle = "#374151";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-44, 0);
    ctx.lineTo(-44, -52);
    ctx.moveTo(44, 0);
    ctx.lineTo(44, -52);
    ctx.stroke();
    ctx.save();
    ctx.shadowColor = "#FF2E4D";
    ctx.shadowBlur = 10 + 12 * pulse;
    ctx.fillStyle = "#DC2626";
    ctx.strokeStyle = "#FEE2E2";
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, -66, -100, 132, 54, 6);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "900 17px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("FORECLOSURE", 0, -82, 120);
    ctx.fillStyle = "#FEE2E2";
    ctx.font = "800 12px system-ui, sans-serif";
    ctx.fillText("BANKRUPTCY", 0, -62, 120);
    ctx.fillStyle = "#FACC15";
    ctx.fillRect(-66, -48, 132, 4);
  } else if (obs.kind === "divorce") {
    // DIVORCE: torn paperwork, broken heart & gavel (heavy asset split)
    fillEll(ctx, 0, 3, 66, 11, "rgba(0,0,0,0.34)");
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.translate(s * 10, -34);
      ctx.rotate(s * 0.1);
      ctx.fillStyle = "#F8FAFC";
      ctx.strokeStyle = "#64748B";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.lineTo(s * 50, -34);
      ctx.lineTo(s * 50, 32);
      ctx.lineTo(0, 32);
      ctx.lineTo(s * -4, 20);
      ctx.lineTo(0, 8);
      ctx.lineTo(s * -4, -6);
      ctx.lineTo(0, -18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#CBD5E1";
      for (let k = 0; k < 4; k++) ctx.fillRect(s > 0 ? 6 : -44, -16 + k * 11, 38, 3);
      ctx.restore();
    }
    ctx.fillStyle = "#7F1D1D";
    ctx.font = "900 14px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("DIVORCE", 0, -58);
    ctx.font = "900 30px system-ui, sans-serif";
    ctx.fillText("💔", 0, -92 - Math.abs(Math.sin(t * 4)) * 5);
    ctx.save();
    ctx.translate(46, -20);
    ctx.rotate(-0.5 + Math.sin(t * 6) * 0.12);
    ctx.fillStyle = "#92400E";
    ctx.fillRect(-3, -4, 6, 40);
    ctx.fillStyle = "#B45309";
    drawRoundedRect(ctx, -12, -14, 24, 14, 3);
    ctx.fill();
    ctx.restore();
  } else if (obs.kind === "burnout") {
    // 24/7 HUSTLE BURNOUT: flaming laptop, clock and coffee
    const pulse = 0.5 + 0.5 * Math.sin(t * 7);
    fillEll(ctx, 0, 3, 66, 11, "rgba(0,0,0,0.36)");
    ctx.fillStyle = "#374151";
    drawRoundedRect(ctx, -52, -18, 104, 18, 3);
    ctx.fill();
    ctx.save();
    ctx.shadowColor = "#F97316";
    ctx.shadowBlur = 14 + 10 * pulse;
    ctx.fillStyle = "#0F172A";
    ctx.strokeStyle = "#FB923C";
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, -40, -76, 80, 58, 4);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = "#EF4444";
    ctx.font = "900 26px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("24/7", 0, -52);
    ctx.fillStyle = "#FDBA74";
    ctx.font = "800 9px system-ui, sans-serif";
    ctx.fillText("HUSTLE BURNOUT", 0, -32);
    for (let k = 0; k < 4; k++) {
      const fx = -30 + k * 20;
      const fh = 20 + Math.abs(Math.sin(t * 8 + k * 1.7)) * 16;
      ctx.fillStyle = k % 2 ? "#F97316" : "#FACC15";
      ctx.beginPath();
      ctx.moveTo(fx - 8, -76);
      ctx.quadraticCurveTo(fx - 2, -76 - fh, fx, -80 - fh);
      ctx.quadraticCurveTo(fx + 4, -76 - fh * 0.4, fx + 8, -76);
      ctx.closePath();
      ctx.fill();
    }
    fillEll(ctx, 50, -10, 9, 7, "#F8FAFC");
  } else if (obs.kind === "prison") {
    // PRISON DETOUR: cell block with bars and a heavy sign
    fillEll(ctx, 0, 3, 68, 11, "rgba(0,0,0,0.36)");
    const pg = ctx.createLinearGradient(0, -86, 0, 0);
    pg.addColorStop(0, "#9CA3AF");
    pg.addColorStop(1, "#4B5563");
    ctx.fillStyle = pg;
    ctx.strokeStyle = "#1F2937";
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, -62, -80, 124, 78, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#0B0B10";
    ctx.fillRect(-50, -66, 100, 50);
    ctx.strokeStyle = "#D1D5DB";
    ctx.lineWidth = 4;
    for (let x = -42; x <= 42; x += 14) {
      ctx.beginPath();
      ctx.moveTo(x, -66);
      ctx.lineTo(x, -16);
      ctx.stroke();
    }
    ctx.fillStyle = "#F97316";
    drawRoundedRect(ctx, -44, -104, 88, 20, 4);
    ctx.fill();
    ctx.fillStyle = "#111827";
    ctx.font = "900 14px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("PRISON", 0, -94);
  } else if (obs.kind === "reef") {
    // PROBATE REEF: jagged rocks with foam and a tax flag
    fillEll(ctx, 0, 4, 74, 14, "rgba(255,255,255,0.45)");
    fillEll(ctx, 0, 2, 62, 10, "rgba(10,70,100,0.5)");
    const rocks: [number, number, number, string][] = [[-34, 40, 34, "#475569"], [0, 56, 40, "#64748B"], [34, 36, 30, "#475569"]];
    for (const [x, h, w, c] of rocks) {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(x - w / 2, 0);
      ctx.lineTo(x - w * 0.2, -h);
      ctx.lineTo(x + w * 0.1, -h * 0.7);
      ctx.lineTo(x + w * 0.3, -h * 0.95);
      ctx.lineTo(x + w / 2, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = "#E2E8F0";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -56);
    ctx.lineTo(0, -92);
    ctx.stroke();
    ctx.fillStyle = "#DC2626";
    ctx.fillRect(0, -92, 38, 16);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "900 9px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("PROBATE", 19, -84);
  } else if (obs.kind === "scamyacht") {
    // SCAMMER YACHT: shiny rival yacht flying a too-good-to-be-true banner
    fillEll(ctx, 0, 5, 80, 12, "rgba(255,255,255,0.45)");
    drawDockedYacht(ctx, 0, 0, 0.8);
    ctx.fillStyle = "#DC2626";
    drawRoundedRect(ctx, -52, -112, 104, 24, 5);
    ctx.fill();
    ctx.fillStyle = "#FDE047";
    ctx.font = "900 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("100% RETURNS!", 0, -100);
  } else if (obs.kind === "squall") {
    // ISOLATION / HEALTH-NEGLECT STORM: dark squall cell with lightning and rain
    fillEll(ctx, 0, 4, 70, 12, "rgba(20,30,60,0.4)");
    const cl = ["#1F2937", "#374151", "#111827"];
    fillEll(ctx, -30, -78, 40, 24, cl[0]);
    fillEll(ctx, 26, -84, 44, 26, cl[1]);
    fillEll(ctx, 0, -96, 46, 28, cl[2]);
    ctx.strokeStyle = "rgba(186,230,253,0.65)";
    ctx.lineWidth = 2;
    for (let k = 0; k < 9; k++) {
      const rx = -50 + k * 12;
      const ry = ((t * 120 + k * 17) % 50);
      ctx.beginPath();
      ctx.moveTo(rx, -64 + ry);
      ctx.lineTo(rx - 4, -50 + ry);
      ctx.stroke();
    }
    if (Math.sin(t * 9) > 0.2) {
      ctx.fillStyle = "#FDE047";
      ctx.beginPath();
      ctx.moveTo(6, -74);
      ctx.lineTo(-8, -40);
      ctx.lineTo(2, -42);
      ctx.lineTo(-6, -10);
      ctx.lineTo(14, -48);
      ctx.lineTo(4, -46);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = "#E5E7EB";
    ctx.font = "900 10px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("ISOLATION STORM", 0, -122);
  } else if (obs.kind === "wave") {
    // BOSS WAVE BLAST: curling crimson-lit wave (telegraphed + jumpable)
    const pulse = 0.5 + 0.5 * Math.sin(t * 8);
    ctx.save();
    ctx.shadowColor = "#FF2E4D";
    ctx.shadowBlur = 12 + 14 * pulse;
    const wg = ctx.createLinearGradient(0, -84, 0, 0);
    wg.addColorStop(0, "#7DD3FC");
    wg.addColorStop(1, "#0C4A6E");
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.moveTo(-64, 0);
    ctx.quadraticCurveTo(-60, -80, -10, -86);
    ctx.quadraticCurveTo(40, -92, 62, -50);
    ctx.quadraticCurveTo(40, -62, 26, -48);
    ctx.quadraticCurveTo(62, -20, 64, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-50, -52);
    ctx.quadraticCurveTo(-10, -92, 52, -52);
    ctx.stroke();
    ctx.fillStyle = "#FF4D6D";
    ctx.font = "900 26px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("!", 0, -104 - pulse * 6);
  } else if (obs.kind === "orb") {
    // Golden Legacy Orb (TRUST / LONGEVITY / PEACE)
    const pulse = 0.5 + 0.5 * Math.sin(t * 6);
    const bobY = -50 + Math.sin(t * 3) * 6;
    fillEll(ctx, 0, 4, 34, 7, "rgba(255,230,140,0.4)");
    const gl = ctx.createRadialGradient(0, bobY, 4, 0, bobY, 54 + 10 * pulse);
    gl.addColorStop(0, "rgba(255,244,170,0.95)");
    gl.addColorStop(1, "rgba(255,200,60,0)");
    ctx.fillStyle = gl;
    ctx.fillRect(-70, bobY - 70, 140, 140);
    const og = ctx.createRadialGradient(-8, bobY - 8, 2, 0, bobY, 26);
    og.addColorStop(0, "#FFFBEB");
    og.addColorStop(0.5, "#FACC15");
    og.addColorStop(1, "#B45309");
    ctx.fillStyle = og;
    ctx.beginPath();
    ctx.arc(0, bobY, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "900 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(obs.frozenTag ?? "LEGACY", 0, bobY - 42);
  } else if (obs.kind === "speedboat") {
    // GREEDY RELATIVES: lawsuit speedboat on the chase
    fillEll(ctx, 0, 6, 54, 10, "rgba(255,255,255,0.5)");
    ctx.fillStyle = "#DC2626";
    ctx.beginPath();
    ctx.moveTo(-40, -6);
    ctx.lineTo(40, -6);
    ctx.lineTo(24, 4);
    ctx.lineTo(-24, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#F8FAFC";
    ctx.beginPath();
    ctx.moveTo(-26, -6);
    ctx.lineTo(26, -6);
    ctx.lineTo(16, -34);
    ctx.lineTo(-16, -34);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#0B2A4A";
    ctx.fillRect(-12, -30, 24, 12);
    const flash = Math.sin(t * 14) > 0;
    fillEll(ctx, 0, -40, 6, 6, flash ? "#EF4444" : "#3B82F6");
    ctx.fillStyle = "#FFFFFF";
    drawRoundedRect(ctx, -28, -70, 56, 22, 3);
    ctx.fill();
    ctx.fillStyle = "#7F1D1D";
    ctx.font = "900 11px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("LAWSUIT!", 0, -59);
  } else if (obs.kind === "guide" && obs.guideProp === "buoy") {
    // Dock marker buoy: glowing guide to a legacy dock
    const pulse = 0.5 + 0.5 * Math.sin(t * 5);
    fillEll(ctx, 0, 4, 30, 7, "rgba(255,255,255,0.45)");
    ctx.save();
    ctx.shadowColor = "#FDE047";
    ctx.shadowBlur = 10 + 12 * pulse;
    ctx.fillStyle = "#DC2626";
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.lineTo(18, 0);
    ctx.lineTo(10, -46);
    ctx.lineTo(-10, -46);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = "#F8FAFC";
    ctx.fillRect(-14, -24, 28, 8);
    ctx.strokeStyle = "#E2E8F0";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -46);
    ctx.lineTo(0, -76);
    ctx.stroke();
    ctx.fillStyle = "#FDE047";
    ctx.beginPath();
    ctx.moveTo(0, -76);
    ctx.lineTo(24, -68);
    ctx.lineTo(0, -60);
    ctx.closePath();
    ctx.fill();
  } else if (obs.kind === "chaser") {
    // Baby Mama + children chasing you across lanes (scaled by kidsCount)
    const n = Math.min(5, Math.max(1, obs.kids ?? 1));
    fillEll(ctx, 0, 3, 44 + n * 12, 9, "rgba(0,0,0,0.32)");
    ctx.save();
    ctx.scale(1.15, 1.15);
    drawNpc(ctx, "mama", t, 1);
    ctx.restore();
    for (let i = 0; i < n; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const off = 38 + Math.floor(i / 2) * 26;
      ctx.save();
      ctx.translate(side * off, -4 + (i % 3) * 3);
      ctx.scale(0.55, 0.55);
      drawKidChaser(ctx, i, t);
      ctx.restore();
    }
    ctx.fillStyle = "#EC4899";
    ctx.beginPath();
    ctx.arc(0, -146, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "900 15px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("x" + (n + 1), 0, -146);
  } else {
    // Guides + distractors: distinct costumes, props and floating icons
    const look =
      obs.kind === "guide"
        ? guideLook(obs.guideProp)
        : obs.look ?? (obs.kind === "admirer" ? "lovegirl" : obs.kind === "stroller" ? "babymama" : "toykid");
    const npcDir = (obs.guideStoreSide ?? "left") === "left" ? -1 : 1;
    ctx.scale(1.2, 1.2);
    fillEll(ctx, 0, 3, look === "babymama" ? 56 : 30, 8, "rgba(0,0,0,0.3)");
    drawNpc(ctx, look, t, npcDir);
  }

  ctx.restore();
}



// --- Distinct NPC costumes, props & floating icons (distractors vs helpful guides) ---
function distractLook(name: string): string {
  if (name === "TOY STORE") return "toykid";
  if (name === "CANDY STORE") return "candykid";
  if (name === "ICE CREAM SHOP") return "icekid";
  if (name === "VIDEO GAME STORE" || name === "ENDLESS ARCADE") return "gamer";
  if (name === "NEVER-GROW-UP PLAYLAND") return "toykid";
  if (name === "DRIP SHOP") return "lovegirl";
  if (name === "VIP STRIP CLUB") return "vip";
  if (name === "NIGHT LOUNGE") return "babymama";
  if (name === "DRUG CORNER SPOT") return "dealer";
  if (name === "CLUB & LIQUOR") return "vip";
  if (name === "DATING LOUNGE") return "lovegirl";
  if (name === "PENTHOUSE LOUNGE") return "lovegirl";
  if (name === "MEGA-CHURCH") return "preacher";
  if (name === "SPORTSBOOK") return "bettor";
  if (name === "FAST CASH ALLEY") return "robber";
  if (name === "CLOUT STUDIO") return "clout";
  if (name === "GUARANTEED RICHES") return "guru";
  if (name === "VIP LUXURY LEASE") return "flexer";
  if (name === "SCAMMER DOCK" || name === "PONZI PIER") return "scammer";
  return "toykid";
}

function guideLook(prop: GuideProp | undefined): string {
  if (prop === "books") return "librarian";
  if (prop === "fuel") return "gas";
  if (prop === "foodbag") return "chef";
  if (prop === "notebook") return "teacher";
  if (prop === "dumbbell") return "trainer";
  if (prop === "boat") return "captain";
  if (prop === "golf") return "golfer";
  if (prop === "health") return "doctor";
  return "banker";
}

// Where a shoving friend / admirer pushes you: never straight into a frozen person's lane
function pushLane(eng: GameEngine, pushDir: -1 | 1): number {
  const base = eng.lane <= 0 ? 1 : eng.lane >= 3 ? -1 : pushDir;
  const frozenAt = (l: number) =>
    eng.obstacles.some(
      (o) =>
        o.kind === "frozen" &&
        Math.abs(o.x - laneCenter(l)) < 30 &&
        o.y > PLAYER_Y - 170 &&
        o.y < PLAYER_Y + 70
    );
  const tryL = (d: number) => Math.max(0, Math.min(3, eng.lane + d));
  if (!frozenAt(tryL(base))) return tryL(base);
  if (!frozenAt(tryL(-base))) return tryL(-base);
  return eng.lane;
}

function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, col: string) {
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.9);
  ctx.bezierCurveTo(x - s * 1.25, y - s * 0.1, x - s * 0.5, y - s * 0.95, x, y - s * 0.3);
  ctx.bezierCurveTo(x + s * 0.5, y - s * 0.95, x + s * 1.25, y - s * 0.1, x, y + s * 0.9);
  ctx.closePath();
  ctx.fill();
}

function drawBottle(ctx: CanvasRenderingContext2D, x: number, y: number, col: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "#FFFFFF";
  ctx.strokeStyle = col;
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, -7, -12, 14, 24, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = col;
  ctx.fillRect(-7, -4, 14, 3);
  ctx.fillRect(-7, 3, 14, 3);
  ctx.fillStyle = col;
  drawRoundedRect(ctx, -8, -17, 16, 6, 2);
  ctx.fill();
  ctx.fillStyle = "#FDE68A";
  ctx.beginPath();
  ctx.moveTo(-3.5, -17);
  ctx.lineTo(3.5, -17);
  ctx.lineTo(2, -26);
  ctx.lineTo(-2, -26);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBalloon(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, col: string) {
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 1.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.beginPath();
  ctx.ellipse(x - r * 0.35, y - r * 0.4, r * 0.22, r * 0.38, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(x, y + r * 1.2);
  ctx.lineTo(x - 3, y + r * 1.2 + 5);
  ctx.lineTo(x + 3, y + r * 1.2 + 5);
  ctx.closePath();
  ctx.fill();
}

interface NpcSpec {
  shirt: string;
  pants: string;
  skin: string;
  hair: string;
  hairKind: "short" | "bun" | "long" | "none";
  skirt?: boolean;
  bob: number;
}

function npcBase(ctx: CanvasRenderingContext2D, sp: NpcSpec) {
  const b = sp.bob;
  // legs / skirt
  if (sp.skirt) {
    ctx.fillStyle = sp.skin;
    ctx.fillRect(-8, -12 + b, 5, 12);
    ctx.fillRect(3, -12 + b, 5, 12);
    ctx.fillStyle = sp.pants;
    ctx.beginPath();
    ctx.moveTo(-13, -32 + b);
    ctx.lineTo(13, -32 + b);
    ctx.lineTo(20, -10 + b);
    ctx.lineTo(-20, -10 + b);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = sp.pants;
    ctx.fillRect(-10, -32 + b, 8, 32 - b * 0.2);
    ctx.fillRect(2, -32 + b, 8, 32 - b * 0.2);
  }
  ctx.fillStyle = "#1F2937";
  drawRoundedRect(ctx, -12, -3, 11, 5, 2);
  ctx.fill();
  drawRoundedRect(ctx, 1, -3, 11, 5, 2);
  ctx.fill();
  // torso
  const tg = ctx.createLinearGradient(-15, 0, 15, 0);
  tg.addColorStop(0, mixHex(sp.shirt, "#000000", 0.28));
  tg.addColorStop(0.55, sp.shirt);
  tg.addColorStop(1, mixHex(sp.shirt, "#FFFFFF", 0.22));
  ctx.fillStyle = tg;
  ctx.strokeStyle = "rgba(255,255,255,0.7)";
  ctx.lineWidth = 1.6;
  drawRoundedRect(ctx, -15, -66 + b, 30, 38, 8);
  ctx.fill();
  ctx.stroke();
  // neck + head
  ctx.fillStyle = sp.skin;
  ctx.fillRect(-4, -71 + b, 8, 7);
  // back hair for long hair
  if (sp.hairKind === "long") {
    ctx.fillStyle = sp.hair;
    drawRoundedRect(ctx, -14, -86 + b, 28, 40, 10);
    ctx.fill();
  }
  ctx.fillStyle = sp.skin;
  ctx.beginPath();
  ctx.arc(0, -79 + b, 12, 0, Math.PI * 2);
  ctx.fill();
  // hair
  ctx.fillStyle = sp.hair;
  if (sp.hairKind !== "none") {
    ctx.beginPath();
    ctx.arc(0, -81 + b, 12.6, Math.PI * 1.02, Math.PI * 1.98);
    ctx.fill();
    ctx.fillRect(-12.6, -83 + b, 25.2, 4);
  }
  if (sp.hairKind === "bun") {
    ctx.beginPath();
    ctx.arc(0, -96 + b, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  if (sp.hairKind === "long") {
    ctx.fillRect(-13, -82 + b, 4, 26);
    ctx.fillRect(9, -82 + b, 4, 26);
  }
  // face
  ctx.fillStyle = "#1B1B1B";
  ctx.beginPath();
  ctx.arc(-4.2, -78 + b, 1.4, 0, Math.PI * 2);
  ctx.arc(4.2, -78 + b, 1.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#7A3B2E";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(0, -75 + b, 3.6, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
}

function drawArm(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  col: string,
  hand: string,
  w: number = 7
) {
  ctx.strokeStyle = col;
  ctx.lineWidth = w;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  ctx.fillStyle = hand;
  ctx.beginPath();
  ctx.arc(x1, y1, w * 0.62, 0, Math.PI * 2);
  ctx.fill();
}

function drawGlasses(ctx: CanvasRenderingContext2D, y: number, r: number, frame: string, lens: string) {
  ctx.strokeStyle = frame;
  ctx.fillStyle = lens;
  ctx.lineWidth = r > 6 ? 2.8 : 1.8;
  for (const x of [-6, 6]) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-6 + r, y);
  ctx.lineTo(6 - r, y);
  ctx.stroke();
}

function drawKidChaser(ctx: CanvasRenderingContext2D, i: number, t: number) {
  const cols: [string, string][] = [
    ["#F97316", "#3B82F6"],
    ["#22D3EE", "#F472B6"],
    ["#A3E635", "#7C3AED"],
    ["#FACC15", "#EF4444"],
    ["#FB7185", "#0EA5E9"],
  ];
  const c = cols[i % cols.length];
  npcBase(ctx, {
    shirt: c[0],
    pants: c[1],
    skin: i % 2 ? "#C98E5B" : "#E9B98F",
    hair: "#2A1810",
    hairKind: "short",
    bob: Math.sin(t * 16 + i * 1.7) * 4,
  });
}

function drawNpc(ctx: CanvasRenderingContext2D, look: string, t: number, dir: number) {
  const bob = Math.sin(t * 14) * 3;
  const wave = Math.sin(t * 10) * 7;
  const glowOn = (col: string, blur: number) => {
    ctx.shadowColor = col;
    ctx.shadowBlur = blur;
  };
  const glowOff = () => {
    ctx.shadowBlur = 0;
  };

  if (look === "gamer") {
    // Nerdy kid: BIG round glasses + glowing game controller
    npcBase(ctx, { shirt: "#1F2937", pants: "#64748B", skin: "#F0C9A0", hair: "#3F2B1A", hairKind: "short", bob });
    ctx.fillStyle = "#4ADE80";
    ctx.fillRect(-5, -56 + bob, 3, 3);
    ctx.fillRect(2, -56 + bob, 3, 3);
    ctx.fillRect(-3, -53 + bob, 6, 3);
    drawGlasses(ctx, -79 + bob, 7.6, "#0F172A", "rgba(255,255,255,0.92)");
    ctx.fillStyle = "#0F172A";
    ctx.beginPath();
    ctx.arc(-5.5, -79 + bob, 1.8, 0, Math.PI * 2);
    ctx.arc(6.5, -79 + bob, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    glowOn("#22D3EE", 18);
    ctx.fillStyle = "#111827";
    ctx.strokeStyle = "#22D3EE";
    ctx.lineWidth = 2.4;
    drawRoundedRect(ctx, -22, -58 + bob, 44, 20, 9);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = "#E2E8F0";
    ctx.fillRect(-16, -50 + bob, 10, 3.4);
    ctx.fillRect(-12.8, -53.2 + bob, 3.4, 10);
    ctx.fillStyle = "#EF4444";
    ctx.beginPath();
    ctx.arc(8, -52 + bob, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#22C55E";
    ctx.beginPath();
    ctx.arc(15, -47 + bob, 3, 0, Math.PI * 2);
    ctx.fill();
    drawArm(ctx, -13, -56 + bob, -19, -47 + bob, "#374151", "#F0C9A0", 6);
    drawArm(ctx, 13, -56 + bob, 22, -78 + bob + wave, "#374151", "#F0C9A0", 6);
    // floating pixel sparkles
    ctx.fillStyle = "#22D3EE";
    for (let k = 0; k < 3; k++) {
      ctx.fillRect(-26 + k * 26, -102 - Math.abs(Math.sin(t * 5 + k)) * 12, 5, 5);
    }
  } else if (look === "toykid") {
    npcBase(ctx, { shirt: "#FACC15", pants: "#3B82F6", skin: "#E9B98F", hair: "#5B3A1E", hairKind: "short", bob });
    drawArm(ctx, 13, -58 + bob, 24, -86 + bob, "#FACC15", "#E9B98F", 7);
    drawArm(ctx, -13, -58 + bob, -20, -40 + bob, "#FACC15", "#E9B98F", 7);
    ctx.strokeStyle = "#F8FAFC";
    ctx.lineWidth = 1.5;
    const by = Math.sin(t * 4) * 4;
    ctx.beginPath();
    ctx.moveTo(24, -88 + bob);
    ctx.lineTo(10, -128 + by);
    ctx.moveTo(24, -88 + bob);
    ctx.lineTo(32, -140 + by);
    ctx.moveTo(24, -88 + bob);
    ctx.lineTo(20, -150 + by);
    ctx.stroke();
    drawBalloon(ctx, 8, -140 + by, 13, "#EF4444");
    drawBalloon(ctx, 34, -152 + by, 13, "#22D3EE");
    drawBalloon(ctx, 20, -164 + by, 13, "#D946EF");
  } else if (look === "candykid") {
    npcBase(ctx, { shirt: "#EC4899", pants: "#7C3AED", skin: "#C98E5B", hair: "#2A1810", hairKind: "short", bob });
    drawArm(ctx, 13, -58 + bob, 24, -78 + bob, "#EC4899", "#C98E5B", 7);
    drawArm(ctx, -13, -58 + bob, -20, -40 + bob, "#EC4899", "#C98E5B", 7);
    ctx.strokeStyle = "#F8FAFC";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(24, -80 + bob);
    ctx.lineTo(24, -112 + bob);
    ctx.stroke();
    ctx.save();
    ctx.translate(24, -132 + bob);
    ctx.rotate(t * 1.2);
    glowOn("#FF4FA3", 12);
    ctx.fillStyle = "#FF4FA3";
    ctx.beginPath();
    ctx.arc(0, 0, 21, 0, Math.PI * 2);
    ctx.fill();
    glowOff();
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    for (let a = 0; a < Math.PI * 6; a += 0.2) {
      const rr = 1.5 + a * 1.05;
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (a === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.strokeStyle = "#FDE047";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 21, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (look === "icekid") {
    npcBase(ctx, { shirt: "#2DD4BF", pants: "#F472B6", skin: "#F0C9A0", hair: "#E8B24A", hairKind: "short", bob });
    drawArm(ctx, 13, -58 + bob, 24, -72 + bob, "#2DD4BF", "#F0C9A0", 7);
    drawArm(ctx, -13, -58 + bob, -20, -40 + bob, "#2DD4BF", "#F0C9A0", 7);
    ctx.fillStyle = "#E0A24C";
    ctx.strokeStyle = "#A16207";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(12, -100 + bob);
    ctx.lineTo(36, -100 + bob);
    ctx.lineTo(24, -72 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(18, -100 + bob);
    ctx.lineTo(28, -78 + bob);
    ctx.moveTo(30, -100 + bob);
    ctx.lineTo(20, -78 + bob);
    ctx.stroke();
    ctx.fillStyle = "#FF8FC7";
    ctx.beginPath();
    ctx.arc(24, -110 + bob, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FFF1C2";
    ctx.beginPath();
    ctx.arc(24, -126 + bob, 11, 0, Math.PI * 2);
    ctx.fill();
    // melting drips
    ctx.fillStyle = "#FF8FC7";
    for (let k = 0; k < 3; k++) {
      const len = 8 + Math.abs(Math.sin(t * 3 + k * 2)) * 14;
      drawRoundedRect(ctx, 12 + k * 10, -108 + bob, 6, len, 3);
      ctx.fill();
    }
  } else if (look === "lovegirl") {
    // Girl seeking love: pink/red dress + floating hearts orbiting her
    npcBase(ctx, { shirt: "#FF3B78", pants: "#E11D63", skin: "#C98E5B", hair: "#1A0F0B", hairKind: "long", skirt: true, bob });
    drawArm(ctx, 13, -58 + bob, 24, -78 + bob + wave * 0.4, "#C98E5B", "#C98E5B", 6);
    drawArm(ctx, -13, -58 + bob, -24, -76 + bob - wave * 0.4, "#C98E5B", "#C98E5B", 6);
    ctx.fillStyle = "#FFB3D1";
    drawRoundedRect(ctx, -9, -44 + bob, 18, 4, 2);
    ctx.fill();
    const hc = ["#FF4D8D", "#FF1F5A", "#FFB3D1"];
    for (let k = 0; k < 6; k++) {
      const a = t * 3 + (k * Math.PI * 2) / 6;
      const sz = 7 + 3 * Math.sin(a);
      drawHeart(ctx, Math.cos(a) * 46, -62 + Math.sin(a) * 16 - 6, sz, hc[k % 3]);
    }
    drawHeart(ctx, 0, -112 - Math.abs(Math.sin(t * 4)) * 6, 10, "#FF1F5A");
  } else if (look === "vip") {
    // VIP party silhouette with glowing $ bills
    npcBase(ctx, { shirt: "#140A28", pants: "#140A28", skin: "#24153F", hair: "#0B0518", hairKind: "short", bob });
    ctx.save();
    glowOn("#F472B6", 10);
    ctx.strokeStyle = "#F472B6";
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, -15, -66 + bob, 30, 38, 8);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = "#38E0FF";
    ctx.fillRect(-10, -81 + bob, 20, 5);
    ctx.strokeStyle = "#FACC15";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, -66 + bob, 9, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
    ctx.fillStyle = "#0B0518";
    ctx.fillRect(-16, -93 + bob, 32, 4);
    drawArm(ctx, 13, -58 + bob, 28, -88 + bob + wave * 0.5, "#140A28", "#24153F", 7);
    drawArm(ctx, -13, -58 + bob, -28, -88 + bob - wave * 0.5, "#140A28", "#24153F", 7);
    for (let k = 0; k < 4; k++) {
      const bx = [-34, 34, -14, 18][k];
      const by = -104 - k * 8 - Math.abs(Math.sin(t * 4 + k)) * 10;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(Math.sin(t * 3 + k) * 0.35);
      glowOn("#22FF88", 14);
      ctx.fillStyle = "#16A34A";
      ctx.strokeStyle = "#BBF7D0";
      ctx.lineWidth = 1.6;
      drawRoundedRect(ctx, -15, -9, 30, 18, 3);
      ctx.fill();
      ctx.stroke();
      glowOff();
      ctx.fillStyle = "#ECFDF5";
      ctx.font = "900 13px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("$", 0, 1);
      ctx.restore();
    }
  } else if (look === "babymama") {
    // Baby-mama lure: stroller + pink/blue baby bottles
    npcBase(ctx, { shirt: "#A78BFA", pants: "#334155", skin: "#B98558", hair: "#1A0F0B", hairKind: "bun", bob });
    // stroller to the side
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(12, -52 + bob);
    ctx.lineTo(30, -44);
    ctx.stroke();
    ctx.fillStyle = "#DBEAFE";
    ctx.strokeStyle = "#60A5FA";
    ctx.lineWidth = 2.4;
    drawRoundedRect(ctx, 26, -42, 36, 22, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#F9A8D4";
    ctx.beginPath();
    ctx.arc(42, -42, 20, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#EC4899";
    ctx.stroke();
    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.arc(32, -14, 7, 0, Math.PI * 2);
    ctx.arc(58, -14, 7, 0, Math.PI * 2);
    ctx.fill();
    drawArm(ctx, -13, -58 + bob, -24, -76 + bob + wave * 0.4, "#A78BFA", "#B98558", 6);
    // floating bottles
    const fy = Math.sin(t * 4) * 5;
    drawBottle(ctx, -18, -118 + fy, "#F472B6");
    drawBottle(ctx, 22, -128 - fy, "#60A5FA");
  } else if (look === "librarian") {
    // Helpful Library guide: glasses, neat bun, cardigan, stack of books
    npcBase(ctx, { shirt: "#8B3A52", pants: "#334155", skin: "#F0C9A0", hair: "#6B4423", hairKind: "bun", skirt: true, bob: 0 });
    ctx.fillStyle = "#FDF4E3";
    ctx.fillRect(-4, -66, 8, 24);
    drawGlasses(ctx, -79, 5.2, "#C98A1B", "rgba(255,255,255,0.55)");
    drawArm(ctx, 13, -58, 26 * (dir < 0 ? 1 : 1), -86 + wave, "#8B3A52", "#F0C9A0", 7);
    // stack of books held on the other side
    const bk = ["#16A34A", "#FACC15", "#EF4444", "#3B82F6"];
    drawArm(ctx, -13, -58, -22, -46, "#8B3A52", "#F0C9A0", 7);
    for (let k = 0; k < 4; k++) {
      ctx.fillStyle = bk[k];
      ctx.strokeStyle = "#0F172A";
      ctx.lineWidth = 1.2;
      drawRoundedRect(ctx, -38 + (k % 2) * 3, -50 - k * 9, 32, 8, 1.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.7)";
      ctx.fillRect(-34 + (k % 2) * 3, -47 - k * 9, 22, 1.6);
    }
  } else if (look === "chef") {
    // Helpful Food guide: white chef hat + tray with burger
    npcBase(ctx, { shirt: "#FFFFFF", pants: "#475569", skin: "#E9B98F", hair: "#3B2A1A", hairKind: "short", bob: 0 });
    ctx.fillStyle = "#94A3B8";
    ctx.beginPath();
    ctx.arc(-4, -52, 1.8, 0, Math.PI * 2);
    ctx.arc(4, -52, 1.8, 0, Math.PI * 2);
    ctx.arc(-4, -44, 1.8, 0, Math.PI * 2);
    ctx.arc(4, -44, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.strokeStyle = "#CBD5E1";
    ctx.lineWidth = 1.6;
    for (const [hx, hy, hr] of [[-9, -103, 9], [0, -110, 10], [9, -103, 9]]) {
      ctx.beginPath();
      ctx.arc(hx, hy, hr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    drawRoundedRect(ctx, -12, -98, 24, 14, 3);
    ctx.fill();
    ctx.stroke();
    drawArm(ctx, 13, -58, 26, -86 + wave, "#FFFFFF", "#E9B98F", 7);
    drawArm(ctx, -13, -58, -24, -70, "#FFFFFF", "#E9B98F", 7);
    // tray with burger
    ctx.fillStyle = "#CBD5E1";
    ctx.strokeStyle = "#64748B";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(-26, -72, 22, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#D97706";
    ctx.beginPath();
    ctx.ellipse(-30, -78, 10, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#7C2D12";
    ctx.fillRect(-40, -82, 20, 4);
    ctx.fillStyle = "#4ADE80";
    ctx.fillRect(-41, -85, 22, 3);
    ctx.fillStyle = "#F59E0B";
    ctx.beginPath();
    ctx.ellipse(-30, -88, 11, 6, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#EF4444";
    drawRoundedRect(ctx, -14, -92, 8, 18, 2);
    ctx.fill();
  } else if (look === "gas") {
    // Helpful Gas Station guide: cap + coverall + fuel nozzle
    npcBase(ctx, { shirt: "#1D4ED8", pants: "#1E3A8A", skin: "#C98E5B", hair: "#2A1810", hairKind: "none", bob: 0 });
    ctx.fillStyle = "#FFFFFF";
    drawRoundedRect(ctx, -9, -58, 18, 8, 2);
    ctx.fill();
    ctx.fillStyle = "#D73038";
    ctx.beginPath();
    ctx.arc(0, -82, 13, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-13, -84, 26, 4);
    ctx.fillStyle = "#991B1B";
    ctx.beginPath();
    ctx.ellipse(6, -82, 14, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    drawArm(ctx, -13, -58, -24, -86 + wave, "#1D4ED8", "#C98E5B", 7);
    drawArm(ctx, 13, -58, 24, -52, "#1D4ED8", "#C98E5B", 7);
    // hose + nozzle
    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(24, -52);
    ctx.quadraticCurveTo(46, -30, 34, -4);
    ctx.stroke();
    ctx.fillStyle = "#9CA3AF";
    drawRoundedRect(ctx, 20, -62, 14, 14, 3);
    ctx.fill();
    ctx.fillStyle = "#EF4444";
    ctx.fillRect(22, -66, 10, 5);
    ctx.strokeStyle = "#CBD5E1";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(32, -62);
    ctx.lineTo(48, -78);
    ctx.stroke();
    ctx.fillStyle = "#FBBF24";
    ctx.beginPath();
    ctx.moveTo(52, -96);
    ctx.quadraticCurveTo(60, -84, 52, -76);
    ctx.quadraticCurveTo(44, -84, 52, -96);
    ctx.fill();
  } else if (look === "trainer") {
    // Helpful Gym guide: headband, tank top, big dumbbell
    npcBase(ctx, { shirt: "#F97316", pants: "#111827", skin: "#8A5A3C", hair: "#1A0F0B", hairKind: "short", bob: 0 });
    ctx.fillStyle = "#EF4444";
    ctx.fillRect(-12.6, -86, 25.2, 5);
    ctx.fillRect(10, -85, 8, 3);
    drawArm(ctx, -13, -58, -22, -84 + wave * 0.3, "#8A5A3C", "#8A5A3C", 10);
    drawArm(ctx, 13, -58, 24, -92 + wave * 0.3, "#8A5A3C", "#8A5A3C", 10);
    ctx.fillStyle = "#E2E8F0";
    ctx.fillRect(10, -96, 28, 5);
    ctx.fillStyle = "#1F2937";
    ctx.strokeStyle = "#94A3B8";
    ctx.lineWidth = 1.5;
    drawRoundedRect(ctx, 6, -106, 9, 25, 3);
    ctx.fill();
    ctx.stroke();
    drawRoundedRect(ctx, 33, -106, 9, 25, 3);
    ctx.fill();
    ctx.stroke();
  } else if (look === "banker") {
    // Helpful Bank guide: suit, tie, briefcase
    npcBase(ctx, { shirt: "#1E293B", pants: "#0F172A", skin: "#E9B98F", hair: "#1B1B1B", hairKind: "short", bob: 0 });
    ctx.fillStyle = "#F8FAFC";
    ctx.beginPath();
    ctx.moveTo(-7, -66);
    ctx.lineTo(7, -66);
    ctx.lineTo(0, -44);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#DC2626";
    ctx.beginPath();
    ctx.moveTo(-2.6, -64);
    ctx.lineTo(2.6, -64);
    ctx.lineTo(3.6, -46);
    ctx.lineTo(0, -40);
    ctx.lineTo(-3.6, -46);
    ctx.closePath();
    ctx.fill();
    drawArm(ctx, 13, -58, 26, -86 + wave, "#1E293B", "#E9B98F", 7);
    drawArm(ctx, -13, -58, -24, -36, "#1E293B", "#E9B98F", 7);
    ctx.fillStyle = "#92400E";
    ctx.strokeStyle = "#451A03";
    ctx.lineWidth = 1.8;
    drawRoundedRect(ctx, -44, -36, 36, 24, 3);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "#451A03";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-32, -36);
    ctx.lineTo(-32, -42);
    ctx.lineTo(-20, -42);
    ctx.lineTo(-20, -36);
    ctx.stroke();
    ctx.fillStyle = "#FACC15";
    ctx.fillRect(-37, -26, 5, 4);
    ctx.fillRect(-20, -26, 5, 4);
  } else if (look === "captain") {
    // Helpful Charter Club guide: white captain's cap, gold epaulets, ship's wheel
    npcBase(ctx, { shirt: "#F8FAFC", pants: "#1E3A8A", skin: "#C98E5B", hair: "#1A0F0B", hairKind: "none", bob: 0 });
    ctx.fillStyle = "#F8FAFC";
    drawRoundedRect(ctx, -14, -96, 28, 10, 4);
    ctx.fill();
    ctx.fillStyle = "#111827";
    ctx.fillRect(-17, -88, 34, 3);
    ctx.fillStyle = "#FACC15";
    ctx.beginPath();
    ctx.arc(0, -91, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-17, -67, 9, 3);
    ctx.fillRect(8, -67, 9, 3);
    ctx.fillStyle = "#1E3A8A";
    ctx.fillRect(-2, -64, 4, 18);
    drawArm(ctx, 13, -58, 26, -86 + wave, "#F8FAFC", "#C98E5B", 7);
    drawArm(ctx, -13, -58, -24, -46, "#F8FAFC", "#C98E5B", 7);
    ctx.strokeStyle = "#B45309";
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.arc(-30, -46, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2;
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI + t * 0.6;
      ctx.beginPath();
      ctx.moveTo(-30 - Math.cos(a) * 17, -46 - Math.sin(a) * 17);
      ctx.lineTo(-30 + Math.cos(a) * 17, -46 + Math.sin(a) * 17);
      ctx.stroke();
    }
    ctx.fillStyle = "#FACC15";
    ctx.font = "900 20px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("⚓", 0, -112 - Math.abs(Math.sin(t * 4)) * 6);
  } else if (look === "golfer") {
    // Helpful Golf Club guide: visor, polo, club and a flag
    npcBase(ctx, { shirt: "#22C55E", pants: "#F8FAFC", skin: "#E9B98F", hair: "#3B2A1A", hairKind: "short", bob: 0 });
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(-12, -91, 24, 5);
    ctx.fillRect(-2, -88, 22, 3);
    drawArm(ctx, -13, -58, -22, -84 + wave, "#22C55E", "#E9B98F", 7);
    drawArm(ctx, 13, -58, 24, -42, "#22C55E", "#E9B98F", 7);
    ctx.strokeStyle = "#CBD5E1";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(24, -44);
    ctx.lineTo(32, -2);
    ctx.stroke();
    ctx.fillStyle = "#94A3B8";
    ctx.fillRect(30, -4, 12, 5);
    fillEll(ctx, 46, -1, 3.4, 3.4, "#FFFFFF");
    ctx.strokeStyle = "#E5E7EB";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-36, -2);
    ctx.lineTo(-36, -70);
    ctx.stroke();
    ctx.fillStyle = "#EF4444";
    ctx.beginPath();
    ctx.moveTo(-36, -70);
    ctx.lineTo(-20, -63);
    ctx.lineTo(-36, -56);
    ctx.closePath();
    ctx.fill();
  } else if (look === "doctor") {
    // Helpful Wellness guide: white coat, stethoscope, glowing red cross
    npcBase(ctx, { shirt: "#FFFFFF", pants: "#0F766E", skin: "#E9B98F", hair: "#3B2A1A", hairKind: "short", bob: 0 });
    ctx.strokeStyle = "#0F172A";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, -62, 8, 0.1, Math.PI - 0.1);
    ctx.stroke();
    fillEll(ctx, 5, -50, 3.4, 3.4, "#94A3B8");
    drawArm(ctx, 13, -58, 26, -86 + wave, "#FFFFFF", "#E9B98F", 7);
    drawArm(ctx, -13, -58, -22, -40, "#FFFFFF", "#E9B98F", 7);
    ctx.save();
    glowOn("#F87171", 16);
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.arc(0, -114 - Math.abs(Math.sin(t * 4)) * 6, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = "#EF4444";
    const cy = -114 - Math.abs(Math.sin(t * 4)) * 6;
    ctx.fillRect(-3, cy - 8, 6, 16);
    ctx.fillRect(-8, cy - 3, 16, 6);
  } else if (look === "preacher") {
    // Blind-dogma preacher: black suit, white collar, giant book + pamphlets, glowing halo
    npcBase(ctx, { shirt: "#111827", pants: "#111827", skin: "#8A5A3C", hair: "#E5E7EB", hairKind: "short", bob });
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(-5, -67, 10, 4);
    drawArm(ctx, 13, -58 + bob, 26, -88 + wave, "#111827", "#8A5A3C", 7);
    drawArm(ctx, -13, -58 + bob, -26, -72 + wave * 0.5, "#111827", "#8A5A3C", 7);
    ctx.fillStyle = "#7F1D1D";
    drawRoundedRect(ctx, 20, -112 + wave, 20, 26, 2);
    ctx.fill();
    ctx.fillStyle = "#FDE68A";
    ctx.fillRect(28, -108 + wave, 4, 16);
    ctx.fillRect(24, -103 + wave, 12, 4);
    ctx.fillStyle = "#FFFFFF";
    for (let k = 0; k < 3; k++) {
      ctx.save();
      ctx.translate(-40 + k * 5, -92 + k * 4 + Math.sin(t * 6 + k) * 3);
      ctx.rotate(-0.3 + k * 0.25);
      ctx.fillRect(0, 0, 14, 18);
      ctx.restore();
    }
    ctx.strokeStyle = "#FDE68A";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, -97 + bob, 14, 4, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (look === "bettor") {
    // Sportsbook bettor: jersey, WIN ticket and spinning dice
    npcBase(ctx, { shirt: "#16A34A", pants: "#0F172A", skin: "#E9B98F", hair: "#3B2A1A", hairKind: "short", bob });
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "900 15px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("7", 0, -45 + bob);
    drawArm(ctx, 13, -58 + bob, 26, -88 + wave, "#16A34A", "#E9B98F", 7);
    drawArm(ctx, -13, -58 + bob, -22, -44, "#16A34A", "#E9B98F", 7);
    ctx.fillStyle = "#F8FAFC";
    drawRoundedRect(ctx, 20, -118 + wave, 28, 18, 2);
    ctx.fill();
    ctx.fillStyle = "#16A34A";
    ctx.font = "900 10px system-ui, sans-serif";
    ctx.fillText("WIN!", 34, -108 + wave);
    for (let k = 0; k < 2; k++) {
      ctx.save();
      ctx.translate(-30 + k * 20, -112 - Math.abs(Math.sin(t * 5 + k)) * 12);
      ctx.rotate(t * 3 + k);
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(-6, -6, 12, 12);
      ctx.fillStyle = "#111827";
      ctx.fillRect(-1.5, -1.5, 3, 3);
      ctx.restore();
    }
  } else if (look === "robber") {
    // Street-crime lure: ski mask, hoodie, bag of fast cash
    npcBase(ctx, { shirt: "#111827", pants: "#0B1220", skin: "#C98E5B", hair: "#111827", hairKind: "none", bob });
    ctx.fillStyle = "#0B0B10";
    ctx.beginPath();
    ctx.arc(0, -80 + bob, 15, Math.PI * 0.95, Math.PI * 2.05);
    ctx.fill();
    ctx.fillRect(-14, -82 + bob, 28, 13);
    ctx.fillStyle = "#F8FAFC";
    ctx.fillRect(-8, -78 + bob, 5, 3);
    ctx.fillRect(3, -78 + bob, 5, 3);
    drawArm(ctx, 13, -58 + bob, 26, -42, "#111827", "#C98E5B", 7);
    drawArm(ctx, -13, -58 + bob, -24, -84 + wave, "#111827", "#C98E5B", 7);
    fillEll(ctx, 32, -30, 13, 15, "#4B5563");
    ctx.fillStyle = "#FDE047";
    ctx.font = "900 15px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("$", 32, -25);
    ctx.fillStyle = "#4ADE80";
    ctx.font = "900 16px system-ui, sans-serif";
    ctx.fillText("$$$", -2, -110 - Math.abs(Math.sin(t * 4)) * 6);
  } else if (look === "clout") {
    // Clout chaser: selfie phone, floating likes
    npcBase(ctx, { shirt: "#F472B6", pants: "#334155", skin: "#F0C9A0", hair: "#7C3AED", hairKind: "long", bob });
    drawArm(ctx, 13, -58 + bob, 26, -92 + wave * 0.4, "#F472B6", "#F0C9A0", 7);
    drawArm(ctx, -13, -58 + bob, -22, -44, "#F472B6", "#F0C9A0", 7);
    ctx.save();
    glowOn("#22D3EE", 14);
    ctx.fillStyle = "#0F172A";
    drawRoundedRect(ctx, 22, -122, 18, 30, 3);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = "#38BDF8";
    ctx.fillRect(24, -118, 14, 20);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "900 9px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("LIVE", 31, -105);
    ctx.fillStyle = "#EF4444";
    ctx.font = "900 16px system-ui, sans-serif";
    ctx.fillText("♥", -26, -104 - Math.abs(Math.sin(t * 5)) * 10);
    ctx.fillText("♥", -10, -122 - Math.abs(Math.sin(t * 5 + 1)) * 10);
    ctx.fillStyle = "#FDE047";
    ctx.font = "900 11px system-ui, sans-serif";
    ctx.fillText("+99K", -18, -136);
  } else if (look === "guru") {
    // Get-rich-quick guru: sharp suit, shades, fan of cash
    npcBase(ctx, { shirt: "#0F172A", pants: "#0F172A", skin: "#E9B98F", hair: "#111827", hairKind: "short", bob });
    ctx.fillStyle = "#0B0B10";
    ctx.fillRect(-11, -83 + bob, 22, 5);
    ctx.fillStyle = "#FACC15";
    ctx.fillRect(-2, -66, 4, 18);
    drawArm(ctx, 13, -58 + bob, 28, -84 + wave, "#0F172A", "#E9B98F", 7);
    drawArm(ctx, -13, -58 + bob, -26, -84 - wave, "#0F172A", "#E9B98F", 7);
    for (let k = 0; k < 4; k++) {
      ctx.save();
      ctx.translate(28, -88 + wave);
      ctx.rotate(-0.9 + k * 0.4);
      ctx.fillStyle = "#4ADE80";
      ctx.fillRect(0, -3, 24, 8);
      ctx.restore();
    }
    ctx.fillStyle = "#FDE047";
    ctx.font = "900 14px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("$$$", 0, -112 - Math.abs(Math.sin(t * 4)) * 6);
  } else if (look === "flexer") {
    // Lifestyle-inflation flexer: gold chain, shades, sparkler bottle
    npcBase(ctx, { shirt: "#1E1B4B", pants: "#F8FAFC", skin: "#8A5A3C", hair: "#111827", hairKind: "short", bob });
    ctx.strokeStyle = "#FACC15";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -64, 9, 0.2, Math.PI - 0.2);
    ctx.stroke();
    fillEll(ctx, 0, -53, 4, 4, "#FACC15");
    ctx.fillStyle = "#0B0B10";
    ctx.fillRect(-10, -82 + bob, 20, 5);
    drawArm(ctx, 13, -58 + bob, 26, -92 + wave * 0.5, "#1E1B4B", "#8A5A3C", 7);
    drawArm(ctx, -13, -58 + bob, -22, -42, "#1E1B4B", "#8A5A3C", 7);
    ctx.fillStyle = "#064E3B";
    drawRoundedRect(ctx, 24, -112 + wave * 0.5, 7, 24, 2);
    ctx.fill();
    ctx.strokeStyle = "#FDE047";
    ctx.lineWidth = 1.6;
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + t * 4;
      ctx.beginPath();
      ctx.moveTo(27, -116 + wave * 0.5);
      ctx.lineTo(27 + Math.cos(a) * 11, -116 + wave * 0.5 + Math.sin(a) * 11);
      ctx.stroke();
    }
  } else if (look === "scammer") {
    // Bad-advisor scammer: pale suit, slick hair, shades, "400% RETURNS" sign
    npcBase(ctx, { shirt: "#E2E8F0", pants: "#CBD5E1", skin: "#E9B98F", hair: "#111827", hairKind: "short", bob });
    ctx.fillStyle = "#0B0B10";
    ctx.fillRect(-10, -83 + bob, 20, 5);
    ctx.fillStyle = "#DC2626";
    ctx.fillRect(-2, -66, 4, 18);
    drawArm(ctx, 13, -58 + bob, 26, -92 + wave, "#E2E8F0", "#E9B98F", 7);
    drawArm(ctx, -13, -58 + bob, -22, -44, "#E2E8F0", "#E9B98F", 7);
    ctx.fillStyle = "#FACC15";
    drawRoundedRect(ctx, 16, -128 + wave, 44, 24, 3);
    ctx.fill();
    ctx.fillStyle = "#7F1D1D";
    ctx.font = "900 11px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("400%", 38, -119 + wave);
    ctx.font = "800 7px system-ui, sans-serif";
    ctx.fillText("RETURNS!", 38, -110 + wave);
  } else if (look === "dealer") {
    // Corner-spot stranger: hood, shades and a glowing mystery package
    npcBase(ctx, { shirt: "#1F2937", pants: "#0F172A", skin: "#8A5A3C", hair: "#111827", hairKind: "none", bob });
    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.arc(0, -80 + bob, 15.5, Math.PI * 0.92, Math.PI * 2.08);
    ctx.fill();
    ctx.fillRect(-15.5, -80 + bob, 5, 14);
    ctx.fillRect(10.5, -80 + bob, 5, 14);
    ctx.fillStyle = "#0B0F1A";
    ctx.fillRect(-9, -81 + bob, 18, 5);
    ctx.fillStyle = "#38E0FF";
    ctx.fillRect(-7, -80 + bob, 5, 2);
    ctx.fillRect(2, -80 + bob, 5, 2);
    drawArm(ctx, 13, -58 + bob, 28, -72 + bob + wave * 0.5, "#1F2937", "#8A5A3C", 7);
    drawArm(ctx, -13, -58 + bob, -20, -42 + bob, "#1F2937", "#8A5A3C", 7);
    ctx.save();
    glowOn("#A3E635", 14);
    ctx.fillStyle = "#6B4A2B";
    ctx.strokeStyle = "#A3E635";
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 24, -100 + bob, 22, 26, 4);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = "#D9F99D";
    ctx.font = "900 14px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("?", 35, -87 + bob);
  } else if (look === "mama") {
    // Baby mama on the chase: reaching arms, floating bottle icons
    npcBase(ctx, { shirt: "#A78BFA", pants: "#334155", skin: "#B98558", hair: "#1A0F0B", hairKind: "bun", bob });
    drawArm(ctx, 13, -58 + bob, 28, -84 + bob + wave * 0.4, "#A78BFA", "#B98558", 7);
    drawArm(ctx, -13, -58 + bob, -28, -84 + bob - wave * 0.4, "#A78BFA", "#B98558", 7);
    drawBottle(ctx, -22, -112 + Math.sin(t * 5) * 5, "#F472B6");
    drawBottle(ctx, 24, -118 - Math.sin(t * 5) * 5, "#60A5FA");
  } else {
    // Helpful School guide: teacher with graduation cap + open book
    npcBase(ctx, { shirt: "#2F7D5B", pants: "#475569", skin: "#C98E5B", hair: "#2A1810", hairKind: "short", skirt: true, bob: 0 });
    ctx.fillStyle = "#F8FAFC";
    ctx.fillRect(-4, -66, 8, 22);
    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.moveTo(-20, -92);
    ctx.lineTo(0, -102);
    ctx.lineTo(20, -92);
    ctx.lineTo(0, -84);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-9, -92, 18, 8);
    ctx.strokeStyle = "#FACC15";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -93);
    ctx.lineTo(17, -90);
    ctx.lineTo(18, -76);
    ctx.stroke();
    ctx.fillStyle = "#FACC15";
    ctx.beginPath();
    ctx.arc(18, -74, 3, 0, Math.PI * 2);
    ctx.fill();
    drawArm(ctx, 13, -58, 26, -80 + wave, "#2F7D5B", "#C98E5B", 7);
    drawArm(ctx, -13, -58, -22, -58, "#2F7D5B", "#C98E5B", 7);
    // open book
    ctx.fillStyle = "#FFFFFF";
    ctx.strokeStyle = "#1E3A8A";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-42, -66);
    ctx.lineTo(-22, -62);
    ctx.lineTo(-2, -66);
    ctx.lineTo(-2, -48);
    ctx.lineTo(-22, -44);
    ctx.lineTo(-42, -48);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-22, -62);
    ctx.lineTo(-22, -44);
    ctx.stroke();
    ctx.strokeStyle = "#94A3B8";
    ctx.lineWidth = 1;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.moveTo(-38, -60 + k * 4);
      ctx.lineTo(-26, -58 + k * 4);
      ctx.moveTo(-18, -58 + k * 4);
      ctx.lineTo(-6, -60 + k * 4);
      ctx.stroke();
    }
  }
}

// Rear 3D view of Player on Bike (Subway Surfers / Mario Kart perspective)
function draw3DPlayerBikeRear(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  rider: RiderConfig,
  upgrades: Upgrades,
  t: number,
  lift: number = 0
) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(1.5, 1.5);

  const sway = Math.sin(t * 12) * 2.5;
  const pedal = Math.sin(t * 14);

  // Soft ground shadow
  const shG = ctx.createRadialGradient(-6, 6, 2, -6, 6, 44);
  shG.addColorStop(0, "rgba(8,10,24,0.6)");
  shG.addColorStop(1, "rgba(8,10,24,0)");
  ctx.fillStyle = shG;
  ctx.beginPath();
  ctx.ellipse(-6, 6, 44, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  // Airborne: body rises, ground shadow stays on the road
  ctx.translate(0, -lift / 1.5);

  // Turbo Steering speed streaks
  if (upgrades.turboSteer) {
    ctx.strokeStyle = "rgba(250, 204, 21, 0.8)";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-28, -8);
    ctx.lineTo(-36, 20);
    ctx.moveTo(28, -8);
    ctx.lineTo(36, 20);
    ctx.stroke();
  }

  // Metallic bike paint gradient
  const bikeG = ctx.createLinearGradient(-16, 0, 16, 0);
  bikeG.addColorStop(0, mixHex(rider.bike, "#000000", 0.35));
  bikeG.addColorStop(0.45, mixHex(rider.bike, "#FFFFFF", 0.38));
  bikeG.addColorStop(1, mixHex(rider.bike, "#000000", 0.2));

  // Rear tire (glowing electric blue when Shock Tires upgraded!)
  const tireG = ctx.createLinearGradient(-10, 0, 10, 0);
  tireG.addColorStop(0, "#07090F");
  tireG.addColorStop(0.5, "#2C323E");
  tireG.addColorStop(1, "#07090F");
  ctx.fillStyle = tireG;
  ctx.strokeStyle = upgrades.shockTires ? "#38E0FF" : "#5B6372";
  ctx.lineWidth = upgrades.shockTires ? 4 : 2;
  drawRoundedRect(ctx, -9, -46, 18, 50, 9);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = "rgba(226,232,240,0.45)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-3, -40);
  ctx.lineTo(-3, -2);
  ctx.moveTo(3, -40);
  ctx.lineTo(3, -2);
  ctx.stroke();

  // Fender + seat stays + seat
  ctx.fillStyle = bikeG;
  drawRoundedRect(ctx, -12, -56, 24, 13, 6);
  ctx.fill();
  ctx.strokeStyle = bikeG;
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-12, -46);
  ctx.lineTo(-2, -24);
  ctx.moveTo(12, -46);
  ctx.lineTo(2, -24);
  ctx.stroke();
  ctx.strokeStyle = rider.bike2;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-12, -46);
  ctx.lineTo(-2, -24);
  ctx.moveTo(12, -46);
  ctx.lineTo(2, -24);
  ctx.stroke();
  ctx.fillStyle = "#10131B";
  drawRoundedRect(ctx, -9, -62, 18, 8, 4);
  ctx.fill();

  // Legs in cargo pants (pedaling) + sneakers
  const legG = ctx.createLinearGradient(-16, 0, 16, 0);
  legG.addColorStop(0, mixHex(rider.pants, "#000000", 0.3));
  legG.addColorStop(1, mixHex(rider.pants, "#FFE2B0", 0.15));
  for (const side of [-1, 1]) {
    const off = pedal * 5 * side;
    ctx.fillStyle = legG;
    drawRoundedRect(ctx, side < 0 ? -16 : 3, -62 + off * 0.5, 13, 34, 5);
    ctx.fill();
    ctx.fillStyle = "#F1F5F9";
    drawRoundedRect(ctx, side < 0 ? -18 : 2, -30 + off, 16, 9, 4);
    ctx.fill();
    ctx.fillStyle = rider.accent;
    ctx.fillRect(side < 0 ? -18 : 2, -23 + off, 16, 2.4);
  }

  // Handlebars (grips + stem)
  ctx.strokeStyle = "#CBD5E1";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-38, -70 + sway);
  ctx.lineTo(38, -70 - sway);
  ctx.stroke();
  ctx.strokeStyle = "#0B0E15";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-40, -70 + sway);
  ctx.lineTo(-33, -70 + sway);
  ctx.moveTo(33, -70 - sway);
  ctx.lineTo(40, -70 - sway);
  ctx.stroke();

  // Bumper Guard front silver shield peeking around bars
  if (upgrades.bumperGuard) {
    ctx.strokeStyle = "#E2E8F0";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, -66, 44, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  }

  // Hood (Neutral) sits behind the head
  const cx = sway * 0.4;
  if (rider.id === "neutral") {
    ctx.fillStyle = "#14171F";
    ctx.beginPath();
    ctx.ellipse(cx, -112, 21, 22, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Jacket torso with sun-side highlight
  const jG = ctx.createLinearGradient(-24, 0, 24, 0);
  jG.addColorStop(0, mixHex(rider.shirt, "#000000", 0.32));
  jG.addColorStop(0.55, rider.shirt);
  jG.addColorStop(1, mixHex(rider.shirt, "#FFE6B0", 0.28));
  ctx.fillStyle = jG;
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = 1.6;
  drawRoundedRect(ctx, -24 + cx, -106, 48, 52, 15);
  ctx.fill();
  ctx.stroke();
  // jacket hem band
  ctx.fillStyle = rider.sleeve;
  ctx.fillRect(-22 + cx, -58, 44, 5);

  if (rider.id === "neutral") {
    // cracked neon-cyan accents across the back of the dark hoodie
    ctx.strokeStyle = "#38E0FF";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-14 + cx, -100);
    ctx.lineTo(-6 + cx, -88);
    ctx.lineTo(-12 + cx, -78);
    ctx.lineTo(-4 + cx, -66);
    ctx.moveTo(12 + cx, -98);
    ctx.lineTo(6 + cx, -86);
    ctx.lineTo(13 + cx, -74);
    ctx.stroke();
  } else {
    // varsity back patch
    ctx.fillStyle = rider.accent;
    ctx.strokeStyle = rider.sleeve;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, -82, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "900 11px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(rider.label[0], cx, -82);
  }

  // Arms gripping handlebars (varsity sleeves / hoodie sleeves)
  ctx.strokeStyle = rider.sleeve;
  ctx.lineWidth = 10;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-23 + cx, -94);
  ctx.lineTo(-33, -71 + sway);
  ctx.moveTo(23 + cx, -94);
  ctx.lineTo(33, -71 - sway);
  ctx.stroke();
  ctx.fillStyle = rider.skin;
  ctx.beginPath();
  ctx.arc(-34, -70 + sway, 4.6, 0, Math.PI * 2);
  ctx.arc(34, -70 - sway, 4.6, 0, Math.PI * 2);
  ctx.fill();

  // Neck & head from behind
  const skinG = ctx.createLinearGradient(-16, 0, 16, 0);
  skinG.addColorStop(0, mixHex(rider.skin, "#000000", 0.3));
  skinG.addColorStop(1, mixHex(rider.skin, "#FFD9A0", 0.18));
  ctx.fillStyle = skinG;
  ctx.fillRect(-5 + cx, -112, 10, 10);
  ctx.beginPath();
  ctx.ellipse(cx, -120, 15, 17, 0, 0, Math.PI * 2);
  ctx.fill();

  if (rider.id === "male") {
    // short twists
    ctx.fillStyle = rider.hair;
    ctx.beginPath();
    ctx.ellipse(cx, -126, 15.5, 12, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(cx - 15, -127, 30, 7);
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.arc(cx + i * 4.6, -136 + Math.abs(i) * 1.6, 4.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (rider.id === "female") {
    // long braids with gold beads
    ctx.fillStyle = rider.hair;
    ctx.beginPath();
    ctx.ellipse(cx, -124, 16.5, 15, 0, Math.PI * 0.95, Math.PI * 2.05);
    ctx.fill();
    ctx.fillRect(cx - 16, -125, 32, 12);
    ctx.strokeStyle = rider.hair;
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(cx - 9, -112);
    ctx.quadraticCurveTo(cx - 14, -96, cx - 10 + sway * 0.5, -78);
    ctx.moveTo(cx + 9, -112);
    ctx.quadraticCurveTo(cx + 14, -96, cx + 10 + sway * 0.5, -78);
    ctx.stroke();
    ctx.fillStyle = "#FACC15";
    ctx.beginPath();
    ctx.arc(cx - 10 + sway * 0.5, -77, 2.6, 0, Math.PI * 2);
    ctx.arc(cx + 10 + sway * 0.5, -77, 2.6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // hood up + cyan visor temple arms
    ctx.fillStyle = "#14171F";
    ctx.beginPath();
    ctx.ellipse(cx, -122, 17.5, 16, 0, Math.PI * 0.9, Math.PI * 2.1);
    ctx.fill();
    ctx.fillRect(cx - 17, -123, 34, 11);
    ctx.fillStyle = "#38E0FF";
    ctx.fillRect(cx - 18, -120, 3, 7);
    ctx.fillRect(cx + 15, -120, 3, 7);
  }

  ctx.restore();
}

// Rear 3D view of Player's Tiered Car (Starter Beater, Street Coupe, Dream Supercar)
function draw3DPlayerCarRear(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  tier: CarTier,
  coupeColor: string,
  upgrades: Upgrades,
  lift: number = 0
) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(1.3, 1.3);

  const isBeater = tier === "beater";
  const isSuper = tier === "supercar";
  const bodyCol = isBeater ? "#8A8173" : isSuper ? "#F2B424" : coupeColor;
  const trimCol = isBeater ? "#B3AA9C" : isSuper ? "#38E0FF" : "#C6F6F0";

  // Soft ground shadow (+ cyan underglow on the Supercar)
  const shG = ctx.createRadialGradient(0, 6, 4, 0, 6, 90);
  shG.addColorStop(0, "rgba(6,8,20,0.65)");
  shG.addColorStop(1, "rgba(6,8,20,0)");
  ctx.fillStyle = shG;
  ctx.beginPath();
  ctx.ellipse(0, 6, 90, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  if (isSuper) {
    const ug = ctx.createRadialGradient(0, 4, 4, 0, 4, 80);
    ug.addColorStop(0, "rgba(56,224,255,0.55)");
    ug.addColorStop(1, "rgba(56,224,255,0)");
    ctx.fillStyle = ug;
    ctx.beginPath();
    ctx.ellipse(0, 4, 80, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Airborne: body rises, ground shadow stays on the road
  ctx.translate(0, -lift / 1.3);

  // Rear tires with rim glints (cyan glow when Sport Suspension upgraded!)
  const tW = isSuper ? 24 : 20;
  const tX = isSuper ? 66 : 62;
  const tg = ctx.createLinearGradient(0, -32, 0, 4);
  tg.addColorStop(0, "#2A303C");
  tg.addColorStop(1, "#06080D");
  for (const s of [-1, 1]) {
    ctx.fillStyle = tg;
    ctx.strokeStyle = upgrades.shockTires ? "#38E0FF" : "#3B4352";
    ctx.lineWidth = upgrades.shockTires ? 3.5 : 1.5;
    drawRoundedRect(ctx, s < 0 ? -tX - tW + 10 : tX - 10, -32, tW, 36, 6);
    ctx.fill();
    ctx.stroke();
  }

  // Glossy lower body with vertical shading
  const bG = ctx.createLinearGradient(0, -60, 0, -6);
  bG.addColorStop(0, mixHex(bodyCol, "#FFFFFF", isBeater ? 0.12 : 0.4));
  bG.addColorStop(0.35, bodyCol);
  bG.addColorStop(1, mixHex(bodyCol, "#000000", isBeater ? 0.4 : 0.5));
  ctx.fillStyle = bG;
  ctx.strokeStyle = trimCol;
  ctx.lineWidth = 2;
  const bw = isSuper ? 72 : 66;
  drawRoundedRect(ctx, -bw, -58, bw * 2, 50, isSuper ? 16 : isBeater ? 5 : 13);
  ctx.fill();
  ctx.stroke();
  // gloss streak across the trunk lid
  if (!isBeater) {
    ctx.fillStyle = "rgba(255,255,255,0.28)";
    drawRoundedRect(ctx, -bw + 8, -56, bw * 2 - 16, 5, 3);
    ctx.fill();
  }

  // Cabin with rear glass reflecting the sunset
  const cabTop = isSuper ? -82 : isBeater ? -96 : -90;
  const cabInset = isSuper ? 30 : 38;
  ctx.fillStyle = bG;
  ctx.beginPath();
  ctx.moveTo(-bw + 14, -56);
  ctx.lineTo(-cabInset, cabTop);
  ctx.lineTo(cabInset, cabTop);
  ctx.lineTo(bw - 14, -56);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  const glass = ctx.createLinearGradient(0, cabTop, 0, -56);
  glass.addColorStop(0, "#9AAEDB");
  glass.addColorStop(0.5, "#3A4468");
  glass.addColorStop(1, "#11172A");
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(-bw + 22, -58);
  ctx.lineTo(-cabInset + 7, cabTop + 5);
  ctx.lineTo(cabInset - 7, cabTop + 5);
  ctx.lineTo(bw - 22, -58);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(255,226,170,0.28)";
  ctx.beginPath();
  ctx.moveTo(-8, cabTop + 5);
  ctx.lineTo(14, cabTop + 5);
  ctx.lineTo(-4, -58);
  ctx.lineTo(-26, -58);
  ctx.closePath();
  ctx.fill();

  // Dream Supercar rear wing spoiler
  if (isSuper) {
    ctx.strokeStyle = "#0F172A";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-48, -66);
    ctx.lineTo(-48, -78);
    ctx.moveTo(48, -66);
    ctx.lineTo(48, -78);
    ctx.stroke();
    ctx.fillStyle = "#0F172A";
    ctx.strokeStyle = "#38E0FF";
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, -74, -88, 148, 10, 4);
    ctx.fill();
    ctx.stroke();
  }

  // Rust patches & dent on Starter Beater
  if (isBeater) {
    ctx.fillStyle = "#9A4A1E";
    ctx.fillRect(-46, -38, 22, 12);
    ctx.fillRect(20, -24, 18, 9);
    ctx.fillStyle = "#6E4A2A";
    ctx.fillRect(-20, -50, 12, 6);
    ctx.strokeStyle = "rgba(0,0,0,0.3)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(30, -52);
    ctx.lineTo(44, -34);
    ctx.stroke();
  }

  // Taillights: glowing LED bars (Coupe/Supercar) vs dim bulbs (Beater)
  ctx.save();
  if (isBeater) {
    ctx.fillStyle = "#A31F1F";
    drawRoundedRect(ctx, -58, -46, 18, 11, 3);
    ctx.fill();
    drawRoundedRect(ctx, 40, -46, 18, 11, 3);
    ctx.fill();
  } else {
    ctx.shadowColor = "#FF2A2A";
    ctx.shadowBlur = 16;
    ctx.fillStyle = "#FF3B3B";
    if (isSuper) {
      drawRoundedRect(ctx, -bw + 4, -46, bw * 2 - 8, 5, 2.5);
      ctx.fill();
      drawRoundedRect(ctx, -bw + 4, -40, 30, 8, 3);
      ctx.fill();
      drawRoundedRect(ctx, bw - 34, -40, 30, 8, 3);
      ctx.fill();
    } else {
      drawRoundedRect(ctx, -60, -46, 40, 6, 3);
      ctx.fill();
      drawRoundedRect(ctx, 20, -46, 40, 6, 3);
      ctx.fill();
      drawRoundedRect(ctx, -60, -39, 14, 6, 3);
      ctx.fill();
      drawRoundedRect(ctx, 46, -39, 14, 6, 3);
      ctx.fill();
    }
  }
  ctx.restore();

  // License plate
  ctx.fillStyle = "#F8FAFC";
  drawRoundedRect(ctx, -19, -34, 38, 14, 3);
  ctx.fill();
  ctx.fillStyle = "#0F172A";
  ctx.font = "900 9px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(isSuper ? "DREAM" : isBeater ? "START" : "LIFE", 0, -27);

  // Exhausts / Nitro flames
  ctx.fillStyle = "#2A303B";
  ctx.beginPath();
  ctx.ellipse(-34, -9, 7, 5, 0, 0, Math.PI * 2);
  ctx.ellipse(34, -9, 7, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (isSuper || upgrades.turboSteer) {
    ctx.save();
    ctx.shadowColor = isSuper ? "#38E0FF" : "#FACC15";
    ctx.shadowBlur = 14;
    ctx.fillStyle = isSuper ? "#7FEAFF" : "#FACC15";
    ctx.beginPath();
    ctx.ellipse(-34, -3, 6, 11, 0, 0, Math.PI * 2);
    ctx.ellipse(34, -3, 6, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Reinforced Frame silver rear trim
  if (upgrades.bumperGuard) {
    ctx.strokeStyle = "#E2E8F0";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-bw, -8);
    ctx.lineTo(bw, -8);
    ctx.stroke();
  }

  ctx.restore();
}

function drawStageVehicleRear(
  ctx: CanvasRenderingContext2D,
  stage: StageMode,
  sx: number,
  sy: number,
  coupeColor: string,
  upgrades: Upgrades,
  lift: number
) {
  const kind = vehicleKindForStage(stage);
  if (kind === "young-sedan") drawYoungSedanRear(ctx, sx, sy, upgrades, lift);
  else if (kind === "executive-suv") drawAdultSuvRear(ctx, sx, sy, upgrades, lift);
  else draw3DPlayerCarRear(ctx, sx, sy, "coupe", coupeColor || "#F97316", upgrades, lift);
}

function drawYoungSedanRear(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  upgrades: Upgrades,
  lift: number
) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(1.28, 1.28);
  ctx.translate(0, -lift / 1.28);
  fillEll(ctx, 0, 8, 96, 16, "rgba(6,8,20,0.55)");
  const body = "#2563EB";
  for (const s of [-1, 1]) {
    ctx.fillStyle = "#111827";
    drawRoundedRect(ctx, s < 0 ? -78 : 58, -30, 20, 34, 5);
    ctx.fill();
  }
  ctx.fillStyle = body;
  ctx.strokeStyle = "#93C5FD";
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, -70, -54, 140, 48, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-58, -52);
  ctx.lineTo(-42, -98);
  ctx.lineTo(42, -98);
  ctx.lineTo(58, -52);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#1E3A8A";
  ctx.beginPath();
  ctx.moveTo(-48, -56);
  ctx.lineTo(-36, -92);
  ctx.lineTo(36, -92);
  ctx.lineTo(48, -56);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#DBEAFE";
  ctx.fillRect(-2, -92, 4, 36);
  ctx.fillStyle = "#F87171";
  drawRoundedRect(ctx, -64, -42, 28, 8, 3);
  ctx.fill();
  drawRoundedRect(ctx, 36, -42, 28, 8, 3);
  ctx.fill();
  ctx.fillStyle = "#F8FAFC";
  drawRoundedRect(ctx, -18, -32, 36, 13, 3);
  ctx.fill();
  ctx.fillStyle = "#0F172A";
  ctx.font = "900 8px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("SEDAN", 0, -23);
  if (upgrades.bumperGuard) {
    ctx.strokeStyle = "#E2E8F0";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-70, -8);
    ctx.lineTo(70, -8);
    ctx.stroke();
  }
  ctx.restore();
}

function drawAdultSuvRear(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  upgrades: Upgrades,
  lift: number
) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(1.34, 1.34);
  ctx.translate(0, -lift / 1.34);
  fillEll(ctx, 0, 8, 104, 18, "rgba(6,8,20,0.58)");
  const body = "#0F172A";
  for (const s of [-1, 1]) {
    ctx.fillStyle = "#020617";
    drawRoundedRect(ctx, s < 0 ? -84 : 62, -34, 22, 40, 6);
    ctx.fill();
  }
  ctx.fillStyle = body;
  ctx.strokeStyle = "#FDE68A";
  ctx.lineWidth = 2.2;
  drawRoundedRect(ctx, -76, -62, 152, 58, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#1E293B";
  drawRoundedRect(ctx, -62, -112, 124, 54, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#334155";
  drawRoundedRect(ctx, -54, -104, 108, 28, 6);
  ctx.fill();
  ctx.strokeStyle = "#FACC15";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-58, -114);
  ctx.lineTo(58, -114);
  ctx.stroke();
  ctx.fillStyle = "#FCA5A5";
  drawRoundedRect(ctx, -70, -48, 22, 14, 3);
  ctx.fill();
  drawRoundedRect(ctx, 48, -48, 22, 14, 3);
  ctx.fill();
  ctx.fillStyle = "#F8FAFC";
  drawRoundedRect(ctx, -20, -34, 40, 14, 3);
  ctx.fill();
  ctx.fillStyle = "#0F172A";
  ctx.font = "900 8px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("SUV", 0, -24);
  if (upgrades.bumperGuard) {
    ctx.strokeStyle = "#E2E8F0";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-76, -8);
    ctx.lineTo(76, -8);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFamilyChaseGroup(
  ctx: CanvasRenderingContext2D,
  eng: GameEngine,
  playerWorldX: number,
  camX: number,
  shakeX: number
) {
  if (eng.kidsCount <= 0) return;
  const n = Math.max(1, Math.min(6, eng.kidsCount));
  const z = eng.familyCaught ? -12 : -20;
  const p = project3D(playerWorldX, 0, z, camX, shakeX);
  if (p.scale < 0.12) return;
  const sy = Math.min(p.sy, CH - 78);
  ctx.save();
  ctx.translate(p.sx, sy);
  ctx.scale(Math.max(0.92, p.scale) * 1.35, Math.max(0.92, p.scale) * 1.35);
  fillEll(ctx, 0, 4, 46 + n * 16, 10, "rgba(0,0,0,0.34)");
  ctx.save();
  ctx.translate(0, -8);
  ctx.scale(1.15, 1.15);
  drawNpc(ctx, "mama", eng.time * 1.4, 1);
  ctx.restore();
  for (let i = 0; i < n; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const off = 34 + Math.floor(i / 2) * 30;
    ctx.save();
    ctx.translate(side * off, 2);
    ctx.scale(0.7, 0.7);
    drawKidChaser(ctx, i, eng.time * 1.6);
    ctx.restore();
  }
  ctx.restore();
}


// Dramatic curved Loop-Back Highway transition (covert trap reveal)
// Young Adult finale: 2-lane fork. LEFT = flashing neon lures (decoy), RIGHT = quiet disciplined path.
function drawYoungFork(
  ctx: CanvasRenderingContext2D,
  eng: GameEngine,
  camX: number,
  shakeX: number
) {
  const zs = Math.max(-75, toWorldZ(eng.youngForkY + 140));
  if (zs >= Z_MAX - 30) return;
  const t = eng.time;
  const SW = ROAD_HALF_3D + 40;
  const flash = 0.5 + 0.5 * Math.sin(t * 9);

  // Left half: strobing neon lure lane
  ctx.fillStyle = flash > 0.5 ? "rgba(255,46,140,0.34)" : "rgba(56,224,255,0.30)";
  quadPath(
    ctx,
    project3D(-SW, 0, Z_MAX, camX, shakeX),
    project3D(-8, 0, Z_MAX, camX, shakeX),
    project3D(-8, 0, zs, camX, shakeX),
    project3D(-SW, 0, zs, camX, shakeX)
  );
  ctx.fill();
  // Right half: calm sunlit lane
  ctx.fillStyle = eng.stage === "adult" ? "rgba(110,231,240,0.28)" : "rgba(160,235,170,0.20)";
  quadPath(
    ctx,
    project3D(8, 0, Z_MAX, camX, shakeX),
    project3D(SW, 0, Z_MAX, camX, shakeX),
    project3D(SW, 0, zs, camX, shakeX),
    project3D(8, 0, zs, camX, shakeX)
  );
  ctx.fill();
  // Divider
  const dn = project3D(0, 0, Math.max(zs, -60), camX, shakeX);
  const df = project3D(0, 0, Z_MAX, camX, shakeX);
  ctx.strokeStyle = "#FACC15";
  ctx.lineWidth = Math.max(3, 14 * dn.scale);
  ctx.setLineDash([18, 12]);
  ctx.beginPath();
  ctx.moveTo(dn.sx, dn.sy);
  ctx.lineTo(df.sx, df.sy);
  ctx.stroke();
  ctx.setLineDash([]);

  // Neon lure signs on the LEFT only
  const adultFork = eng.stage === "adult";
  const lures = adultFork ? ["AFFAIR ♥", "SCANDAL!", "FORECLOSURE"] : ["FAST CASH", "PARTY!", "LOVE"];
  const colors = adultFork ? ["#FF2E8C", "#FACC15", "#EF4444"] : ["#FF2E8C", "#38E0FF", "#FACC15"];
  for (let i = 0; i < 3; i++) {
    const z = Math.max(zs + 90, 120) + i * 190;
    if (z > Z_MAX - 40) continue;
    const c = project3D(-ROAD_HALF_3D * 0.5, 120, z, camX, shakeX);
    if (c.scale < 0.1) continue;
    const on = Math.sin(t * 8 + i * 2) > -0.3;
    ctx.save();
    ctx.shadowColor = colors[i];
    ctx.shadowBlur = on ? 18 : 2;
    ctx.fillStyle = "#12061F";
    ctx.strokeStyle = on ? colors[i] : "#4B3A66";
    ctx.lineWidth = Math.max(2, 4 * c.scale);
    drawRoundedRect(ctx, c.sx - 90 * c.scale, c.sy - 24 * c.scale, 180 * c.scale, 48 * c.scale, 10 * c.scale);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = on ? colors[i] : "#6B5A88";
    ctx.font = "900 " + Math.max(9, Math.floor(26 * c.scale)) + "px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(lures[i], c.sx, c.sy);
  }

  // Quiet golden gate on the RIGHT, far ahead
  const gz = Z_MAX - 140;
  const gL = project3D(30, 0, gz, camX, shakeX);
  const gR = project3D(ROAD_HALF_3D + 10, 0, gz, camX, shakeX);
  const tL = project3D(30, 170, gz, camX, shakeX);
  const tR = project3D(ROAD_HALF_3D + 10, 170, gz, camX, shakeX);
  ctx.strokeStyle = "#E9C46A";
  ctx.lineWidth = Math.max(2, 9 * gL.scale);
  ctx.beginPath();
  ctx.moveTo(gL.sx, gL.sy);
  ctx.lineTo(tL.sx, tL.sy);
  ctx.moveTo(gR.sx, gR.sy);
  ctx.lineTo(tR.sx, tR.sy);
  ctx.lineTo(tL.sx, tL.sy);
  ctx.stroke();
  ctx.fillStyle = "#FDF2C8";
  ctx.font = "800 " + Math.max(8, Math.floor(22 * gL.scale)) + "px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.fillText(adultFork ? "MARINA PIER ⚓ YACHT" : "FULL ADULTHOOD", (tL.sx + tR.sx) / 2, tL.sy - 3 * gL.scale);

  // Bait on the wrong side: matching distractor + neon arrow
  drawTurnThisWay(ctx, -1, Math.max(zs + 40, 150), adultFork ? "lovegirl" : "vip", camX, shakeX, -ROAD_HALF_3D * 0.78);
}

// Endless Losing Path: crimson-and-purple sky, red sun, tinted road and neon gantry signs
function drawLosingHighway(
  ctx: CanvasRenderingContext2D,
  eng: GameEngine,
  camX: number,
  shakeX: number
) {
  const t = eng.time;
  const pulse = 0.5 + 0.5 * Math.sin(t * 3);
  const sg = ctx.createLinearGradient(0, 0, 0, HORIZON_Y);
  sg.addColorStop(0, "rgba(60,0,110,0.66)");
  sg.addColorStop(0.6, "rgba(160,10,60,0.56)");
  sg.addColorStop(1, "rgba(255,40,60,0.46)");
  ctx.fillStyle = sg;
  ctx.fillRect(0, 0, CW, HORIZON_Y);
  const sx0 = CW * 0.66;
  const sy0 = HORIZON_Y - 40;
  const rg = ctx.createRadialGradient(sx0, sy0, 6, sx0, sy0, 260);
  rg.addColorStop(0, "rgba(255,70,70,0.9)");
  rg.addColorStop(0.2, "rgba(255,30,60,0.5)");
  rg.addColorStop(1, "rgba(120,0,80,0)");
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, CW, HORIZON_Y);
  fillEll(ctx, sx0, sy0, 46 + 4 * pulse, 46 + 4 * pulse, "#FF3B4E");
  const gg = ctx.createLinearGradient(0, HORIZON_Y, 0, CH);
  gg.addColorStop(0, "rgba(150,0,70,0.3)");
  gg.addColorStop(1, "rgba(70,0,100,0.36)");
  ctx.fillStyle = gg;
  ctx.fillRect(0, HORIZON_Y, CW, CH - HORIZON_Y);

  const texts = ["KEEP GOING", "NO EXIT", "ALMOST THERE?", "ONE MORE LAP", "NO FINISH LINE"];
  const period = 520;
  const scrollZ = eng.scrollY * 2.25;
  for (let n = Math.ceil(scrollZ / period); n * period - scrollZ < Z_MAX; n++) {
    const z = n * period - scrollZ;
    if (z < 30) continue;
    const pL = project3D(-ROAD_HALF_3D - 18, 0, z, camX, shakeX);
    const pR = project3D(ROAD_HALF_3D + 18, 0, z, camX, shakeX);
    const tL = project3D(-ROAD_HALF_3D - 18, 200, z, camX, shakeX);
    const tR = project3D(ROAD_HALF_3D + 18, 200, z, camX, shakeX);
    if (pL.scale < 0.1) continue;
    const neon = n % 2 === 0 ? "#FF2E63" : "#C026D3";
    ctx.save();
    ctx.shadowColor = neon;
    ctx.shadowBlur = 14 * pL.scale + 4;
    ctx.strokeStyle = neon;
    ctx.lineWidth = Math.max(3, 12 * pL.scale);
    ctx.beginPath();
    ctx.moveTo(pL.sx, pL.sy);
    ctx.lineTo(tL.sx, tL.sy);
    ctx.moveTo(pR.sx, pR.sy);
    ctx.lineTo(tR.sx, tR.sy);
    ctx.stroke();
    const bw = tR.sx - tL.sx;
    const bh = Math.max(16, 50 * pL.scale);
    ctx.fillStyle = "rgba(20,4,40,0.92)";
    ctx.lineWidth = Math.max(2, 4 * pL.scale);
    drawRoundedRect(ctx, tL.sx, tL.sy - bh / 2, bw, bh, Math.max(5, 10 * pL.scale));
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = "#FFD1DC";
    ctx.font = "900 " + Math.max(10, Math.floor(24 * pL.scale)) + "px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(texts[n % texts.length], (tL.sx + tR.sx) / 2, tL.sy);
  }
}

function drawLoopBackOverlay(
  ctx: CanvasRenderingContext2D,
  progressRaw: number,
  penalty: number,
  t: number,
  endless: boolean = false,
  endlessTitle: string = "ENDLESS LOSING PATH"
) {
  const p = Math.max(0, Math.min(1, progressRaw));
  ctx.save();
  ctx.fillStyle = "rgba(8, 6, 30, " + Math.min(0.86, p * 2.4).toFixed(2) + ")";
  ctx.fillRect(0, 0, CW, CH);

  // Curved highway ramp: up the right side, hairpin over the top, back down the left
  const pts: { x: number; y: number }[] = [];
  for (let y = 1180; y >= 760; y -= 14) pts.push({ x: 520, y });
  for (let a = 0; a <= Math.PI; a += 0.08) pts.push({ x: 380 + Math.cos(a) * 140, y: 760 - Math.sin(a) * 200 });
  for (let y = 760; y <= 1000; y += 14) pts.push({ x: 240, y });
  const visible = Math.max(2, Math.floor(pts.length * Math.min(1, p * 1.25)));
  const drawPath = (w: number, col: string) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (let i = 0; i < visible; i++) {
      if (i === 0) ctx.moveTo(pts[i].x, pts[i].y);
      else ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.stroke();
  };
  drawPath(112, "#FACC15");
  drawPath(98, "#2A2D3E");
  ctx.setLineDash([26, 22]);
  ctx.lineDashOffset = -t * 160;
  drawPath(5, "#FFF6DC");
  ctx.setLineDash([]);

  // Glowing marker racing along the ramp
  const head = pts[visible - 1];
  const glow = ctx.createRadialGradient(head.x, head.y, 4, head.x, head.y, 54);
  glow.addColorStop(0, "rgba(125,231,255,0.95)");
  glow.addColorStop(1, "rgba(125,231,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(head.x - 56, head.y - 56, 112, 112);
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.arc(head.x, head.y, 9, 0, Math.PI * 2);
  ctx.fill();

  // Highway sign at the end of the ramp
  if (p > 0.55) {
    const a = Math.min(1, (p - 0.55) * 4);
    ctx.globalAlpha = a;
    ctx.fillStyle = endless ? "#7F1D1D" : "#0B6B3A";
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 4;
    drawRoundedRect(ctx, 270, 1020, 300, 92, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "900 34px system-ui, sans-serif";
    ctx.fillText(endless ? "NO FINISH LINE" : "SQUARE ONE", 420, 1051, 270);
    ctx.font = "800 18px system-ui, sans-serif";
    ctx.fillText(endless ? endlessTitle : "KID HIGHWAY • BACK ON YOUR BIKE", 420, 1087, 270);
    ctx.globalAlpha = 1;
  }

  // Callout text
  const ta = Math.min(1, p * 4);
  ctx.globalAlpha = ta;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 50px system-ui, sans-serif";
  ctx.fillStyle = "#0F172A";
  ctx.fillText(endless ? "COVERT TRAP!" : "COVERT LOOP-BACK!", CW / 2 + 3, 233, 660);
  ctx.fillStyle = "#FDE047";
  ctx.fillText(endless ? "COVERT TRAP!" : "COVERT LOOP-BACK!", CW / 2, 230, 660);
  ctx.font = "800 26px system-ui, sans-serif";
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText(endless ? "That distraction pulled you onto the" : "That distraction led straight to a", CW / 2, 292, 660);
  ctx.fillText(endless ? "Endless Losing Path…" : "highway back to Square One!", CW / 2, 328, 660);
  if (p > 0.25) {
    ctx.font = "900 38px system-ui, sans-serif";
    ctx.fillStyle = "#FB7185";
    ctx.fillText(penalty + " LIFE POINTS", CW / 2, 400, 660);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

// Teenage-stage 3-way fork (LEFT / STRAIGHT / RIGHT): two flashy decoy ramps + one quiet correct ramp
function drawTeenFork(
  ctx: CanvasRenderingContext2D,
  eng: GameEngine,
  camX: number,
  shakeX: number
) {
  const zs = Math.max(-75, toWorldZ(eng.teenForkY + 140));
  if (zs >= Z_MAX - 30) return;
  const span = Z_MAX - zs;
  const t = eng.time;
  const SEG = 16;
  const SW = ROAD_HALF_3D + 52;

  // Dark void under/between the elevated ramps
  ctx.fillStyle = "#0A0720";
  quadPath(
    ctx,
    project3D(-SW, 0, Z_MAX, camX, shakeX),
    project3D(SW, 0, Z_MAX, camX, shakeX),
    project3D(SW, 0, zs, camX, shakeX),
    project3D(-SW, 0, zs, camX, shakeX)
  );
  ctx.fill();

  const ramps = [
    { id: 0, a0: -300, b0: -150, a1: -620, b1: -420, rise: 100 },
    { id: 1, a0: -150, b0: 150, a1: -125, b1: 125, rise: 230 },
    { id: 2, a0: 150, b0: 300, a1: 420, b1: 620, rise: 100 },
  ];
  const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

  for (const r of ramps) {
    const isCorrect = r.id === eng.teenForkCorrect;
    const neon = r.id === 0 ? "#FF4FA3" : r.id === 2 ? "#38E0FF" : "#FFB347";
    const pulse = 0.6 + 0.4 * Math.sin(t * 8 + r.id);
    for (let k = SEG - 1; k >= 0; k--) {
      const u0 = k / SEG;
      const u1 = (k + 1) / SEG;
      const z0 = zs + span * u0;
      const z1 = zs + span * u1;
      const pl0 = project3D(lerp(r.a0, r.a1, u0), r.rise * u0, z0, camX, shakeX);
      const pr0 = project3D(lerp(r.b0, r.b1, u0), r.rise * u0, z0, camX, shakeX);
      const pl1 = project3D(lerp(r.a0, r.a1, u1), r.rise * u1, z1, camX, shakeX);
      const pr1 = project3D(lerp(r.b0, r.b1, u1), r.rise * u1, z1, camX, shakeX);
      // support pillar
      if (k % 3 === 1) {
        const mx = (lerp(r.a0, r.a1, u0) + lerp(r.b0, r.b1, u0)) / 2;
        const top = project3D(mx, r.rise * u0, z0, camX, shakeX);
        const bot = project3D(mx, 0, z0, camX, shakeX);
        ctx.strokeStyle = "#1A1236";
        ctx.lineWidth = Math.max(2, 16 * top.scale);
        ctx.beginPath();
        ctx.moveTo(top.sx, top.sy);
        ctx.lineTo(bot.sx, bot.sy);
        ctx.stroke();
      }
      ctx.fillStyle = isCorrect
        ? k % 2 === 0 ? "#4A4F5E" : "#454A59"
        : k % 2 === 0 ? "#2E1A57" : "#291650";
      quadPath(ctx, pl1, pr1, pr0, pl0);
      ctx.fill();
      // center dashes
      if (k % 2 === 1) {
        const cm0 = project3D((lerp(r.a0, r.a1, u0) + lerp(r.b0, r.b1, u0)) / 2, r.rise * u0, z0, camX, shakeX);
        const cm1 = project3D((lerp(r.a0, r.a1, u1) + lerp(r.b0, r.b1, u1)) / 2, r.rise * u1, z1, camX, shakeX);
        ctx.strokeStyle = isCorrect ? "#F1EEE4" : neon;
        ctx.lineWidth = Math.max(1, 5 * cm0.scale);
        ctx.beginPath();
        ctx.moveTo(cm0.sx, cm0.sy);
        ctx.lineTo(cm1.sx, cm1.sy);
        ctx.stroke();
      }
    }
    // Edge lines: glowing neon on decoys, plain white on the quiet correct ramp
    ctx.save();
    if (!isCorrect) {
      ctx.shadowColor = neon;
      ctx.shadowBlur = 12 * pulse;
    }
    ctx.strokeStyle = isCorrect ? "#D9D6CC" : neon;
    ctx.lineWidth = isCorrect ? 2.5 : 4;
    for (const edge of [0, 1]) {
      ctx.beginPath();
      for (let k = 0; k <= SEG; k++) {
        const u = k / SEG;
        const p = project3D(edge === 0 ? lerp(r.a0, r.a1, u) : lerp(r.b0, r.b1, u), r.rise * u, zs + span * u, camX, shakeX);
        if (k === 0) ctx.moveTo(p.sx, p.sy);
        else ctx.lineTo(p.sx, p.sy);
      }
      ctx.stroke();
    }
    ctx.restore();

    if (!isCorrect) {
      // Flashy neon sign board above the ramp mouth
      const u = 0.2;
      const cx = (lerp(r.a0, r.a1, u) + lerp(r.b0, r.b1, u)) / 2;
      const bp = project3D(cx, r.rise * u + 210, zs + span * u, camX, shakeX);
      if (bp.scale > 0.1) {
        const w = 300 * bp.scale;
        const h = 62 * bp.scale;
        ctx.save();
        ctx.shadowColor = neon;
        ctx.shadowBlur = 16 * pulse;
        ctx.fillStyle = "#12072C";
        ctx.strokeStyle = neon;
        ctx.lineWidth = Math.max(2, 4 * bp.scale);
        drawRoundedRect(ctx, bp.sx - w / 2, bp.sy - h / 2, w, h, Math.max(4, 12 * bp.scale));
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = "#FFFFFF";
        ctx.font = "900 " + Math.max(9, Math.floor(30 * bp.scale)) + "px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(r.id === 0 ? "VIP PARTY ★" : "JACKPOT $$$", bp.sx, bp.sy, w * 0.92);
      }
      // Cheering neon crowd waving cash & party signs
      const cols = ["#FF4FA3", "#FFD24A", "#38E0FF", "#A78BFA", "#4ADE80", "#FB7185"];
      for (let i = 0; i < 8; i++) {
        const uu = 0.07 + (i % 4) * 0.06 + (i > 3 ? 0.03 : 0);
        const edgeX = i % 2 === 0 ? lerp(r.a0, r.a1, uu) - 16 : lerp(r.b0, r.b1, uu) + 16;
        const p = project3D(edgeX, r.rise * uu, zs + span * uu, camX, shakeX);
        if (p.scale < 0.12) continue;
        const sc = p.scale * 1.5;
        const wave = Math.sin(t * 10 + i * 1.7) * 9 * sc;
        ctx.fillStyle = "rgba(0,0,0,0.3)";
        ctx.beginPath();
        ctx.ellipse(p.sx, p.sy, 16 * sc, 5 * sc, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#23233A";
        ctx.fillRect(p.sx - 9 * sc, p.sy - 30 * sc, 7 * sc, 30 * sc);
        ctx.fillRect(p.sx + 2 * sc, p.sy - 30 * sc, 7 * sc, 30 * sc);
        ctx.fillStyle = cols[(i + r.id) % cols.length];
        drawRoundedRect(ctx, p.sx - 12 * sc, p.sy - 64 * sc, 24 * sc, 36 * sc, 7 * sc);
        ctx.fill();
        ctx.fillStyle = i % 3 === 0 ? "#8A5A3C" : i % 3 === 1 ? "#C99A74" : "#6B4630";
        ctx.beginPath();
        ctx.arc(p.sx, p.sy - 74 * sc, 10 * sc, 0, Math.PI * 2);
        ctx.fill();
        // raised waving arm
        ctx.strokeStyle = cols[(i + r.id) % cols.length];
        ctx.lineWidth = Math.max(2, 6 * sc);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(p.sx + 10 * sc, p.sy - 56 * sc);
        ctx.lineTo(p.sx + 20 * sc, p.sy - 90 * sc + wave);
        ctx.stroke();
        if (i % 2 === 0) {
          ctx.fillStyle = "#22C55E";
          ctx.strokeStyle = "#DCFCE7";
          ctx.lineWidth = Math.max(1, 1.5 * sc);
          drawRoundedRect(ctx, p.sx + 12 * sc, p.sy - 106 * sc + wave, 24 * sc, 14 * sc, 3 * sc);
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillStyle = neon;
          drawRoundedRect(ctx, p.sx + 8 * sc, p.sy - 112 * sc + wave, 28 * sc, 18 * sc, 4 * sc);
          ctx.fill();
        }
      }
    } else {
      // The quiet ramp: climbs toward a distant golden Young Adulthood Bridge (no crowd, no hype)
      const u = 0.92;
      const cx = (lerp(r.a0, r.a1, u) + lerp(r.b0, r.b1, u)) / 2;
      const half = (lerp(r.b0, r.b1, u) - lerp(r.a0, r.a1, u)) / 2;
      const base = project3D(cx, r.rise * u, zs + span * u, camX, shakeX);
      const glow = ctx.createRadialGradient(base.sx, base.sy - 20 * base.scale, 2, base.sx, base.sy - 20 * base.scale, 120 * base.scale + 20);
      glow.addColorStop(0, "rgba(255,214,120,0.55)");
      glow.addColorStop(1, "rgba(255,190,90,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(base.sx - 160, base.sy - 170, 320, 220);
      for (const sx2 of [-1, 1]) {
        const b = project3D(cx + sx2 * half, r.rise * u, zs + span * u, camX, shakeX);
        const top = project3D(cx + sx2 * half, r.rise * u + 170, zs + span * u, camX, shakeX);
        ctx.strokeStyle = "#E7A92B";
        ctx.lineWidth = Math.max(2, 12 * b.scale);
        ctx.beginPath();
        ctx.moveTo(b.sx, b.sy);
        ctx.lineTo(top.sx, top.sy);
        ctx.stroke();
      }
      const tl = project3D(cx - half, r.rise * u + 150, zs + span * u, camX, shakeX);
      const tr = project3D(cx + half, r.rise * u + 150, zs + span * u, camX, shakeX);
      ctx.strokeStyle = "#E7A92B";
      ctx.lineWidth = Math.max(2, 8 * tl.scale);
      ctx.beginPath();
      ctx.moveTo(tl.sx, tl.sy);
      ctx.lineTo(tr.sx, tr.sy);
      ctx.stroke();
    }
  }
}

export default function StayInYourLaneGame() {
  const theme = THEME;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine>(makeFreshEngine("kid"));

  const [riderId, setRiderId] = useState<RiderId>("male");
  const [phase, setPhase] = useState<GamePhase>("select");
  const [shopKind, setShopKind] = useState<"bike" | "car">("bike");
  const [gameOverReason, setGameOverReason] = useState<string>("OFF THE ROAD! GAME OVER");
  const [autoPlay, setAutoPlay] = useState<boolean>(false);
  const [hud, setHud] = useState<{
    stage: StageMode;
    carTier: CarTier;
    upgrades: Upgrades;
    lifePoints: number;
    hearts: number;
    loops: number;
    dodged: number;
    progress: number;
    losing: boolean;
    losingTitle: string;
    kids: number;
    familyDrain: boolean;
    familyHud: string;
    lifeTarget: number;
    lifeHud: string;
    lifeProgress: number;
    lowLife: boolean;
    lifeGateHold: boolean;
    debt: boolean;
    rank: string;
    health: number;
    intro: boolean;
    bossActive: boolean;
    orbs: number;
    trusts: number;
    peakStage: StageMode;
    canRescue: boolean;
    countdownActive: boolean;
    countdownLabel: string;
    countdownBanner: string;
    countdownSubtitle: string;
    bankruptHold: boolean;
    wrongRouteHold: boolean;
    wrongRouteTrapName: string;
    wrongRouteMessage: string;
    stageBannerText: string;
    stageBannerTimer: number;
    outcomeCard: OutcomeCard | null;
  }>({
    stage: "kid",
    carTier: "coupe",
    upgrades: { shockTires: false, turboSteer: false, bumperGuard: false },
    lifePoints: 100,
    hearts: 3,
    loops: 0,
    dodged: 0,
    progress: 0,
    losing: false,
    losingTitle: "ENDLESS LOSING PATH",
    kids: 0,
    familyDrain: false,
    familyHud: "",
    lifeTarget: 100,
    lifeHud: "LIFE POINTS: 100 / 100",
    lifeProgress: 1,
    lowLife: false,
    lifeGateHold: false,
    debt: false,
    rank: "Rising Adult",
    health: 100,
    intro: false,
    bossActive: false,
    orbs: 0,
    trusts: 0,
    peakStage: "kid",
    canRescue: true,
    countdownActive: false,
    countdownLabel: "3",
    countdownBanner: "",
    countdownSubtitle: "",
    bankruptHold: false,
    wrongRouteHold: false,
    wrongRouteTrapName: "",
    wrongRouteMessage: "",
    stageBannerText: "",
    stageBannerTimer: 0,
    outcomeCard: null,
  });

  const riderIdRef = useRef<RiderId>(riderId);
  riderIdRef.current = riderId;
  const phaseRef = useRef<GamePhase>(phase);
  phaseRef.current = phase;
  const autoPlayRef = useRef<boolean>(autoPlay);
  autoPlayRef.current = autoPlay;
  const [speedMode, setSpeedMode] = useState<"slow" | "normal" | "fast">("slow");
  const speedScaleRef = useRef<number>(1);
  speedScaleRef.current = speedMode === "slow" ? 0.55 : speedMode === "normal" ? 1.43 : 2.0;
  const [records, setRecords] = useState<RunRecords>(() => loadRecords());
  const [shareNote, setShareNote] = useState<string>("");
  const [adCountdown, setAdCountdown] = useState<number | null>(null);
  const [adBusy, setAdBusy] = useState(false);
  const adBusyRef = useRef(false);
  const [adPaused, setAdPaused] = useState(false);
  const adPauseRef = useRef(false);
  const interstitialRef = useRef<(kind: "start" | "next", name: string, after?: () => void) => void>(() => {});
  const rescuedStagesRef = useRef<Set<StageMode>>(new Set());
  const preLosingRef = useRef<RescueSnapshot | null>(null);
  const peakPointsRef = useRef(0);
  const peakStageRef = useRef<StageMode>("kid");
  const [soundOn, setSoundOn] = useState(true);
  const soundOnRef = useRef(true);
  soundOnRef.current = soundOn;
  const [musicOn, setMusicOn] = useState(true);
  const musicOnRef = useRef(true);
  musicOnRef.current = musicOn;
  const [controlMode, setControlMode] = useState<ControlMode>("buttons");
  const controlModeRef = useRef<ControlMode>("buttons");
  controlModeRef.current = controlMode;
  const [touchHintVisible, setTouchHintVisible] = useState(false);
  const touchGestureRef = useRef({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    anchorX: 0,
    anchorY: 0,
    steered: false,
  });


  const syncHudNow = useCallback(() => {
    const eng = engineRef.current;
    const totalDur = stageDuration(eng.stage);
    if (eng.lifePoints > peakPointsRef.current) peakPointsRef.current = eng.lifePoints;
    const reached = eng.losing && preLosingRef.current ? preLosingRef.current.stage : eng.stage;
    if (stageRank(reached) >= stageRank(peakStageRef.current)) peakStageRef.current = reached;
    setHud({
      stage: eng.stage,
      carTier: eng.carTier,
      upgrades: { ...eng.upgrades },
      lifePoints: eng.lifePoints,
      hearts: eng.hearts,
      loops: eng.loops,
      dodged: eng.dodged,
      progress: eng.losing ? 0 : Math.min(1, eng.stageTime / totalDur),
      losing: eng.losing,
      losingTitle: eng.losingTitle,
      kids: eng.kidsCount,
      familyDrain: eng.familyCaught,
      familyHud: familyHudLabel(eng.kidsCount, eng.familyGap, eng.familyCaught),
      lifeTarget: stageLifeTarget(eng.stage),
      lifeHud: lifeHudLabel(eng.lifePoints, eng.stage),
      lifeProgress: lifeProgress(eng.lifePoints, eng.stage),
      lowLife: isLowLifePoints(eng.stage, eng.lifePoints),
      lifeGateHold: eng.lifeGateHold,
      debt: eng.debtTimer > 0,
      rank: eng.rank,
      health: Math.round(eng.health),
      intro: eng.stage === "yacht" && eng.yachtT < 5.4,
      bossActive: eng.bossActive,
      orbs: eng.orbs,
      trusts: eng.trusts,
      peakStage: peakStageRef.current,
      canRescue: !autoPlayRef.current && !rescuedStagesRef.current.has(
        eng.losing && preLosingRef.current ? preLosingRef.current.stage : eng.stage
      ),
      countdownActive: eng.countdownActive,
      countdownLabel: countdownLabelAt(eng.countdownElapsed),
      countdownBanner: eng.countdownBanner,
      countdownSubtitle: eng.countdownSubtitle,
      bankruptHold: eng.bankruptHold,
      wrongRouteHold: eng.wrongRouteHold,
      wrongRouteTrapName: eng.wrongRouteTrapName,
      wrongRouteMessage: wrongRouteMessage(eng.wrongRouteOcean ? "yacht" : "kid"),
      stageBannerText: eng.stageBannerText,
      stageBannerTimer: eng.stageBannerTimer,
      outcomeCard: eng.outcomeCard,
    });
  }, []);

  const buyUpgrade = useCallback(
    (which: "shockTires" | "turboSteer" | "bumperGuard" | "carTier", cost: number) => {
      const eng = engineRef.current;
      if (eng.lifePoints < cost) return;
      if (which === "carTier") {
        if (eng.carTier === "supercar") return;
        eng.lifePoints -= cost;
        eng.carTier = eng.carTier === "beater" ? "coupe" : "supercar";
        eng.floats.push({
          text: "UPGRADED TO " + tierLabel("teen", eng.carTier).toUpperCase() + "!",
          x: CW / 2,
          y: 360,
          color: "#FDE047",
          life: 1.5,
          maxLife: 1.5,
        });
      } else {
        if (eng.upgrades[which]) return;
        eng.lifePoints -= cost;
        eng.upgrades[which] = true;
      }
      syncHudNow();
    },
    [syncHudNow]
  );

  const leaveShop = useCallback(() => {
    const eng = engineRef.current;
    eng.lane = eng.lane < 0 ? 1 : 2;
    eng.drivewayPhase = "none";
    eng.drivewayPause = 0;
    eng.invuln = 1.2;
    setPhase("playing");
    phaseRef.current = "playing";
    if (shouldDeclareBankruptcy(eng.lifePoints)) {
      triggerBankruptcyRef.current();
      return;
    }
    syncHudNow();
  }, [syncHudNow]);

  const moveLane = useCallback(
    (delta: -1 | 1) => {
      if (phaseRef.current !== "playing") return;
      const eng = engineRef.current;
      if (adPauseRef.current || eng.drivewayPhase !== "none" || eng.stageResetTimer > 0 || eng.countdownActive || eng.bankruptHold || eng.wrongRouteHold) return;

      if (eng.stage === "yacht") {
        // Steering the yacht on open water: never "off the road"; outer lanes can pull into docks
        if (eng.yachtT < 5.4) return;
        const dockSide = delta === -1 && eng.lane === 0 ? "left" : delta === 1 && eng.lane === 3 ? "right" : null;
        if (!(dockSide && findPullInStore(eng, dockSide))) {
          eng.lane = Math.max(0, Math.min(3, eng.lane + delta));
          return;
        }
      }

      if (delta === -1 && eng.lane === 0) {
        const store = findPullInStore(eng, "left");
        if (store) {
          eng.lane = -1;
          if (!store.visited) {
            store.visited = true;
            if (store.def.isShop) {
              setShopKind(store.def.isShop);
              setPhase("shop");
              phaseRef.current = "shop";
              syncHudNow();
              return;
            }
            eng.drivewayPhase = "entering";
            eng.drivewayPause = OUTCOME_PAUSE_SECONDS;
            eng.outcomeCard = null;
            eng.drivewayStoreName = store.def.name;
            eng.drivewayPoints = store.def.points;
            eng.drivewayMsg = store.def.visitMsg + (storefrontTagline(store.def.name) ? " • " + storefrontTagline(store.def.name) : "");
            eng.drivewayLoopBack = !!store.loopBack && !eng.losing && !autoPlayRef.current;
            eng.drivewayEscape = !!store.escapeExit && eng.losing;
            eng.drivewaySide = "left";
            eng.bannerText = eng.drivewayEscape
              ? "MERGING BACK TO YOUR LANE..."
              : eng.drivewayLoopBack && isEndlessHighwayEntrance(eng.stage, store.loopBack)
              ? eng.stage === "yacht"
                ? "STEERING INTO THE SIDE CHANNEL..."
                : "STEERING ONTO THE SIDE HIGHWAY..."
              : "PULLING INTO " + storefrontName(store.def.name) + "...";
            eng.bannerColor = "#38E0FF";
            eng.bannerTimer = 1.0;
          } else {
            eng.drivewayPhase = "reveal";
            eng.drivewayPause = 0.45;
            eng.drivewaySide = "left";
          }
        } else {
          // OFF THE ROAD = GAME OVER!
          eng.lane = -1;
          setGameOverReason("OFF THE ROAD! GAME OVER");
          setPhase("gameover");
          phaseRef.current = "gameover";
          syncHudNow();
        }
        return;
      }

      if (delta === 1 && eng.lane === 3) {
        const store = findPullInStore(eng, "right");
        if (store) {
          eng.lane = 4;
          if (!store.visited) {
            store.visited = true;
            if (store.def.isShop) {
              setShopKind(store.def.isShop);
              setPhase("shop");
              phaseRef.current = "shop";
              syncHudNow();
              return;
            }
            eng.drivewayPhase = "entering";
            eng.drivewayPause = OUTCOME_PAUSE_SECONDS;
            eng.outcomeCard = null;
            eng.drivewayStoreName = store.def.name;
            eng.drivewayPoints = store.def.points;
            eng.drivewayMsg = store.def.visitMsg + (storefrontTagline(store.def.name) ? " • " + storefrontTagline(store.def.name) : "");
            eng.drivewayLoopBack = !!store.loopBack && !eng.losing && !autoPlayRef.current;
            eng.drivewayEscape = !!store.escapeExit && eng.losing;
            eng.drivewaySide = "right";
            eng.bannerText = eng.drivewayEscape
              ? "MERGING BACK TO YOUR LANE..."
              : eng.drivewayLoopBack && isEndlessHighwayEntrance(eng.stage, store.loopBack)
              ? eng.stage === "yacht"
                ? "STEERING INTO THE SIDE CHANNEL..."
                : "STEERING ONTO THE SIDE HIGHWAY..."
              : "PULLING INTO " + storefrontName(store.def.name) + "...";
            eng.bannerColor = "#38E0FF";
            eng.bannerTimer = 1.0;
          } else {
            eng.drivewayPhase = "reveal";
            eng.drivewayPause = 0.45;
            eng.drivewaySide = "right";
          }
        } else {
          // OFF THE ROAD = GAME OVER!
          eng.lane = 4;
          setGameOverReason("OFF THE ROAD! GAME OVER");
          setPhase("gameover");
          phaseRef.current = "gameover";
          syncHudNow();
        }
        return;
      }

      eng.lane = Math.max(0, Math.min(3, eng.lane + delta));
    },
    [syncHudNow]
  );

  const doJump = useCallback(() => {
    if (phaseRef.current !== "playing") return;
    const eng = engineRef.current;
    if (adPauseRef.current || eng.drivewayPhase !== "none" || eng.stageResetTimer > 0 || eng.countdownActive || eng.bankruptHold || eng.wrongRouteHold) return;
    if (eng.stage === "yacht" && eng.yachtT < 5.4) return;
    if (eng.jumpTimer > 0 || eng.jumpCooldown > 0) return;
    // Hang time scales with speed so a hop always clears the whole hazard, even at Test Slow
    const spd = baseSpeedFor(eng) * speedScaleRef.current * Math.max(0.3, eng.speedMult);
    const dur = Math.max(JUMP_DURATION, Math.min(1.4, 120 / Math.max(50, spd)));
    eng.jumpDur = dur;
    eng.jumpTimer = dur;
  }, []);

  const startGameNow = useCallback(
    (chosen?: RiderId, startStage: StageMode = "kid", mistake = false) => {
      unlockCountdownAudio();
      if (chosen) {
        setRiderId(chosen);
        riderIdRef.current = chosen;
      }
      engineRef.current = makeFreshEngine(startStage);
      armCountdown(engineRef.current, mistake ? MISTAKE_BANNER : "");
      if (!mistake) armStageCrossing(engineRef.current, startStage, soundOnRef.current);
      rescuedStagesRef.current = new Set();
      preLosingRef.current = null;
      peakPointsRef.current = engineRef.current.lifePoints;
      peakStageRef.current = startStage;
      if (controlModeRef.current === "touch" && !touchHintSeen()) {
        setTouchHintVisible(true);
        markTouchHintSeen();
      }
      setShareNote("");
      setAdCountdown(null);
      adBusyRef.current = false;
      setAdBusy(false);
      syncHudNow();
      setPhase("playing");
      phaseRef.current = "playing";
    },
    [syncHudNow]
  );

  const startGame = useCallback(
    (chosen?: RiderId, startStage: StageMode = "kid", mistake = false) => {
      if (adPauseRef.current) return;
      if (mistake) {
        interstitialRef.current("start", "restart", () => startGameNow(chosen, startStage, true));
        return;
      }
      startGameNow(chosen, startStage, false);
    },
    [startGameNow]
  );

  const startEndless = useCallback(() => {
    unlockCountdownAudio();
    const e = makeFreshEngine("teen", 300);
    preLosingRef.current = {
      stage: "teen",
      stageTime: 0,
      carTier: e.carTier,
      health: e.health,
      kidsCount: e.kidsCount,
      rank: e.rank,
      trusts: e.trusts,
      orbs: e.orbs,
      upgrades: { ...e.upgrades },
      yachtT: e.yachtT,
      bossActive: e.bossActive,
      bossT: e.bossT,
    };
    rescuedStagesRef.current = new Set();
    peakPointsRef.current = e.lifePoints;
    peakStageRef.current = "teen";
    setShareNote("");
    e.losing = true;
    e.drainRate = 4;
    e.drainAcc = 0;
    e.invuln = 1.2;
    e.stageTime = 0;
    e.storeDistAcc = 175;
    e.bannerText = "TEST: ENDLESS LOSING PATH — NO FINISH LINE. CAN YOU REALIZE IT?";
    e.bannerColor = "#FB7185";
    e.bannerTimer = 3.6;
    engineRef.current = e;
    armCountdown(e, "");
    e.losingElapsed = 0;
    syncHudNow();
    setPhase("playing");
    phaseRef.current = "playing";
  }, [syncHudNow]);

  const backToSelect = useCallback(() => {
    engineRef.current = makeFreshEngine("kid");
    setPhase("select");
    phaseRef.current = "select";
    setShareNote("");
    setAdCountdown(null);
    adBusyRef.current = false;
    setAdBusy(false);
  }, []);

  const persistRecords = useCallback(() => {
    const next = recordRun(peakPointsRef.current, peakStageRef.current);
    setRecords(next);
  }, []);

  const currentRescueStage = useCallback((): StageMode => {
    const eng = engineRef.current;
    if (eng.losing && preLosingRef.current) return preLosingRef.current.stage;
    return eng.stage;
  }, []);

  const canOfferSecondChance = useCallback(() => {
    if (autoPlayRef.current) return false;
    return !rescuedStagesRef.current.has(currentRescueStage());
  }, [currentRescueStage]);

  const applySecondChance = useCallback(() => {
    const eng = engineRef.current;
    const snap = preLosingRef.current;
    const stageKey = currentRescueStage();
    rescuedStagesRef.current.add(stageKey);

    if (eng.losing && snap) {
      eng.losing = false;
      eng.stage = snap.stage;
      eng.stageTime = snap.stageTime;
      eng.carTier = snap.carTier;
      eng.health = Math.max(snap.health, 40);
      eng.kidsCount = snap.kidsCount;
      eng.rank = snap.rank;
      eng.trusts = snap.trusts;
      eng.orbs = snap.orbs;
      eng.upgrades = { ...snap.upgrades };
      eng.yachtT = snap.yachtT;
      eng.bossActive = snap.bossActive;
      eng.bossT = snap.bossT;
      eng.drainRate = 4;
      eng.drainAcc = 0;
    }

    eng.lifePoints = Math.max(eng.lifePoints, 0) + SECOND_CHANCE_BUFFER;
    if (eng.lifePoints < SECOND_CHANCE_BUFFER) eng.lifePoints = SECOND_CHANCE_BUFFER;
    eng.carTier = tierFromPoints(eng.lifePoints);
    eng.lane = 1;
    eng.playerX = laneCenter(1);
    eng.drivewayPhase = "none";
    eng.drivewayPause = 0;
    eng.drivewayLoopBack = false;
    eng.stores = [];
    eng.obstacles = [];
    eng.storeCursor = 0;
    eng.storeDistAcc = 175;
    eng.hazardDistAcc = 0;
    eng.jumpTimer = 0;
    eng.jumpCooldown = 0;
    eng.invuln = 1.8;
    eng.speedMult = 1;
    eng.stageResetTimer = 0;
    eng.losingElapsed = 0;
    eng.countdownActive = false;
    eng.countdownBanner = "";
    eng.countdownSubtitle = "";
    eng.bankruptHold = false;
    eng.wrongRouteHold = false;
    eng.wrongRouteTimer = 0;
    eng.bannerText = "SECOND CHANCE — BACK ON THE MAIN ROAD! +" + SECOND_CHANCE_BUFFER;
    eng.bannerColor = "#FACC15";
    eng.bannerTimer = 2.8;
    peakPointsRef.current = Math.max(peakPointsRef.current, eng.lifePoints);
    setPhase("playing");
    phaseRef.current = "playing";
    syncHudNow();
  }, [currentRescueStage, syncHudNow]);

  const applyBankruptcyResetNow = useCallback(() => {
    const eng = engineRef.current;
    const stage = eng.losing && preLosingRef.current ? preLosingRef.current.stage : eng.stage;
    const pts = stageStartingPoints(stage);
    const keepBest = peakPointsRef.current;
    Object.assign(eng, makeFreshEngine(stage, pts));
    peakPointsRef.current = Math.max(keepBest, pts);
    peakStageRef.current = stageRank(stage) >= stageRank(peakStageRef.current) ? stage : peakStageRef.current;
    preLosingRef.current = null;
    armCountdown(eng, BANKRUPT_BANNER, BANKRUPT_SUBTITLE);
    setPhase("playing");
    phaseRef.current = "playing";
    syncHudNow();
  }, [syncHudNow]);

  const applyBankruptcyReset = useCallback(() => {
    interstitialRef.current("start", "bankrupt-restart", () => applyBankruptcyResetNow());
  }, [applyBankruptcyResetNow]);

  const triggerBankruptcy = useCallback(() => {
    const eng = engineRef.current;
    if (eng.bankruptHold) return;
    if (eng.countdownActive && eng.countdownBanner === BANKRUPT_BANNER) return;
    eng.countdownActive = false;
    eng.countdownBanner = "";
    eng.countdownSubtitle = "";
    eng.lifePoints = 0;
    eng.stageResetTimer = 0;
    eng.drivewayPhase = "none";
    eng.drivewayPause = 0;
    eng.outcomeCard = null;
    if (canOfferSecondChance()) {
      eng.bankruptHold = true;
      syncHudNow();
      return;
    }
    applyBankruptcyReset();
  }, [applyBankruptcyReset, canOfferSecondChance, syncHudNow]);

  const triggerBankruptcyRef = useRef(triggerBankruptcy);
  triggerBankruptcyRef.current = triggerBankruptcy;

  const pauseForAd = useCallback(() => {
    adPauseRef.current = true;
    setAdPaused(true);
    pauseGameAudio();
    notifyGameplayStop();
  }, []);

  const resumeAfterAd = useCallback(() => {
    adPauseRef.current = false;
    setAdPaused(false);
    resumeGameAudio();
    if (phaseRef.current === "playing" && !engineRef.current.bankruptHold && !engineRef.current.wrongRouteHold) {
      notifyGameplayStart();
    }
  }, []);

  const runInterstitial = useCallback(
    (kind: "start" | "next", name: string, after?: () => void) => {
      if (adPauseRef.current || adBusyRef.current || !shouldOfferInterstitial()) {
        after?.();
        return;
      }
      pauseForAd();
      void showInterstitialBreak(kind, name, {
        onAdStart: pauseForAd,
        onAdEnd: resumeAfterAd,
      }).finally(() => {
        resumeAfterAd();
        after?.();
      });
    },
    [pauseForAd, resumeAfterAd],
  );
  interstitialRef.current = runInterstitial;

  const watchSecondChanceAd = useCallback(async () => {
    if (adBusyRef.current || !canOfferSecondChance()) return;
    adBusyRef.current = true;
    setAdBusy(true);
    setAdCountdown(adsAreLive() ? null : 5);
    pauseForAd();
    try {
      const result = await showRewardedAd({
        onDemoTick: (secondsLeft) => setAdCountdown(secondsLeft),
        onAdStart: pauseForAd,
        onAdEnd: resumeAfterAd,
      });
      if (result.rewarded) applySecondChance();
    } finally {
      adBusyRef.current = false;
      setAdBusy(false);
      setAdCountdown(null);
      resumeAfterAd();
    }
  }, [applySecondChance, canOfferSecondChance, pauseForAd, resumeAfterAd]);

  const shareCurrentRun = useCallback(async () => {
    const outcome = phaseRef.current === "victory" ? "victory" : "gameover";
    const result = await shareRun({
      stageReached: stageName(peakStageRef.current),
      lifePoints: engineRef.current.lifePoints,
      legacyRank: peakStageRef.current === "yacht" ? legacyRankFor(engineRef.current.lifePoints) : engineRef.current.rank,
      outcome,
    });
    if (result === "copied") setShareNote("Scorecard copied — paste it into TikTok, Reels, or SMS.");
    else if (result === "shared") setShareNote("Run shared.");
    else setShareNote("Could not share just now. Copy the scorecard from this screen.");
  }, []);

  useEffect(() => {
    void initAds();
  }, []);

  useEffect(() => {
    const eng = engineRef.current;
    const playing =
      phase === "playing" &&
      !adPaused &&
      !adBusy &&
      !eng.countdownActive &&
      !eng.bankruptHold &&
      !eng.wrongRouteHold;
    if (playing) notifyGameplayStart();
    else notifyGameplayStop();
  }, [phase, adPaused, adBusy, hud.countdownActive, hud.bankruptHold, hud.wrongRouteHold]);

  useEffect(() => {
    const unlock = () => unlockGameAudio();
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      stopSoundtrack();
    };
  }, []);

  useEffect(() => {
    setMusicEnabled(musicOn);
    if (phase === "playing" && musicOn && !adPaused && !adBusy) startSoundtrack(hud.stage, hud.losing);
    else stopSoundtrack();
  }, [phase, musicOn, adPaused, adBusy, hud.stage, hud.losing]);

  useEffect(() => {
    setSoundtrackScene(hud.stage, hud.losing);
  }, [hud.stage, hud.losing]);

  useEffect(() => {
    if (phase === "gameover" || phase === "victory") persistRecords();
  }, [phase, persistRecords]);

  useEffect(() => {
    if (!hud.bankruptHold || adBusy || adPaused) return;
    const id = window.setTimeout(() => applyBankruptcyReset(), BANKRUPT_CARD_SECONDS * 1000);
    return () => window.clearTimeout(id);
  }, [hud.bankruptHold, adBusy, adPaused, applyBankruptcyReset]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!new URLSearchParams(window.location.search).has("verify")) return;
    const api = {
      snapshot: () => {
        const eng = engineRef.current;
        return {
          losing: eng.losing,
          losingElapsed: eng.losingElapsed,
          countdownActive: eng.countdownActive,
          countdownLabel: countdownLabelAt(eng.countdownElapsed),
          countdownBanner: eng.countdownBanner,
          countdownSubtitle: eng.countdownSubtitle,
          bankruptHold: eng.bankruptHold,
          wrongRouteHold: eng.wrongRouteHold,
          wrongRouteHeadline: eng.wrongRouteHold ? WRONG_ROUTE_HEADLINE : "",
          wrongRouteMessage: eng.wrongRouteHold ? wrongRouteMessage(eng.wrongRouteOcean ? "yacht" : "kid") : "",
          wrongRouteTrapName: eng.wrongRouteTrapName,
          lifePoints: eng.lifePoints,
          stage: eng.stage,
          stageTime: eng.stageTime,
          yachtT: eng.yachtT,
          stageBannerText: eng.stageBannerText,
          stageBannerTimer: eng.stageBannerTimer,
          endlessEntrance: eng.stores.some((st) => isEndlessHighwayEntrance(eng.stage, st.loopBack) && !st.visited),
          endlessEntranceName: eng.stores.find((st) => isEndlessHighwayEntrance(eng.stage, st.loopBack) && !st.visited)?.def.name ?? "",
          controlMode: controlModeRef.current,
          lane: eng.lane,
          jumpTimer: eng.jumpTimer,
          drivewayPhase: eng.drivewayPhase,
          stageResetTimer: eng.stageResetTimer,
          bannerText: eng.bannerText,
          outcomeCard: eng.outcomeCard,
          outcomeHeader: eng.outcomeCard?.header ?? "",
          outcomePoints: eng.outcomeCard?.pointsLabel ?? "",
          outcomeStore: eng.outcomeCard?.storeName ?? "",
          outcomeExplanation: eng.outcomeCard?.explanation ?? "",
          trapLureCount: eng.obstacles.filter((o) => o.lureEntrance || o.kind === "frozen").length,
          trapLureOnRoad: eng.obstacles.some(
            (o) => (o.lureEntrance || o.kind === "frozen") && o.x > ROAD_X0 && o.x < ROAD_X0 + ROAD_W,
          ),
          lifeTarget: stageLifeTarget(eng.stage),
          lifeHud: lifeHudLabel(eng.lifePoints, eng.stage),
          lifeGateHold: eng.lifeGateHold,
          forkActive: eng.forkActive,
          teenForkActive: eng.teenForkActive,
          youngForkActive: eng.youngForkActive,
          bossActive: eng.bossActive,
          vehicleLabel: vehicleLabelForStage(eng.stage),
          vehicleKind: vehicleKindForStage(eng.stage),
          kidsCount: eng.kidsCount,
          familyGap: eng.familyGap,
          familyCaught: eng.familyCaught,
          familyHud: familyHudLabel(eng.kidsCount, eng.familyGap, eng.familyCaught),
          escapeRamp: eng.stores.some((st) => st.escapeExit && !st.visited),
          escapeRampName: eng.stores.find((st) => st.escapeExit && !st.visited)?.def.name ?? "",
          escapeRampY: eng.stores.find((st) => st.escapeExit && !st.visited)?.y ?? 0,
        };
      },
      forceDistantSigns: (stage: StageMode = "kid") => {
        const eng = engineRef.current;
        eng.countdownActive = false;
        eng.countdownBanner = "";
        eng.stage = stage;
        eng.stageTime = 8;
        eng.lifePoints = stageStartingPoints(stage);
        eng.losing = false;
        eng.yachtT = stage === "yacht" ? 8 : eng.yachtT;
        eng.carTier = stage === "kid" ? "beater" : "coupe";
        eng.lane = 1;
        eng.playerX = laneCenter(1);
        eng.stores = [
          {
            id: eng.nextStoreId++,
            side: "left",
            y: STORE_SPAWN_LEFT_Y,
            def:
              stage === "yacht"
                ? ST_VAULT
                : stage === "adult"
                  ? ST_BUSINESS
                  : stage === "young"
                    ? LEFT_YOUNG.find((d) => d.name === "LIBRARY") ?? LEFT_YOUNG[0]
                    : stage === "teen"
                      ? LEFT_TEEN_STORES.find((d) => d.name === "BANK") ?? LEFT_TEEN_STORES[0]
                      : LEFT_KID_STORES[1],
            visited: false,
            spawnedFrozen: false,
            spawnedMover: true,
          },
          {
            id: eng.nextStoreId++,
            side: "right",
            y: STORE_SPAWN_RIGHT_Y,
            def:
              stage === "yacht"
                ? ST_SANCTUARY
                : stage === "adult"
                  ? ST_FORECLOSE
                  : stage === "young"
                    ? ST_CLOUT
                    : stage === "teen"
                      ? RIGHT_TEEN_STORES.find((d) => d.name === "CANDY STORE") ?? RIGHT_TEEN_STORES[0]
                      : RIGHT_KID_STORES[0],
            visited: false,
            spawnedFrozen: false,
            spawnedMover: true,
          },
        ];
        eng.obstacles = [];
        syncHudNow();
      },
      forceBankrupt: () => {
        const eng = engineRef.current;
        eng.countdownActive = false;
        eng.countdownBanner = "";
        eng.countdownSubtitle = "";
        eng.lifePoints = 0;
        triggerBankruptcyRef.current();
      },
      advanceLosing: (seconds: number) => {
        const eng = engineRef.current;
        if (eng.losing && !eng.countdownActive && !eng.wrongRouteHold) eng.losingElapsed += seconds;
      },
      skipCountdown: () => {
        const eng = engineRef.current;
        eng.countdownElapsed = 99;
        eng.countdownActive = false;
        eng.countdownBanner = "";
        eng.countdownSubtitle = "";
        syncHudNow();
      },
      forceEndlessEntrance: (stage: StageMode = "teen") => {
        const eng = engineRef.current;
        eng.countdownActive = false;
        eng.countdownBanner = "";
        eng.countdownSubtitle = "";
        eng.wrongRouteHold = false;
        eng.wrongRouteTimer = 0;
        eng.stage = stage;
        eng.stageTime = 8;
        eng.lifePoints = stageStartingPoints(stage);
        eng.losing = false;
        eng.losingElapsed = 0;
        eng.yachtT = stage === "yacht" ? 8 : eng.yachtT;
        eng.carTier = stage === "kid" ? "beater" : "coupe";
        eng.lane = 1;
        eng.playerX = laneCenter(1);
        eng.drivewayPhase = "none";
        eng.drivewayLoopBack = false;
        eng.outcomeCard = null;
        eng.storeDistAcc = 0;
        eng.bannerTimer = 0;
        eng.stageBannerTimer = 0;
        const def =
          stage === "kid"
            ? RIGHT_KID_STORES.find((d) => d.name === "NEVER-GROW-UP PLAYLAND") ?? RIGHT_KID_STORES[0]
            : stage === "yacht"
            ? ST_SCAMMER
            : stage === "young"
            ? RIGHT_YOUNG.find((d) => d.name === "CLUB & LIQUOR") ?? RIGHT_YOUNG[0]
            : stage === "adult"
            ? ST_AFFAIR
            : RIGHT_TEEN_STORES[0];
        eng.stores = [
          {
            id: eng.nextStoreId++,
            side: "right",
            y: PLAYER_Y - 168,
            def,
            visited: false,
            spawnedFrozen: false,
            spawnedMover: true,
            loopBack: true,
          },
        ];
        eng.obstacles = [];
        syncHudNow();
      },
      forceTrapStore: (stage: StageMode = "kid") => {
        const eng = engineRef.current;
        phaseRef.current = "playing";
        setPhase("playing");
        eng.countdownActive = false;
        eng.bankruptHold = false;
        eng.wrongRouteHold = false;
        eng.wrongRouteTimer = 0;
        eng.stageResetTimer = 0;
        eng.stage = stage;
        eng.stageTime = 8;
        eng.lifePoints = stageStartingPoints(stage);
        eng.losing = false;
        eng.losingElapsed = 0;
        eng.yachtT = stage === "yacht" ? 8 : eng.yachtT;
        eng.carTier = stage === "kid" ? "beater" : "coupe";
        eng.lane = stage === "yacht" ? 3 : 0;
        eng.playerX = laneCenter(eng.lane);
        eng.drivewayPhase = "none";
        eng.drivewayLoopBack = false;
        eng.outcomeCard = null;
        eng.storeDistAcc = 0;
        eng.bannerTimer = 0;
        eng.stageBannerTimer = 0;
        const def =
          stage === "kid"
            ? RIGHT_KID_STORES.find((d) => d.name === "CANDY STORE") ?? RIGHT_KID_STORES[0]
            : stage === "yacht"
              ? ST_SCAMMER
              : stage === "young"
                ? ST_CLOUT
                : stage === "adult"
                  ? ST_FORECLOSE
                  : RIGHT_TEEN_STORES.find((d) => d.name === "CANDY STORE") ?? RIGHT_TEEN_STORES[0];
        const side = "right" as const;
        eng.lane = 3;
        eng.playerX = laneCenter(eng.lane);
        const storeY = PLAYER_Y - 36;
        const storeId = eng.nextStoreId++;
        eng.stores = [
          {
            id: storeId,
            side,
            y: storeY,
            def,
            visited: false,
            spawnedFrozen: true,
            spawnedMover: true,
            loopBack: false,
          },
        ];
        const lureX = entranceLureX(side);
        eng.obstacles = [
          {
            id: eng.nextObsId++,
            kind: "frozen",
            lane: 4,
            x: lureX,
            targetX: lureX,
            y: entranceLureY(storeY),
            triggered: false,
            pushDir: -1,
            pointSide: side,
            frozenProp: def.frozenProp ?? "cash",
            frozenTag: def.frozenTag ?? def.name,
            lureEntrance: true,
            guideStoreSide: side,
            storeId,
          },
        ];
        syncHudNow();
      },
      brushTrapLure: () => {
        const eng = engineRef.current;
        const lure = eng.obstacles.find((o) => o.lureEntrance || o.kind === "frozen");
        if (!lure) return false;
        eng.playerX = lure.x;
        lure.y = PLAYER_Y;
        return true;
      },
      forceOutcomeStop: (stage: StageMode = "kid", positive = true) => {
        const eng = engineRef.current;
        phaseRef.current = "playing";
        setPhase("playing");
        eng.countdownActive = false;
        eng.bankruptHold = false;
        eng.wrongRouteHold = false;
        eng.stageResetTimer = 0;
        eng.stage = stage;
        eng.stageTime = 8;
        eng.lifePoints = stageStartingPoints(stage);
        eng.losing = false;
        eng.yachtT = stage === "yacht" ? 8 : eng.yachtT;
        eng.carTier = stage === "kid" ? "beater" : "coupe";
        eng.lane = 3;
        eng.playerX = laneCenter(3);
        eng.drivewayPhase = "none";
        eng.drivewayLoopBack = false;
        eng.outcomeCard = null;
        eng.bannerTimer = 0;
        eng.stageBannerTimer = 0;
        const def =
          stage === "yacht"
            ? positive
              ? ST_VAULT
              : ST_SCAMMER
            : stage === "adult"
              ? positive
                ? ST_BUSINESS
                : ST_FORECLOSE
              : stage === "young"
                ? positive
                  ? LEFT_YOUNG.find((d) => d.name === "LIBRARY") ?? LEFT_YOUNG[0]
                  : ST_CLOUT
                : stage === "teen"
                  ? positive
                    ? LEFT_TEEN_STORES.find((d) => d.name === "BANK") ?? LEFT_TEEN_STORES[0]
                    : RIGHT_TEEN_STORES.find((d) => d.name === "CANDY STORE") ?? RIGHT_TEEN_STORES[0]
                  : positive
                    ? LEFT_KID_STORES.find((d) => d.name === "LIBRARY") ?? LEFT_KID_STORES[0]
                    : RIGHT_KID_STORES.find((d) => d.name === "CANDY STORE") ?? RIGHT_KID_STORES[0];
        eng.stores = [
          {
            id: eng.nextStoreId++,
            side: "right",
            y: PLAYER_Y - 28,
            def,
            visited: false,
            spawnedFrozen: false,
            spawnedMover: true,
            loopBack: false,
          },
        ];
        eng.obstacles = [];
        syncHudNow();
      },
      forceStage: (stage: StageMode = "kid") => {
        const eng = engineRef.current;
        phaseRef.current = "playing";
        setPhase("playing");
        eng.countdownActive = false;
        eng.bankruptHold = false;
        eng.wrongRouteHold = false;
        eng.stageResetTimer = 0;
        eng.stage = stage;
        eng.stageTime = 4;
        eng.lifePoints = Math.max(stageStartingPoints(stage), stageLifeTarget(stage));
        eng.losing = false;
        eng.losingElapsed = 0;
        eng.lifeGateHold = false;
        eng.yachtT = stage === "yacht" ? 8 : eng.yachtT;
        eng.kidsCount = stage === "young" || stage === "adult" || stage === "yacht" ? Math.max(1, eng.kidsCount) : eng.kidsCount;
        eng.familyGap = FAMILY_START_GAP;
        eng.familyCaught = false;
        eng.lane = 1;
        eng.playerX = laneCenter(1);
        eng.drivewayPhase = "none";
        eng.stores = [];
        eng.obstacles = [];
        eng.forkActive = false;
        eng.teenForkActive = false;
        eng.youngForkActive = false;
        eng.bossActive = false;
        eng.bannerTimer = 0;
        eng.stageBannerTimer = 0;
        syncHudNow();
      },
      forceLifeGate: (stage: StageMode = "kid") => {
        const eng = engineRef.current;
        phaseRef.current = "playing";
        setPhase("playing");
        eng.countdownActive = false;
        eng.stage = stage;
        eng.stageTime = stageDuration(stage);
        eng.lifePoints = Math.max(1, stageLifeTarget(stage) - 25);
        eng.losing = false;
        eng.lifeGateHold = false;
        eng.forkActive = false;
        eng.teenForkActive = false;
        eng.youngForkActive = false;
        eng.bossActive = false;
        eng.yachtT = stage === "yacht" ? 8 : eng.yachtT;
        eng.drivewayPhase = "none";
        eng.lane = 1;
        eng.playerX = laneCenter(1);
        syncHudNow();
      },
      forceRechargeStop: () => {
        const eng = engineRef.current;
        phaseRef.current = "playing";
        setPhase("playing");
        eng.countdownActive = false;
        eng.stage = "kid";
        eng.lifePoints = 40;
        eng.losing = false;
        eng.lane = 3;
        eng.playerX = laneCenter(3);
        eng.drivewayPhase = "none";
        eng.outcomeCard = null;
        eng.stores = [
          {
            id: eng.nextStoreId++,
            side: "right",
            y: PLAYER_Y - 28,
            def: RIGHT_KID_STORES.find((d) => d.name === "FAST FOOD") ?? RIGHT_KID_STORES[2],
            visited: false,
            spawnedFrozen: false,
            spawnedMover: true,
            loopBack: false,
          },
        ];
        eng.obstacles = [];
        syncHudNow();
      },
      forceFamilyChase: (kids = 1, caught = false) => {
        const eng = engineRef.current;
        phaseRef.current = "playing";
        setPhase("playing");
        eng.countdownActive = false;
        eng.stage = "young";
        eng.stageTime = 6;
        eng.lifePoints = 320;
        eng.losing = false;
        eng.kidsCount = Math.max(1, Math.min(6, kids));
        eng.familyGap = caught ? 48 : 160;
        eng.familyCaught = caught;
        eng.familyDrainAcc = 0;
        eng.lane = 1;
        eng.playerX = laneCenter(1);
        eng.drivewayPhase = "none";
        eng.stores = [];
        eng.obstacles = [];
        eng.bannerTimer = 0;
        syncHudNow();
      },
      forceEscapeRamp: (stage: StageMode = "kid") => {
        const eng = engineRef.current;
        phaseRef.current = "playing";
        setPhase("playing");
        eng.countdownActive = false;
        eng.wrongRouteHold = false;
        eng.stage = stage === "yacht" ? "yacht" : "teen";
        eng.yachtT = stage === "yacht" ? 8 : eng.yachtT;
        eng.lifePoints = Math.max(eng.lifePoints, stageStartingPoints(stage));
        eng.losing = true;
        eng.losingTitle = stage === "yacht" ? "ENDLESS OCEAN: BAD INVESTMENTS" : "ENDLESS LOSING PATH";
        eng.losingElapsed = 8;
        eng.kidsCount = stage === "young" || stage === "adult" || stage === "yacht" ? 1 : 0;
        eng.familyCaught = false;
        eng.familyGap = FAMILY_START_GAP;
        eng.familyDrainAcc = 0;
        eng.bannerText = "";
        eng.bannerTimer = 0;
        eng.lane = 3;
        eng.playerX = laneCenter(3);
        eng.speedMult = 1;
        eng.storeDistAcc = 0;
        eng.drivewayPhase = "none";
        eng.drivewayEscape = false;
        eng.outcomeCard = null;
        preLosingRef.current = {
          stage,
          stageTime: 8,
          carTier: eng.carTier,
          health: eng.health,
          kidsCount: eng.kidsCount,
          rank: eng.rank,
          trusts: eng.trusts,
          orbs: eng.orbs,
          upgrades: { ...eng.upgrades },
          yachtT: stage === "yacht" ? 8 : eng.yachtT,
          bossActive: false,
          bossT: 0,
        };
        eng.stores = [
          {
            id: eng.nextStoreId++,
            side: "right",
            y: STORE_SPAWN_RIGHT_Y,
            def: escapeStoreDef(0, stage),
            visited: false,
            spawnedFrozen: true,
            spawnedMover: true,
            loopBack: false,
            escapeExit: true,
          },
        ];
        eng.obstacles = [];
        syncHudNow();
      },
    };
    (window as Window & { __siyl?: typeof api }).__siyl = api;
    return () => {
      delete (window as Window & { __siyl?: typeof api }).__siyl;
    };
  }, [syncHudNow]);

  useEffect(() => {
    const phone = isTouchPhone();
    const mode = loadControlMode(phone);
    setControlMode(mode);
    controlModeRef.current = mode;
  }, []);

  useEffect(() => {
    if (!touchHintVisible) return;
    const id = window.setTimeout(() => setTouchHintVisible(false), 3800);
    return () => window.clearTimeout(id);
  }, [touchHintVisible]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const localPoint = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top, mid: rect.width / 2 };
    };

    const onPointerDown = (e: PointerEvent) => {
      if (controlModeRef.current !== "touch") return;
      if (phaseRef.current !== "playing") return;
      if (adPauseRef.current || engineRef.current.countdownActive || engineRef.current.bankruptHold || engineRef.current.wrongRouteHold) return;
      const p = localPoint(e);
      touchGestureRef.current = {
        active: true,
        pointerId: e.pointerId,
        startX: p.x,
        startY: p.y,
        anchorX: p.x,
        anchorY: p.y,
        steered: false,
      };
      canvas.setPointerCapture(e.pointerId);
      e.preventDefault();
    };

    const onPointerMove = (e: PointerEvent) => {
      const g = touchGestureRef.current;
      if (!g.active || e.pointerId !== g.pointerId) return;
      const p = localPoint(e);
      const delta = dragLaneDelta(p.x - g.anchorX, p.y - g.anchorY);
      if (delta !== 0) {
        moveLane(delta);
        g.anchorX = p.x;
        g.anchorY = p.y;
        g.steered = true;
      }
      e.preventDefault();
    };

    const onPointerUp = (e: PointerEvent) => {
      const g = touchGestureRef.current;
      if (!g.active || e.pointerId !== g.pointerId) return;
      const p = localPoint(e);
      const gesture = classifyTouchEnd({
        startX: g.startX,
        startY: g.startY,
        endX: p.x,
        endY: p.y,
        canvasMidX: p.mid,
        steered: g.steered,
      });
      g.active = false;
      if (gesture.kind === "jump") doJump();
      else if (gesture.kind === "steer" || gesture.kind === "tap") moveLane(gesture.delta);
      e.preventDefault();
    };

    const blockScroll = (e: TouchEvent) => {
      if (controlModeRef.current !== "touch") return;
      if (phaseRef.current !== "playing") return;
      e.preventDefault();
    };

    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerUp);
    canvas.addEventListener("touchmove", blockScroll, { passive: false });
    return () => {
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      canvas.removeEventListener("touchmove", blockScroll);
    };
  }, [moveLane, doJump, phase]);

  useEffect(() => {
    const onKeyDown = (e: { key: string; preventDefault: () => void }) => {
      if (phaseRef.current !== "playing") return;
      if (adPauseRef.current || engineRef.current.countdownActive || engineRef.current.bankruptHold || engineRef.current.wrongRouteHold) return;
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
        e.preventDefault();
        moveLane(-1);
      } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        e.preventDefault();
        moveLane(1);
      } else if (e.key === "ArrowUp" || e.key === "w" || e.key === "W" || e.key === " " || e.key === "Spacebar") {
        e.preventDefault();
        doJump();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [moveLane, doJump]);

  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let hudTick = 0;

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      const eng = engineRef.current;
      const rider = RIDERS.find((r) => r.id === riderIdRef.current) ?? RIDERS[0];

      if (phaseRef.current === "playing" && !adBusyRef.current && !adPauseRef.current) {
        if (eng.stageBannerTimer > 0) eng.stageBannerTimer = Math.max(0, eng.stageBannerTimer - dt);
        if (eng.countdownActive) {
          const prevBeat = eng.countdownAnnouncedBeat;
          const beat = countdownBeatIndex(eng.countdownElapsed);
          if (beat !== prevBeat) {
            eng.countdownAnnouncedBeat = beat;
            playCountdownBeep(countdownLabelAt(eng.countdownElapsed), soundOnRef.current);
            syncHudNow();
          }
          eng.countdownElapsed += dt;
          if (countdownFinished(eng.countdownElapsed)) {
            eng.countdownActive = false;
            eng.countdownBanner = "";
            eng.countdownSubtitle = "";
            eng.invuln = Math.max(eng.invuln, 0.8);
            syncHudNow();
          }
        } else if (eng.bankruptHold) {
          // Frozen on the Bankruptcy card until Second Chance or Back to Start.
        } else if (eng.wrongRouteHold) {
          eng.wrongRouteTimer -= dt;
          if (eng.wrongRouteTimer <= 0) {
            eng.wrongRouteHold = false;
            interstitialRef.current("start", "endless-restart", () => {
              const keepBest = peakPointsRef.current;
              Object.assign(eng, makeFreshEngine("kid"));
              peakPointsRef.current = Math.max(keepBest, eng.lifePoints);
              preLosingRef.current = null;
              armCountdown(eng, ENDLESS_RESET_BANNER);
              syncHudNow();
            });
          }
        } else {
        eng.time += dt;

        // Stage restart pause (after hitting a pothole or person)
        if (eng.stageResetTimer > 0) {
          eng.stageResetTimer -= dt;
          if (eng.shake > 0) eng.shake = Math.max(0, eng.shake - dt);
          for (const fl of eng.floats) {
            fl.y -= 36 * dt;
            fl.life -= dt;
          }
          eng.floats = eng.floats.filter((f) => f.life > 0);
          if (eng.stageResetTimer <= 0) {
            interstitialRef.current("start", "mistake-restart", () => {
              sendToStageStartingLine(eng);
              armCountdown(eng, MISTAKE_BANNER);
              syncHudNow();
            });
          }
        } else if (eng.drivewayPhase !== "none") {
          // Slight pause in store driveway + clear point reveal!
          const targetX = laneCenter(eng.lane);
          eng.playerX += (targetX - eng.playerX) * Math.min(1, dt * 12);
          eng.drivewayPause -= dt;
          for (const fl of eng.floats) {
            fl.y -= 38 * dt;
            fl.life -= dt;
          }
          eng.floats = eng.floats.filter((f) => f.life > 0);
          updateFamilyChase(eng, dt, true);

          if (eng.drivewayPause <= 0) {
            if (eng.drivewayPhase === "entering" && eng.drivewayLoopBack) {
              // COVERT LOOP-BACK: show the point hit first, then the trap animation.
              eng.drivewayLoopKind =
                eng.stage === "kid" && !isEndlessHighwayEntrance(eng.stage, true) ? "restart" : "endless";
              const pen =
                eng.drivewayLoopKind === "endless"
                  ? Math.min(eng.drivewayPoints, -20)
                  : Math.min(eng.drivewayPoints, -30);
              eng.drivewayPoints = pen;
              eng.lifePoints = Math.max(0, eng.lifePoints + pen);
              eng.drivewayPhase = "reveal";
              eng.drivewayPause = OUTCOME_CARD_SECONDS;
              eng.outcomeCard = buildOutcomeCard(storefrontName(eng.drivewayStoreName), pen, eng.drivewayMsg);
              eng.bannerTimer = 0;
              eng.shake = 0.3;
              syncHudNow();
            } else if (eng.drivewayPhase === "reveal" && eng.drivewayLoopBack) {
              eng.outcomeCard = null;
              eng.drivewayPhase = "loopback";
              eng.drivewayPause = LOOPBACK_DURATION;
              eng.bannerTimer = 0;
              syncHudNow();
            } else if (eng.drivewayPhase === "loopback" && eng.drivewayLoopKind === "endless") {
              // ENDLESS LOSING PATH: no bridge, no finish line, points keep draining
              preLosingRef.current = {
                stage: eng.stage,
                stageTime: eng.stageTime,
                carTier: eng.carTier,
                health: eng.health,
                kidsCount: eng.kidsCount,
                rank: eng.rank,
                trusts: eng.trusts,
                orbs: eng.orbs,
                upgrades: { ...eng.upgrades },
                yachtT: eng.yachtT,
                bossActive: eng.bossActive,
                bossT: eng.bossT,
              };
              eng.losing = true;
              eng.losingTitle = ENDLESS_TITLES[eng.drivewayStoreName] ?? "ENDLESS LOSING PATH";
              eng.youngForkActive = false;
              eng.youngPreSpawned = false;
              eng.debtTimer = 0;
              eng.drainRate = 4;
              eng.drainAcc = 0;
              eng.drivewayPhase = "none";
              eng.drivewayLoopBack = false;
              eng.lane = Math.max(0, Math.min(3, eng.lane));
              if (eng.stage === "yacht") {
                eng.yachtT = Math.max(eng.yachtT, 8);
                eng.bossActive = false;
                eng.orbs = 0;
              } else {
                eng.stage = "teen";
              }
              eng.stageTime = 0;
              eng.speedMult = 1.0;
              eng.stores = [];
              eng.obstacles = [];
              eng.storeCursor = 0;
              eng.storeDistAcc = 175;
              eng.hazardDistAcc = 0;
              eng.forkActive = false;
              eng.goalActive = false;
              eng.teenForkActive = false;
              eng.teenPreSpawned = false;
              eng.invuln = 1.4;
              eng.carTier = tierFromPoints(eng.lifePoints);
              eng.bannerText = eng.losingTitle + " — NO FINISH LINE. CAN YOU REALIZE IT?";
              eng.bannerColor = "#FB7185";
              eng.bannerTimer = 3.6;
              eng.losingElapsed = 0;
              syncHudNow();
            } else if (eng.drivewayPhase === "loopback") {
              // Back to the very beginning: Kid Highway start, on the bicycle
              const keepPts = eng.lifePoints;
              const loopCount = eng.loops + 1;
              Object.assign(eng, makeFreshEngine("kid", keepPts));
              eng.loops = loopCount;
              eng.invuln = 1.4;
              armCountdown(eng, MISTAKE_BANNER);
              syncHudNow();
            } else if (eng.drivewayPhase === "entering" && eng.drivewayEscape) {
              restoreFromEndless(eng, preLosingRef.current);
              preLosingRef.current = null;
              syncHudNow();
            } else if (eng.drivewayPhase === "entering") {
              eng.drivewayPhase = "reveal";
              eng.drivewayPause = OUTCOME_CARD_SECONDS;
              eng.lifePoints = Math.max(0, eng.lifePoints + eng.drivewayPoints);
              if (isFamilyFeedStop(eng.drivewayStoreName)) feedFamilyChase(eng);
              if (eng.stage !== "kid") eng.carTier = tierFromPoints(eng.lifePoints);
              if (eng.losing && eng.drivewayPoints < 0) eng.drainRate = Math.min(16, eng.drainRate + 1.5);
              if (eng.stage === "yacht" && eng.drivewayPoints > 0) eng.trusts += 1;
              if (eng.stage === "adult" || eng.stage === "yacht") {
                const hc = HEALTH_CHANGE[eng.drivewayStoreName] ?? 0;
                if (hc !== 0) {
                  eng.health = Math.max(0, Math.min(100, eng.health + hc));
                  if (hc > 0) eng.healthWarned = false;
                  eng.floats.push({
                    text: (hc > 0 ? "❤️ HEALTH +" : "❤️ HEALTH ") + hc,
                    x: CW / 2,
                    y: 398,
                    color: hc > 0 ? "#86EFAC" : "#FB7185",
                    life: 1.6,
                    maxLife: 1.6,
                  });
                }
              }
              eng.outcomeCard = buildOutcomeCard(storefrontName(eng.drivewayStoreName), eng.drivewayPoints, eng.drivewayMsg);
              eng.bannerTimer = 0;
              if (eng.stage === "adult") {
                const nr = rankFor(eng.lifePoints);
                if (nr !== eng.rank) eng.rank = nr;
              }
              syncHudNow();
            } else {
              eng.outcomeCard = null;
              eng.drivewayPhase = "none";
              eng.lane = eng.drivewaySide === "left" ? 1 : 2; // merge back toward the middle of the road
              eng.invuln = 1.0;
              syncHudNow();
            }
          }
        } else if (eng.stage === "yacht" && eng.yachtT < 5.4) {
          // CAR -> LUXURY YACHT: pier drive-in (0-2.6s), park (-3.6s), elevation (-5.4s), then Stage 5 begins
          const y0 = eng.yachtT;
          eng.yachtT += dt;
          const yt = eng.yachtT;
          const spdY = yt < 2.6 ? 120 : yt < 3.6 ? 120 * (1 - (yt - 2.6)) : 0;
          eng.scrollY += spdY * dt;
          eng.stageTime = 0;
          if (eng.shake > 0) eng.shake = Math.max(0, eng.shake - dt);
          if (eng.bannerTimer > 0) eng.bannerTimer = Math.max(0, eng.bannerTimer - dt);
          eng.lane = 1;
          eng.playerX = ROAD_X0 + ROAD_W / 2;
          if (y0 < 3.4 && yt >= 3.4) {
            eng.bannerText = "CAR → LUXURY YACHT! ELEVATING ONTO THE WATER…";
            eng.bannerColor = "#FDE047";
            eng.bannerTimer = 2.6;
            eng.shake = 0.25;
            eng.floats.push({ text: "ELEVATION!", x: CW / 2, y: 340, color: "#FDE047", life: 1.6, maxLife: 1.6 });
          }
          if (yt >= 5.4) {
            eng.speedMult = 0.35;
            eng.stageTime = 0;
            eng.invuln = 1.5;
            eng.bannerText = "STAGE 5 • OCEAN RETIREMENT & LEGACY — PULL INTO DOCKS FOR LEGACY REWARDS!";
            eng.bannerColor = "#38E0FF";
            eng.bannerTimer = 4;
            eng.floats.push({ text: "STAGE 5!", x: CW / 2, y: 345, color: "#FDE047", life: 1.6, maxLife: 1.6 });
            armStageCrossing(eng, "yacht", soundOnRef.current);
            syncHudNow();
          }
          for (const fl of eng.floats) {
            fl.y -= 44 * dt;
            fl.life -= dt;
          }
          eng.floats = eng.floats.filter((f) => f.life > 0);
          hudTick += dt;
          if (hudTick > 0.1) {
            hudTick = 0;
            syncHudNow();
          }
        } else {
        if (eng.stage === "yacht") eng.yachtT += dt;
        const accelRate =
          eng.stage === "kid"
            ? 0.95
            : eng.carTier === "supercar"
            ? 1.45
            : eng.carTier === "coupe"
            ? 1.05
            : 0.65;
        if (eng.speedMult < 1.0) {
          eng.speedMult = Math.min(1.0, eng.speedMult + accelRate * dt);
        }

        const baseSpeed = baseSpeedFor(eng) * speedScaleRef.current;
        const speed = baseSpeed * eng.speedMult;
        const roadStep = speed * dt;
        eng.scrollY += roadStep;
        const ptsStart = eng.lifePoints;

        if (eng.invuln > 0) eng.invuln = Math.max(0, eng.invuln - dt);
        if (eng.jumpTimer > 0) {
          eng.jumpTimer -= dt;
          if (eng.jumpTimer <= 0) {
            eng.jumpTimer = 0;
            eng.jumpCooldown = JUMP_COOLDOWN;
          }
        } else if (eng.jumpCooldown > 0) {
          eng.jumpCooldown = Math.max(0, eng.jumpCooldown - dt);
        }
        if (eng.shake > 0) eng.shake = Math.max(0, eng.shake - dt);
        if (eng.transformTimer > 0) eng.transformTimer = Math.max(0, eng.transformTimer - dt);
        if (eng.bannerTimer > 0) eng.bannerTimer = Math.max(0, eng.bannerTimer - dt);

        // Pace factor: at Cruise the whole stage is paced by distance, so every storefront still shows up
        const pace = Math.min(1, speedScaleRef.current);
        eng.stageTime += dt * Math.max(0.2, eng.speedMult) * pace;

        if (
          eng.stage === "kid" &&
          !eng.preForkSpawned &&
          eng.stageTime >= KID_DURATION - 3.2
        ) {
          eng.preForkSpawned = true;
          eng.obstacles.push(
            { id: eng.nextObsId++, kind: "pothole", lane: 0, x: laneCenter(0), targetX: laneCenter(0), y: -90, triggered: false, pushDir: 1 },
            { id: eng.nextObsId++, kind: "barricade", lane: 2, x: laneCenter(2), targetX: laneCenter(2), y: -155, triggered: false, pushDir: -1 },
            { id: eng.nextObsId++, kind: "cone", lane: 3, x: laneCenter(3), targetX: laneCenter(3), y: -225, triggered: false, pushDir: -1 }
          );
        }

        if (eng.stage === "teen" && !eng.losing && !eng.teenPreSpawned && eng.stageTime >= TEEN_DURATION - 3.2) {
          // Decoy hazards sit in the CORRECT path's lanes to nudge the player toward the flashy wrong ramps
          eng.teenPreSpawned = true;
          const c = eng.teenForkCorrect;
          const laneA = c === 0 ? 0 : c === 2 ? 3 : 1;
          const laneB = c === 1 ? 2 : laneA;
          eng.obstacles.push(
            { id: eng.nextObsId++, kind: "pothole", lane: laneA, x: laneCenter(laneA), targetX: laneCenter(laneA), y: -90, triggered: false, pushDir: 1 },
            { id: eng.nextObsId++, kind: "barricade", lane: laneB, x: laneCenter(laneB), targetX: laneCenter(laneB), y: -165, triggered: false, pushDir: 1 },
            { id: eng.nextObsId++, kind: "cone", lane: laneA, x: laneCenter(laneA), targetX: laneCenter(laneA), y: -240, triggered: false, pushDir: 1 }
          );
        }

        if (eng.stage === "young" && !eng.losing && !eng.youngPreSpawned && eng.stageTime >= YOUNG_DURATION - 3.2) {
          // Decoy hazards clog the quiet RIGHT lanes to tempt you toward the flashy LEFT lane
          eng.youngPreSpawned = true;
          eng.obstacles.push(
            { id: eng.nextObsId++, kind: "debt", lane: 2, x: laneCenter(2), targetX: laneCenter(2), y: -90, triggered: false, pushDir: 1 },
            { id: eng.nextObsId++, kind: "pothole", lane: 3, x: laneCenter(3), targetX: laneCenter(3), y: -170, triggered: false, pushDir: 1 },
            { id: eng.nextObsId++, kind: "debt", lane: 2, x: laneCenter(2), targetX: laneCenter(2), y: -250, triggered: false, pushDir: 1 }
          );
        }

        if (eng.stage === "adult" && !eng.losing && !eng.youngPreSpawned && eng.stageTime >= ADULT_DURATION - 3.2) {
          // Scandal / foreclosure / takeover clog the quiet RIGHT lanes toward the pier
          eng.youngPreSpawned = true;
          eng.obstacles.push(
            { id: eng.nextObsId++, kind: "scandal", lane: 2, x: laneCenter(2), targetX: laneCenter(2), y: -90, triggered: false, pushDir: 1 },
            { id: eng.nextObsId++, kind: "foreclosure", lane: 3, x: laneCenter(3), targetX: laneCenter(3), y: -170, triggered: false, pushDir: 1 },
            { id: eng.nextObsId++, kind: "takeover", lane: 2, x: laneCenter(2), targetX: laneCenter(2), y: -250, triggered: false, pushDir: 1 }
          );
        }

        if (eng.lifeGateHold && meetsLifeGate(eng.stage, eng.lifePoints)) eng.lifeGateHold = false;
        if (eng.lifeGateHold) eng.stageTime = Math.min(eng.stageTime, stageDuration(eng.stage));

        if (eng.stage === "kid" && !eng.forkActive && eng.stageTime >= KID_DURATION) {
          if (!holdLifeGate(eng)) {
            eng.forkActive = true;
            eng.forkY = -240;
            eng.forkResolved = false;
            eng.bannerText = "A FORK IN THE ROAD — WHICH WAY WILL YOU GO?";
            eng.bannerColor = "#FDE047";
            eng.bannerTimer = 3.0;
          }
        } else if (eng.stage === "bridge" && eng.stageTime >= BRIDGE_DURATION) {
          eng.stage = "teen";
          eng.stageTime = 0;
          eng.stores = [];
          eng.storeCursor = 0;
          eng.storeDistAcc = 175;
          eng.bannerText = "TEENAGE CITY • CAR SHOP AHEAD — WATCH OUT FOR BIG LIFE TRAPS!";
          eng.bannerColor = "#FDE047";
          eng.bannerTimer = 3.6;
          armStageCrossing(eng, "teen", soundOnRef.current);
          interstitialRef.current("next", "stage-teen");
        } else if (eng.stage === "ybridge" && eng.stageTime >= YBRIDGE_DURATION) {
          eng.stage = "young";
          eng.stageTime = 0;
          eng.stores = [];
          eng.obstacles = [];
          eng.storeCursor = 0;
          eng.storeDistAcc = 175;
          eng.hazardDistAcc = 0;
          eng.chaserTimer = 4;
          eng.bannerText = "YOUNG ADULT CITY • DEBT CARDS & THE FAMILY CHASE — SOME STOPS ARE TRAPS!";
          eng.bannerColor = "#F472B6";
          eng.bannerTimer = 3.6;
          armStageCrossing(eng, "young", soundOnRef.current);
          interstitialRef.current("next", "stage-young");
        } else if (eng.stage === "young" && !eng.losing && !eng.youngForkActive && eng.stageTime >= YOUNG_DURATION) {
          if (!holdLifeGate(eng)) {
            eng.youngForkActive = true;
            eng.youngForkY = -250;
            eng.youngForkResolved = false;
            eng.bannerText = "2-LANE FORK — LEFT OR RIGHT? THE FLASHY LANE ISN'T ALWAYS WORTH IT!";
            eng.bannerColor = "#FACC15";
            eng.bannerTimer = 3.4;
          }
        } else if (eng.stage === "yacht" && !eng.losing && !eng.bossActive && eng.stageTime >= OCEAN_DURATION) {
          if (!holdLifeGate(eng)) {
            eng.bossActive = true;
            eng.bossT = 0;
            eng.bossDist = 0;
            eng.orbs = 0;
            eng.bossHit = 0;
            eng.bossDefeat = 0;
            eng.bannerText = "THE CLOCK OF TIME — FATHER TIME & THE LEGACY STORM APPROACH!";
            eng.bannerColor = "#FB7185";
            eng.bannerTimer = 4;
            eng.floats.push({ text: "FINAL BOSS!", x: CW / 2, y: 345, color: "#FB7185", life: 1.8, maxLife: 1.8 });
          }
        } else if (eng.stage === "adult" && !eng.losing && !eng.youngForkActive && eng.stageTime >= ADULT_DURATION) {
          if (!holdLifeGate(eng)) {
            eng.youngForkActive = true;
            eng.youngForkY = -250;
            eng.youngForkResolved = false;
            eng.bannerText = "COASTAL CROSSROADS — LEFT OR RIGHT? THE MARINA PIER LEADS TO YOUR YACHT!";
            eng.bannerColor = "#38E0FF";
            eng.bannerTimer = 3.6;
          }
        } else if (eng.stage === "teen" && !eng.losing && !eng.teenForkActive && eng.stageTime >= TEEN_DURATION) {
          if (!holdLifeGate(eng)) {
            eng.teenForkActive = true;
            eng.teenForkY = -250;
            eng.teenForkResolved = false;
            eng.bannerText = "3-WAY FORK — LEFT, STRAIGHT OR RIGHT? THE LOUDEST WAY ISN'T ALWAYS RIGHT!";
            eng.bannerColor = "#FACC15";
            eng.bannerTimer = 3.4;
          }
        }

        if (
          (eng.stage === "kid" || eng.stage === "teen" || eng.stage === "young" || eng.stage === "adult" || eng.stage === "yacht") &&
          (eng.stage !== "yacht" || (!eng.bossActive && (eng.lifeGateHold || !(!eng.losing && eng.stageTime > OCEAN_DURATION - 3.6)))) &&
          !eng.forkActive &&
          !eng.goalActive &&
          !eng.teenForkActive &&
          !eng.youngForkActive &&
          !(eng.stage === "teen" && !eng.losing && !eng.lifeGateHold && eng.stageTime > TEEN_DURATION - 3.9) &&
          !(eng.stage === "young" && !eng.losing && !eng.lifeGateHold && eng.stageTime > YOUNG_DURATION - 4.6) &&
          !(eng.stage === "adult" && !eng.losing && !eng.lifeGateHold && eng.stageTime > ADULT_DURATION - 4.6)
        ) {
          eng.storeDistAcc += roadStep;
          if (eng.storeDistAcc >= 250) {
            eng.storeDistAcc = 0;
            const leftList =
              eng.stage === "kid"
                ? LEFT_KID_STORES
                : eng.stage === "yacht"
                ? eng.losing
                  ? LOSING_OCEAN_L
                  : LEFT_OCEAN
                : eng.losing
                ? LOSING_LEFT
                : eng.stage === "young"
                ? LEFT_YOUNG
                : eng.stage === "adult"
                ? LEFT_ADULT
                : LEFT_TEEN_STORES;
            const rightList =
              eng.stage === "kid"
                ? RIGHT_KID_STORES
                : eng.stage === "yacht"
                ? eng.losing
                  ? LOSING_OCEAN_R
                  : RIGHT_OCEAN
                : eng.losing
                ? LOSING_RIGHT
                : eng.stage === "young"
                ? RIGHT_YOUNG
                : eng.stage === "adult"
                ? RIGHT_ADULT
                : RIGHT_TEEN_STORES;
            const earlyCalm = !eng.losing && stageWithin(eng) < 0.16;
            const preferGood = !eng.losing && (earlyCalm || eng.lifeGateHold || eng.storeCursor % 2 === 0);
            const goodIdx = (list: readonly StoreDef[], from: number) => {
              for (let k = 0; k < list.length; k++) {
                const i = (from + k) % list.length;
                const d = list[i];
                if (d.points > 0 && !d.endlessTitle && !d.spawnsDistraction) return i;
              }
              return from % list.length;
            };
            const idx = preferGood ? goodIdx(leftList, eng.storeCursor) : eng.storeCursor % leftList.length;
            eng.storeCursor += 1;

            const leftStore: StoreInstance = {
              id: eng.nextStoreId++,
              side: "left",
              y: STORE_SPAWN_LEFT_Y,
              def: leftList[idx],
              visited: false,
              spawnedFrozen: false,
              spawnedMover: false,
            };
            const rightStore: StoreInstance = {
              id: eng.nextStoreId++,
              side: "right",
              y: STORE_SPAWN_RIGHT_Y,
              def: rightList[preferGood || eng.lifeGateHold ? goodIdx(rightList, eng.storeCursor - 1) : (eng.storeCursor - 1) % rightList.length],
              visited: false,
              spawnedFrozen: false,
              spawnedMover: false,
            };
            if (eng.losing) {
              const escapeStore = eng.storeCursor % 2 === 0 ? leftStore : rightStore;
              escapeStore.escapeExit = true;
              escapeStore.loopBack = false;
              escapeStore.def = escapeStoreDef(eng.storeCursor, eng.stage);
              escapeStore.spawnedFrozen = true;
              escapeStore.spawnedMover = true;
            }
            eng.stores.push(leftStore, rightStore);

            // Covertly rotate traps among DISTRACTION stores only (never the helpful
            // Library / Bank / Gym / Gas Station / Fast Food / Car Shop / School).
            // Teen stage only: Endless Losing Path (Kid-stage driveways just add/deduct points).
            if (!eng.losing && (eng.stage === "kid" || eng.stage === "young" || eng.stage === "adult" || eng.stage === "yacht")) {
              // Themed trap entrances open onto a wide Endless Losing Side Highway / Channel
              for (const st of [leftStore, rightStore]) {
                if (st.def.endlessTitle) st.loopBack = true;
              }
            }
            if (!eng.losing && eng.stage === "teen") {
              const eligible = LOOPBACK_TEEN;
              for (const st of [leftStore, rightStore]) {
                if (eligible.has(st.def.name)) {
                  eng.trapCounter += 1;
                  if (eng.trapCounter % 3 !== 0) st.loopBack = true; // ~2 out of every 3 distraction stores
                }
              }
            }

            for (const st of [leftStore, rightStore]) {
              if (st.def.frozenProp && !st.spawnedFrozen) {
                st.spawnedFrozen = true;
                const lureX = entranceLureX(st.side);
                eng.obstacles.push({
                  id: eng.nextObsId++,
                  kind: "frozen",
                  lane: st.side === "left" ? -1 : 4,
                  x: lureX,
                  targetX: lureX,
                  y: entranceLureY(st.y),
                  triggered: false,
                  pushDir: st.side === "left" ? 1 : -1,
                  pointSide: st.side,
                  frozenProp: st.def.frozenProp,
                  frozenTag: st.def.frozenTag ?? st.def.name,
                  lureEntrance: true,
                  guideStoreSide: st.side,
                  storeId: st.id,
                });
              }
            }
          }
        }

        for (const st of eng.stores) {
          st.y += roadStep;
          if (!st.spawnedMover && st.y > 40 && st.y < 140) {
            if (st.def.spawnsDistraction) {
              st.spawnedMover = true;
              const lureX = entranceLureX(st.side);
              eng.obstacles.push({
                id: eng.nextObsId++,
                kind: st.def.spawnsDistraction,
                look: distractLook(st.def.name),
                lane: st.side === "left" ? -1 : 4,
                x: lureX,
                targetX: lureX,
                y: entranceLureY(st.y),
                triggered: false,
                pushDir: st.side === "left" ? -1 : 1,
                lureEntrance: true,
                guideStoreSide: st.side,
                pointSide: st.side,
                storeId: st.id,
              });
            } else if (st.def.spawnsGuide) {
              st.spawnedMover = true;
              const startX = st.side === "left" ? ROAD_X0 - 14 : ROAD_X0 + ROAD_W + 14;
              const targetLane = st.side === "left" ? 0 : 3;
              eng.obstacles.push({
                id: eng.nextObsId++,
                kind: "guide",
                lane: targetLane,
                x: startX,
                targetX: laneCenter(targetLane),
                y: st.y,
                triggered: false,
                pushDir: st.side === "left" ? -1 : 1,
                guideProp: st.def.spawnsGuide,
                guideStoreSide: st.side,
              });
            }
          }
        }
        eng.stores = eng.stores.filter((s) => s.y < LOGIC_H + 150);

        if (
          !eng.forkActive &&
          !eng.goalActive &&
          !eng.teenForkActive &&
          !(eng.stage === "kid" && eng.stageTime > KID_DURATION - 3.6) &&
          !(eng.stage === "teen" && !eng.losing && eng.stageTime > TEEN_DURATION - 3.6) &&
          !(eng.stage === "young" && !eng.losing && eng.stageTime > YOUNG_DURATION - 3.6) &&
          !(eng.stage === "adult" && !eng.losing && eng.stageTime > ADULT_DURATION - 4.6) &&
          !eng.youngForkActive &&
          !(eng.stage === "yacht" && (eng.bossActive || (!eng.losing && eng.stageTime > OCEAN_DURATION - 3.6)))
        ) {
          eng.hazardDistAcc += roadStep;
          const onBridge = eng.stage === "bridge" || eng.stage === "ybridge";
          const hazardGap = (onBridge ? 275 : eng.losing ? 255 : eng.stage === "yacht" ? 300 : eng.stage === "adult" ? 380 : 335) * rampHazardFactor(eng);
          const calmOpening = !eng.losing && eng.stageTime < stageDuration(eng.stage) * 0.08;
          if (calmOpening) eng.hazardDistAcc = Math.min(eng.hazardDistAcc, hazardGap * 0.3);
          if (!calmOpening && eng.hazardDistAcc >= hazardGap) {
            eng.hazardDistAcc = 0;
            let lane = onBridge || eng.stage === "yacht" ? Math.floor(Math.random() * 4) : 1 + Math.floor(Math.random() * 2);
            if (storeEntryBlocksHazard(eng.stores, lane, -140)) {
              const openLane = [0, 1, 2, 3].find((candidate) => !storeEntryBlocksHazard(eng.stores, candidate, -140));
              if (openLane !== undefined) lane = openLane;
            }
            if (!storeEntryBlocksHazard(eng.stores, lane, -140)) {
              const r = Math.random();
              let kind: ObstacleKind = r < 0.36 ? "pothole" : r < 0.7 ? "cone" : "barricade";
              if (eng.stage === "young" && !eng.losing && Math.random() < 0.4) kind = "debt";
              if (eng.stage === "young" && !eng.losing && kind !== "debt" && Math.random() < 0.18) kind = "prison";
              if (eng.stage === "adult" && !eng.losing) {
                const q = Math.random();
                kind = q < 0.07 ? "pothole" : q < 0.12 ? "cone" : q < 0.18 ? "barricade" : q < 0.32 ? "scandal" : q < 0.46 ? "takeover" : q < 0.6 ? "foreclosure" : q < 0.72 ? "divorce" : "burnout";
              }
              if (eng.stage === "yacht") {
                const q = Math.random();
                kind = q < 0.26 ? "reef" : q < 0.5 ? "scamyacht" : q < 0.68 ? "squall" : q < 0.86 ? "speedboat" : "cone";
              }
              eng.obstacles.push({
                id: eng.nextObsId++,
                kind,
                lane,
                x: laneCenter(lane),
                targetX: laneCenter(lane),
                y: -140,
                triggered: false,
                pushDir: 1,
              });
            }
          }
        }

        // FINAL BOSS: three telegraphed attack phases; grab 3 Golden Legacy Orbs to shatter Father Time
        if (eng.stage === "yacht" && eng.bossActive && !eng.losing) {
          eng.bossT += dt;
          if (eng.bossHit > 0) eng.bossHit = Math.max(0, eng.bossHit - dt);
          if (eng.bossDefeat > 0) {
            eng.bossDefeat += dt;
            if (eng.bossDefeat >= 3.2) {
              eng.lifePoints += 500;
              syncHudNow();
              setPhase("victory");
              phaseRef.current = "victory";
            }
          } else if (eng.bossT > 3.0) {
            eng.bossDist += roadStep;
            const bphase = Math.min(3, eng.orbs + 1);
            const bgap = bphase === 1 ? 430 : bphase === 2 ? 390 : 350;
            if (eng.bossDist >= bgap) {
              eng.bossDist = 0;
              spawnBossAttack(eng, bphase);
            }
          }
        }

        // Persistent family chase: mother + exact child count run behind the player.
        if (eng.kidsCount > 0) {
          updateFamilyChase(eng, dt, eng.speedMult < 0.62);
        }

        if (!eng.losing && eng.speedMult > 0.15) {
          eng.lifeDrainAcc += stageLifeDrain(eng.stage) * dt * pace;
          const wholeLife = Math.floor(eng.lifeDrainAcc);
          if (wholeLife > 0) {
            eng.lifeDrainAcc -= wholeLife;
            eng.lifePoints = Math.max(0, eng.lifePoints - wholeLife);
          }
          if (isLowLifePoints(eng.stage, eng.lifePoints) && eng.bannerTimer <= 0.2) {
            eng.bannerText = LOW_LIFE_CALLOUT;
            eng.bannerColor = "#FB7185";
            eng.bannerTimer = 2.2;
          }
        }

        if (autoPlayRef.current && eng.jumpTimer <= 0 && eng.jumpCooldown <= 0 && eng.invuln <= 0) {
          // Demo hops over potholes / cones / barricades that it could not steer around
          const durA = Math.max(JUMP_DURATION, Math.min(1.4, 120 / Math.max(50, speed)));
          const airA = (durA - 0.06) * speed;
          const lowHazard = eng.obstacles.find(
            (o) =>
              isGroundHazard(o.kind) &&
              !o.triggered &&
              Math.abs(o.x - eng.playerX) < 78 &&
              o.y > PLAYER_Y - Math.max(46, airA - 34) &&
              o.y < PLAYER_Y - 33
          );
          if (lowHazard) {
            eng.jumpDur = durA;
            eng.jumpTimer = durA;
          }
        }

        if (autoPlayRef.current) {
          eng.autoPlayCooldown -= dt;
          if (eng.autoPlayCooldown <= 0) {
            if (eng.forkActive && !eng.forkResolved) {
              if (eng.lane < 2) {
                eng.lane += 1;
                eng.autoPlayCooldown = 0.25;
              }
            } else if (eng.youngForkActive && !eng.youngForkResolved) {
              // Demo takes the quiet RIGHT lane into Full Adulthood
              if (eng.lane < 3) {
                eng.lane += 1;
                eng.autoPlayCooldown = 0.25;
              }
            } else if (eng.teenForkActive && !eng.teenForkResolved) {
              // Demo takes the quiet, correct path to the Young Adulthood Bridge
              const target = eng.teenForkCorrect === 0 ? 0 : eng.teenForkCorrect === 2 ? 3 : 1;
              if (eng.lane !== target) {
                eng.lane += eng.lane < target ? 1 : -1;
                eng.autoPlayCooldown = 0.25;
              }
            } else {
              // Pick the least risky neighbouring lane. People / strollers restart the stage (worst),
              // friends & admirers shove you, and ground hazards can simply be jumped.
              const riskOf = (l: number) => {
                let r = 0;
                for (const o of eng.obstacles) {
                  if (o.kind === "guide" || o.kind === "orb" || o.lureEntrance || o.kind === "frozen") continue;
                  const isMv = o.kind === "friend" || o.kind === "admirer" || o.kind === "stroller" || o.kind === "chaser" || o.kind === "speedboat";
                  const ox = isMv ? o.targetX : o.x;
                  if (Math.abs(ox - laneCenter(l)) >= 56) continue;
                  if (o.y < PLAYER_Y - 230 || o.y > PLAYER_Y + 45) continue;
                  r +=
                    o.kind === "stroller"
                      ? 1000
                      : o.kind === "friend" || o.kind === "admirer" || o.kind === "chaser" || o.kind === "speedboat"
                      ? 30
                      : o.kind === "pothole"
                      ? 10
                      : 8;
                }
                return r;
              };
              const orbT = eng.obstacles.find((o) => o.kind === "orb" && !o.triggered && o.y > PLAYER_Y - 430 && o.y < PLAYER_Y - 20);
              let orbMove = false;
              if (orbT && eng.lane !== orbT.lane) {
                const nl = eng.lane + (orbT.lane > eng.lane ? 1 : -1);
                if (riskOf(nl) < 1000) {
                  eng.lane = nl;
                  eng.autoPlayCooldown = 0.25;
                  orbMove = true;
                }
              }
              const here = orbMove ? 0 : riskOf(eng.lane);
              if (here > 0) {
                const options = [eng.lane - 1, eng.lane + 1].filter((l) => l >= 0 && l <= 3);
                let best: number | undefined = undefined;
                let bestRisk = here;
                for (const l of options) {
                  const rk = riskOf(l);
                  if (rk < bestRisk) {
                    best = l;
                    bestRisk = rk;
                  }
                }
                if (best !== undefined) {
                  eng.lane = best;
                  eng.autoPlayCooldown = 0.25;
                }
              }
            }
          }
        }

        const steerSpeed = eng.upgrades.turboSteer ? 24 : 13;
        const targetX = laneCenter(eng.lane);
        eng.playerX += (targetX - eng.playerX) * Math.min(1, dt * steerSpeed);

        const guardMult = eng.upgrades.bumperGuard ? 0.5 : 1.0;

        for (const obs of eng.obstacles) {
          const isMover =
            obs.kind === "friend" ||
            obs.kind === "guide" ||
            obs.kind === "admirer" ||
            obs.kind === "stroller";
          if (obs.kind === "chaser" || obs.kind === "speedboat") {
            obs.y += roadStep * 0.8;
            const chaseSpeed = (62 + 14 * (obs.kids ?? 1)) * pace;
            const gapX = eng.playerX - obs.x;
            obs.x += Math.max(-chaseSpeed * dt, Math.min(chaseSpeed * dt, gapX));
            obs.targetX = obs.x;
          } else if (obs.lureEntrance) {
            obs.y += roadStep;
            obs.x = obs.targetX;
          } else if (isMover) {
            obs.y += roadStep * 0.84;
            obs.x += (obs.targetX - obs.x) * Math.min(1, dt * 4.5);
          } else {
            obs.y += roadStep;
          }

          const dx = Math.abs(eng.playerX - obs.x);
          const dy = Math.abs(PLAYER_Y - obs.y);

          if (!obs.triggered && obs.y > PLAYER_Y + 60) {
            obs.triggered = true;
            if (obs.kind !== "guide" && obs.kind !== "chaser") {
              eng.dodged += 1;
              if (!eng.losing) eng.lifePoints += 10;
            }
          }

          if ((obs.lureEntrance || obs.kind === "frozen") && !obs.triggered && lureContactEntersStore(dx, dy)) {
            obs.triggered = true;
            const store = findStoreForLure(eng, obs);
            if (store && startStorePullIn(eng, store, autoPlayRef.current)) break;
          } else if (obs.kind === "guide" && !obs.triggered && dx < 56 && dy < 52) {
            obs.triggered = true;
            const side = obs.guideStoreSide ?? "left";
            const store = eng.stores.find(
              (s) => s.side === side && Math.abs(s.y - PLAYER_Y) < 130
            );
            if (store && !store.visited && !store.def.isShop && !(store.loopBack && autoPlayRef.current)) {
              store.visited = true;
              eng.lane = side === "left" ? -1 : 4;
              eng.drivewayPhase = "entering";
              eng.drivewayPause = OUTCOME_PAUSE_SECONDS;
            eng.outcomeCard = null;
              eng.drivewayStoreName = store.def.name;
              eng.drivewayPoints = store.def.points;
              eng.drivewayMsg = store.def.visitMsg + (storefrontTagline(store.def.name) ? " • " + storefrontTagline(store.def.name) : "");
            eng.drivewayLoopBack = !!store.loopBack && !eng.losing && !autoPlayRef.current;
            eng.drivewayEscape = !!store.escapeExit && eng.losing;
              eng.drivewaySide = side;
              eng.bannerText = eng.drivewayEscape ? "MERGING BACK TO YOUR LANE..." : "PULLING INTO " + storefrontName(store.def.name) + "...";
              eng.bannerColor = "#38E0FF";
              eng.bannerTimer = 1.0;
            }
          } else if (obs.kind === "orb" && !obs.triggered && dx < 66 && dy < 58) {
            obs.triggered = true;
            eng.orbs += 1;
            eng.bossHit = 1.0;
            eng.shake = 0.35;
            eng.lifePoints += 60;
            eng.floats.push({
              text: "GOLDEN ORB: " + (obs.frozenTag ?? "LEGACY") + "! " + eng.orbs + "/3",
              x: CW / 2,
              y: 350,
              color: "#FDE047",
              life: 1.6,
              maxLife: 1.6,
            });
            if (eng.orbs >= 3) {
              eng.bossDefeat = 0.001;
              eng.invuln = 6;
              eng.obstacles = [];
              eng.bannerText = "FATHER TIME SHATTERED! THE LEGACY STORM BREAKS!";
              eng.bannerColor = "#FDE047";
              eng.bannerTimer = 3.2;
              syncHudNow();
              break;
            } else {
              eng.bannerText = "BOSS PHASE " + (eng.orbs + 1) + " — THE STORM GROWS!";
              eng.bannerColor = "#FB7185";
              eng.bannerTimer = 2;
              syncHudNow();
            }
          } else if (obs.kind === "speedboat" && !obs.triggered && eng.invuln <= 0 && dx < 58 && dy < 50) {
            obs.triggered = true;
            const pen = Math.round(45 * guardMult);
            eng.lifePoints = Math.max(0, eng.lifePoints - pen);
            eng.health = Math.max(0, eng.health - 8);
            eng.speedMult = 0.4;
            eng.invuln = 0.9;
            eng.shake = 0.3;
            eng.lane = pushLane(eng, obs.pushDir);
            eng.floats.push({ text: "LAWSUIT! GREEDY RELATIVES! -" + pen, x: CW / 2, y: 370, color: "#F9A8D4", life: 1.4, maxLife: 1.4 });
          } else if (obs.kind === "chaser" && !obs.triggered && dx < 62 && dy < 54) {
            obs.triggered = true;
            const kidsNow = obs.kids ?? 1;
            const pen = Math.round((18 + 7 * kidsNow) * guardMult);
            eng.lifePoints = Math.max(0, eng.lifePoints - pen);
            eng.speedMult = 0.4;
            eng.shake = 0.3;
            eng.kidsCount = Math.min(6, eng.kidsCount + 1);
            eng.floats.push({
              text: "CAUGHT BY THE FAMILY! -" + pen + " • KIDS +1",
              x: CW / 2,
              y: 370,
              color: "#F9A8D4",
              life: 1.5,
              maxLife: 1.5,
            });
          } else if (obs.kind === "friend" && !obs.triggered && dx < 58 && dy < 52) {
            obs.triggered = true;
            const pen = Math.round(30 * guardMult);
            eng.lifePoints = Math.max(0, eng.lifePoints - pen);
            eng.speedMult = 0.35;
            eng.lane = pushLane(eng, obs.pushDir);
            eng.shake = 0.28;
            eng.floats.push({
              text: "FRIEND PUSHED! -" + pen,
              x: CW / 2,
              y: 370,
              color: "#FB923C",
              life: 1.1,
              maxLife: 1.1,
            });
          } else if (obs.kind === "admirer" && !obs.triggered && dx < 72 && dy < 56) {
            obs.triggered = true;
            const pen = Math.round(30 * guardMult);
            eng.lifePoints = Math.max(0, eng.lifePoints - pen);
            eng.speedMult = 0.4;
            eng.lane = pushLane(eng, obs.pushDir);
            eng.shake = 0.28;
            eng.floats.push({
              text: "DISTRACTED! -" + pen,
              x: CW / 2,
              y: 370,
              color: "#F472B6",
              life: 1.15,
              maxLife: 1.15,
            });
          } else if (
            obs.kind !== "friend" &&
            obs.kind !== "guide" &&
            obs.kind !== "admirer" &&
            obs.kind !== "frozen" &&
            !obs.lureEntrance &&
            !obs.triggered &&
            eng.invuln <= 0 &&
            obs.kind !== "chaser" &&
            obs.kind !== "speedboat" &&
            obs.kind !== "orb" &&
            !(
              eng.jumpTimer > 0.04 &&
              isGroundHazard(obs.kind)
            ) &&
            dx < 45 &&
            dy < (isGroundHazard(obs.kind) ? 32 : 44)
          ) {
            obs.triggered = true;
            if (obs.kind === "pothole" && eng.upgrades.shockTires) {
              eng.floats.push({
                text: "SHOCK TIRES! ROLLED OVER!",
                x: CW / 2,
                y: 370,
                color: "#38E0FF",
                life: 1.0,
                maxLife: 1.0,
              });
              continue;
            }
            const rawPen =
              obs.kind === "pothole" || obs.kind === "cone"
                ? 15
                : obs.kind === "barricade"
                ? 20
                : obs.kind === "debt"
                ? 60
                : obs.kind === "scandal"
                ? 70
                : obs.kind === "takeover"
                ? 55
                : obs.kind === "foreclosure"
                ? 90
                : obs.kind === "divorce"
                ? Math.max(90, Math.round(eng.lifePoints * 0.35))
                : obs.kind === "prison"
                ? 110
                : obs.kind === "burnout"
                ? 45
                : obs.kind === "reef"
                ? 60
                : obs.kind === "scamyacht"
                ? 75
                : obs.kind === "squall"
                ? 35
                : obs.kind === "wave"
                ? 55
                : 100;
            const pen = Math.round(rawPen * guardMult);
            eng.lifePoints = Math.max(0, eng.lifePoints - pen);
            eng.speedMult = 0.0;
            eng.invuln = 1.25;
            eng.shake = 0.36;

            if (obs.kind === "barricade" || obs.kind === "cone" || obs.kind === "debt" || isAdultHazard(obs.kind)) {
              // Barricade / Cone / Debt card: lose points & brief momentum stop, keep playing!
              if (obs.kind === "debt") eng.debtTimer = 4.0;
              if (isAdultHazard(obs.kind)) {
                const hh = ADULT_HEALTH_HIT[obs.kind] ?? 0;
                if (hh > 0 && (eng.stage === "adult" || eng.stage === "yacht")) {
                  eng.health = Math.max(0, eng.health - hh);
                  eng.floats.push({ text: "❤️ HEALTH -" + hh, x: CW / 2, y: 400, color: "#FB7185", life: 1.4, maxLife: 1.4 });
                }
                eng.shake = 0.55;
              }
              eng.floats.push({
                text: hitLabel(obs.kind) + pen,
                x: CW / 2,
                y: 365,
                color: "#FACC15",
                life: 1.25,
                maxLife: 1.25,
              });
            } else {
              // Pothole or Person (frozen / stroller trap): lose points + restart current stage!
              const isPothole = obs.kind === "pothole";
              if (obs.kind === "stroller") {
                eng.kidsCount = Math.min(6, eng.kidsCount + 1);
                eng.floats.push({ text: "BABY MAMA TRAP! KIDS: " + eng.kidsCount, x: CW / 2, y: 330, color: "#F9A8D4", life: 1.4, maxLife: 1.4 });
              }
              eng.stageResetTimer = 1.1;
              eng.bannerText = isPothole
                ? "HIT A POTHOLE! RESTARTING STAGE..."
                : "HIT A PERSON! RESTARTING STAGE...";
              eng.bannerColor = "#FB7185";
              eng.bannerTimer = 1.2;
              eng.floats.push({
                text: (isPothole ? "POTHOLE! -" : "HIT A PERSON! -") + pen,
                x: CW / 2,
                y: 360,
                color: "#FB7185",
                life: 1.2,
                maxLife: 1.2,
              });
              syncHudNow();
            }
          }
        }
        eng.obstacles = eng.obstacles.filter((o) => o.y < LOGIC_H + 120);

        if (eng.forkActive) {
          eng.forkY += roadStep;
          if (!eng.forkResolved && eng.forkY + 145 >= PLAYER_Y) {
            eng.forkResolved = true;
            if (eng.lane <= 1) {
              eng.loops += 1;
              eng.stageTime = 0;
              eng.forkActive = false;
              eng.preForkSpawned = false;
              eng.forkY = -260;
              eng.obstacles = [];
              eng.stores = [];
              eng.storeCursor = 0;
              eng.hearts = Math.min(3, eng.hearts + 1);
              eng.bannerText = "TRICKED BY THE CROWD! LOOPED BACK TO BIKE START!";
              eng.bannerColor = "#F472B6";
              eng.bannerTimer = 3.4;
              eng.floats.push({
                text: "LOOPED BACK TO START!",
                x: CW / 2,
                y: 350,
                color: "#F472B6",
                life: 1.5,
                maxLife: 1.5,
              });
            } else {
              eng.stage = "bridge";
              interstitialRef.current("next", "stage-bridge");
              eng.stageTime = 0;
              eng.forkActive = false;
              eng.obstacles = [];
              eng.stores = [];
              eng.transformTimer = 1.4;
              eng.hearts = 3;
              eng.carTier = tierFromPoints(eng.lifePoints);
              eng.bannerText =
                "BIKE -> " + tierLabel("bridge", eng.carTier).toUpperCase() + "! CROSSING BRIDGE!";
              eng.bannerColor = "#38E0FF";
              eng.bannerTimer = 3.8;
              eng.floats.push({
                text: tierLabel("bridge", eng.carTier).toUpperCase() + " UNLOCKED!",
                x: CW / 2,
                y: 345,
                color: "#FDE047",
                life: 1.6,
                maxLife: 1.6,
              });
            }
          }
        }

        if (eng.teenForkActive) {
          eng.teenForkY += roadStep;
          if (!eng.teenForkResolved && eng.teenForkY + 145 >= PLAYER_Y) {
            eng.teenForkResolved = true;
            const chosen = eng.lane <= 0 ? 0 : eng.lane >= 3 ? 2 : 1;
            if (chosen === eng.teenForkCorrect) {
              // Quiet, correct path: straight onto the Young Adulthood Bridge (no stop, no reset)
              eng.lifePoints += 150;
              eng.stage = "ybridge";
              interstitialRef.current("next", "stage-ybridge");
              eng.stageTime = 0;
              eng.teenForkActive = false;
              eng.teenPreSpawned = false;
              eng.obstacles = [];
              eng.stores = [];
              eng.hazardDistAcc = 0;
              eng.transformTimer = 1.0;
              eng.carTier = tierFromPoints(eng.lifePoints);
              eng.bannerText = "YOUNG ADULTHOOD BRIDGE REACHED! CROSSING INTO YOUNG ADULT CITY…";
              eng.bannerColor = "#FDE047";
              eng.bannerTimer = 3.6;
              eng.floats.push({ text: "YOUNG ADULTHOOD BRIDGE! +150", x: CW / 2, y: 345, color: "#FDE047", life: 1.6, maxLife: 1.6 });
              syncHudNow();
            } else {
              eng.drivewayStoreName = "";
              // Wrong ramp: covertly onto the Endless Losing Path
              eng.drivewayLoopKind = "endless";
              eng.drivewayPhase = "loopback";
              eng.drivewayPause = LOOPBACK_DURATION;
              eng.drivewayPoints = -40;
              eng.lifePoints = Math.max(0, eng.lifePoints - 40);
              eng.bannerTimer = 0;
              eng.shake = 0.3;
              eng.floats.push({
                text: "WRONG RAMP! -40",
                x: CW / 2,
                y: 350,
                color: "#FB7185",
                life: 1.6,
                maxLife: 1.6,
              });
              syncHudNow();
            }
          }
        }

        if (eng.youngForkActive) {
          eng.youngForkY += roadStep;
          if (!eng.youngForkResolved && eng.youngForkY + 145 >= PLAYER_Y) {
            eng.youngForkResolved = true;
            if (eng.stage === "adult") {
              if (eng.lane >= 2) {
                // RIGHT: the marina pier ramp -> Car to Luxury Yacht elevation
                eng.lifePoints += 200;
                eng.stage = "yacht";
                interstitialRef.current("next", "stage-yacht");
                eng.yachtT = 0;
                eng.stageTime = 0;
                eng.youngForkActive = false;
                eng.youngPreSpawned = false;
                eng.obstacles = [];
                eng.stores = [];
                eng.lane = 1;
                eng.playerX = ROAD_X0 + ROAD_W / 2;
                eng.speedMult = 1;
                eng.invuln = 0;
                eng.jumpTimer = 0;
                eng.drivewayPhase = "none";
                eng.bannerText = "MARINA PIER — PARKING YOUR CAR AT THE GOLDEN DOCK…";
                eng.bannerColor = "#38E0FF";
                eng.bannerTimer = 3.2;
                eng.floats.push({ text: "MARINA PIER! +200", x: CW / 2, y: 345, color: "#FDE047", life: 1.6, maxLife: 1.6 });
                syncHudNow();
              } else {
                // LEFT: affair / scandal / foreclosure lures -> Endless Losing Path
                eng.drivewayLoopKind = "endless";
                eng.drivewayPhase = "loopback";
                eng.drivewayPause = LOOPBACK_DURATION;
                eng.drivewayStoreName = "CROSSROADS DECOY";
                eng.drivewayPoints = -60;
                eng.lifePoints = Math.max(0, eng.lifePoints - 60);
                eng.bannerTimer = 0;
                eng.shake = 0.3;
                eng.floats.push({ text: "WRONG TURN! -60", x: CW / 2, y: 350, color: "#FB7185", life: 1.6, maxLife: 1.6 });
                syncHudNow();
              }
            } else if (eng.lane >= 2) {
              // RIGHT: the quiet, disciplined lane into Full Adulthood
              eng.lifePoints += 150;
              eng.stage = "adult";
              eng.stageTime = 0;
              eng.youngForkActive = false;
              eng.youngPreSpawned = false;
              eng.obstacles = [];
              eng.stores = [];
              eng.storeCursor = 0;
              eng.storeDistAcc = 175;
              eng.hazardDistAcc = 0;
              eng.debtTimer = 0;
              eng.carTier = tierFromPoints(eng.lifePoints);
              eng.rank = rankFor(eng.lifePoints);
              eng.health = 100;
              eng.healthWarned = false;
              eng.healthAcc = 0;
              eng.transformTimer = 1.0;
              eng.bannerText = "FULL-GROWN ADULT! COASTAL BOULEVARD — REWARDS AHEAD, WATCH YOUR HEALTH!";
              eng.bannerColor = "#FDE047";
              eng.bannerTimer = 3.8;
              eng.floats.push({ text: "FULL ADULTHOOD! +150", x: CW / 2, y: 345, color: "#FDE047", life: 1.6, maxLife: 1.6 });
              armStageCrossing(eng, "adult", soundOnRef.current);
              interstitialRef.current("next", "stage-adult");
              syncHudNow();
            } else {
              // LEFT: neon lures lead onto an Endless Losing Path
              eng.drivewayLoopKind = "endless";
              eng.drivewayPhase = "loopback";
              eng.drivewayPause = LOOPBACK_DURATION;
              eng.drivewayStoreName = "YOUNG FORK DECOY";
              eng.drivewayPoints = -40;
              eng.lifePoints = Math.max(0, eng.lifePoints - 40);
              eng.bannerTimer = 0;
              eng.shake = 0.3;
              eng.floats.push({ text: "DECOY LANE! -40", x: CW / 2, y: 350, color: "#FB7185", life: 1.6, maxLife: 1.6 });
              syncHudNow();
            }
          }
        }

        // Young Adult drains: credit-card debt interest + the baby-mama family chase
        if (!eng.losing && (eng.stage === "young" || eng.stage === "adult" || eng.stage === "yacht")) {
          if (eng.debtTimer > 0) {
            eng.debtTimer = Math.max(0, eng.debtTimer - dt);
            eng.debtAcc += 6 * dt * pace;
          }
          const wholeDebt = Math.floor(eng.debtAcc);
          const wholeChase = 0;
          if (wholeDebt > 0 || wholeChase > 0) {
            eng.debtAcc -= wholeDebt;
            eng.chaseAcc -= wholeChase;
            eng.lifePoints = Math.max(0, eng.lifePoints - wholeDebt - wholeChase);
          }
          if (eng.stage === "adult" || eng.stage === "yacht") {
            eng.health = Math.max(0, eng.health - 2.6 * dt * pace);
            if (eng.health < 30) {
              if (!eng.healthWarned) {
                eng.healthWarned = true;
                eng.bannerText = eng.stage === "yacht" ? "STORM WARNING — Visit Longevity/Sanctuary!" : "HEALTH WARNING — Visit Wellness/Golf!";
                eng.bannerColor = "#FB7185";
                eng.bannerTimer = 3.2;
              }
              eng.healthAcc += (eng.health <= 0 ? 6 : 3) * dt * pace;
              const wh = Math.floor(eng.healthAcc);
              if (wh > 0) {
                eng.healthAcc -= wh;
                eng.lifePoints = Math.max(0, eng.lifePoints - wh);
              }
            } else {
              eng.healthWarned = false;
            }
          }
        }

        if (eng.losing) {
          // Endless Losing Path: no finish line, points steadily drain (faster after every hit)
          if (ptsStart - eng.lifePoints > 0) eng.drainRate = Math.min(16, eng.drainRate + 1.5);
          eng.drainRate = Math.min(16, eng.drainRate + 0.12 * dt * pace);
          eng.drainAcc += eng.drainRate * dt * pace;
          if (eng.drainAcc >= 1) {
            const whole = Math.floor(eng.drainAcc);
            eng.drainAcc -= whole;
            eng.lifePoints = Math.max(0, eng.lifePoints - whole);
          }
          eng.carTier = tierFromPoints(eng.lifePoints);
          eng.losingElapsed += dt;
          if (shouldResetEndlessHighway(eng.losingElapsed, eng.lifePoints)) {
            eng.wrongRouteHold = true;
            eng.wrongRouteTimer = WRONG_ROUTE_SECONDS;
            eng.wrongRouteTrapName = eng.losingTitle || "ENDLESS LOSING PATH";
            eng.wrongRouteOcean = eng.stage === "yacht";
            playWrongRouteChime(soundOnRef.current);
            syncHudNow();
          }
        }

        if (eng.goalActive && eng.lifePoints > 0) {
          eng.goalY += roadStep;
          if (eng.goalY >= PLAYER_Y - 10) {
            if (!meetsLifeGate("yacht", eng.lifePoints)) {
              holdLifeGate(eng);
              eng.goalY = PLAYER_Y - 40;
            } else {
              eng.lifePoints += 300;
              syncHudNow();
              setPhase("victory");
              phaseRef.current = "victory";
            }
          }
        }

        for (const fl of eng.floats) {
          fl.y -= 44 * dt;
          fl.life -= dt;
        }
        eng.floats = eng.floats.filter((f) => f.life > 0);

        hudTick += dt;
        if (hudTick > 0.1) {
          hudTick = 0;
          syncHudNow();
        }
        }
        }

        if (
          phaseRef.current === "playing" &&
          shouldDeclareBankruptcy(eng.lifePoints) &&
          !eng.bankruptHold &&
          !eng.wrongRouteHold &&
          !(eng.drivewayLoopBack && eng.drivewayPhase !== "none") &&
          !(eng.countdownActive && eng.countdownBanner === BANKRUPT_BANNER)
        ) {
          triggerBankruptcyRef.current();
        }
      } else if (phaseRef.current !== "shop") {
        eng.time += dt;
        eng.scrollY += 110 * dt;
      }

      // --- RENDER FRAME ---
      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const nextW = Math.round(CW * dpr);
        const nextH = Math.round(CH * dpr);
        if (canvas.width !== nextW || canvas.height !== nextH) {
          canvas.width = nextW;
          canvas.height = nextH;
        }
        const ctx = canvas.getContext("2d");
        if (ctx) {
          const shakeX =
            eng.shake > 0 ? Math.sin(eng.time * 65) * 7 * (eng.shake / 0.36) : 0;

          ctx.save();
          ctx.setTransform(canvas.width / CW, 0, 0, canvas.height / CH, 0, 0);
          {
            // LOW-ANGLE 3D PERSPECTIVE CHASE CAMERA
            const playerWorldX = toWorldX(eng.playerX);
            const camX = playerWorldX * 0.28;

            draw3DSkyAndHorizon(ctx, eng.stage, eng.time, eng.losing);
            if (eng.stage === "yacht" && eng.bossActive) drawBossSky(ctx, eng);
            if (eng.stage === "yacht") drawYachtWater(ctx, eng, camX, shakeX);
            else draw3DRoadAndBridge(ctx, eng, camX, shakeX);
            if (eng.stage === "yacht" && eng.bossActive) {
              drawBossGalleon(ctx, eng);
              // red telegraph glow under incoming boss attacks
              for (const o of eng.obstacles) {
                if (o.look !== "boss" || o.kind === "orb") continue;
                const zN = toWorldZ(o.y + 60);
                const zF = Math.min(Z_MAX, toWorldZ(o.y - 700));
                if (zF < 0) continue;
                const lx = toWorldX(laneCenter(o.lane)) - ROAD_HALF_3D / 4;
                const a1 = project3D(lx, 0, Math.max(-60, zN), camX, shakeX);
                const a2 = project3D(lx + ROAD_HALF_3D / 2, 0, Math.max(-60, zN), camX, shakeX);
                const b1 = project3D(lx, 0, zF, camX, shakeX);
                const b2 = project3D(lx + ROAD_HALF_3D / 2, 0, zF, camX, shakeX);
                ctx.fillStyle = "rgba(239,68,68," + (0.2 + 0.12 * Math.sin(eng.time * 9)).toFixed(2) + ")";
                ctx.beginPath();
                ctx.moveTo(a1.sx, a1.sy);
                ctx.lineTo(a2.sx, a2.sy);
                ctx.lineTo(b2.sx, b2.sy);
                ctx.lineTo(b1.sx, b1.sy);
                ctx.closePath();
                ctx.fill();
              }
            }
            if (eng.losing) drawLosingHighway(ctx, eng, camX, shakeX);

            // Covert Y-Fork in 3D perspective
            if (eng.forkActive) {
              const fzNear = toWorldZ(eng.forkY + 140);
              const fzFar = Math.min(Z_MAX, toWorldZ(eng.forkY - 180));
              if (fzFar > -40 && fzNear < Z_MAX) {
                const nL = project3D(-ROAD_HALF_3D + 10, 0, Math.max(-75, fzNear), camX, shakeX);
                const nM = project3D(-8, 0, Math.max(-75, fzNear), camX, shakeX);
                const fL = project3D(-ROAD_HALF_3D + 10, 0, fzFar, camX, shakeX);
                const fM = project3D(-8, 0, fzFar, camX, shakeX);
                ctx.fillStyle = "rgba(236, 72, 153, 0.32)";
                ctx.beginPath();
                ctx.moveTo(fL.sx, fL.sy);
                ctx.lineTo(fM.sx, fM.sy);
                ctx.lineTo(nM.sx, nM.sy);
                ctx.lineTo(nL.sx, nL.sy);
                ctx.closePath();
                ctx.fill();

                // Center wedge
                const wN = project3D(0, 0, Math.max(-75, fzNear), camX, shakeX);
                const wFL = project3D(-36, 0, fzFar, camX, shakeX);
                const wFR = project3D(36, 0, fzFar, camX, shakeX);
                ctx.fillStyle = "#1E293B";
                ctx.strokeStyle = "#94A3B8";
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.moveTo(wN.sx, wN.sy);
                ctx.lineTo(wFL.sx, wFL.sy);
                ctx.lineTo(wFR.sx, wFR.sy);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();

                // Waving crowd on Left Fork!
                const cz = (Math.max(0, fzNear) + fzFar) * 0.45;
                const cp = project3D(-165, 0, cz, camX, shakeX);
                if (cp.scale > 0.18) {
                  for (const ox of [-55, 0, 55]) {
                    const p = project3D(-165 + ox, 0, cz + (ox === 0 ? 45 : 0), camX, shakeX);
                    const wave = Math.sin(eng.time * 10 + ox) * 8 * p.scale;
                    ctx.fillStyle = ox < 0 ? "#EC4899" : ox === 0 ? "#F59E0B" : "#38BDF8";
                    ctx.fillRect(p.sx - 10 * p.scale, p.sy - 46 * p.scale, 20 * p.scale, 46 * p.scale);
                    ctx.fillStyle = "#F5C8A5";
                    ctx.beginPath();
                    ctx.arc(p.sx, p.sy - 56 * p.scale, 9 * p.scale, 0, Math.PI * 2);
                    ctx.fill();
                    // Balloons / lollipop waving
                    ctx.fillStyle = ox < 0 ? "#EF4444" : "#FDE047";
                    ctx.beginPath();
                    ctx.arc(p.sx + 14 * p.scale, p.sy - 72 * p.scale + wave, 8 * p.scale, 0, Math.PI * 2);
                    ctx.fill();
                  }
                  ctx.fillStyle = "#FEF08A";
                  ctx.font = "900 " + Math.max(10, Math.floor(18 * cp.scale)) + "px system-ui, sans-serif";
                  ctx.textAlign = "center";
                  ctx.fillText("COME THIS WAY!!", cp.sx, cp.sy - 88 * cp.scale);
                }
              }
            }

            if (eng.teenForkActive) drawTeenFork(ctx, eng, camX, shakeX);
            if (eng.youngForkActive) drawYoungFork(ctx, eng, camX, shakeX);

            // Build painter's-algorithm depth queue (far -> near) for stores & road entities!
            const drawQueue: { z: number; drawFn: () => void }[] = [];

            for (const st of eng.stores) {
              const z = toWorldZ(st.y);
              if (z > -70 && z < Z_MAX) {
                drawQueue.push({
                  z,
                  drawFn: () =>
                    st.escapeExit && !st.visited
                      ? drawEscapeRamp(ctx, st, z, eng.stage, camX, shakeX)
                      : isEndlessHighwayEntrance(eng.stage, st.loopBack) && !st.visited
                      ? drawEndlessSideHighway(ctx, st, z, eng.stage, camX, shakeX)
                      : eng.stage === "yacht"
                      ? draw3DOceanDock(ctx, st, z, camX, shakeX)
                      : draw3DStoreBuilding(ctx, st, z, eng.stage === "teen" || eng.stage === "young", camX, shakeX),
                });
              }
            }

            for (const obs of eng.obstacles) {
              const z = toWorldZ(obs.y);
              if (z > -50 && z < Z_MAX) {
                const wx = toWorldX(obs.x);
                const p = project3D(wx, 0, z, camX, shakeX);
                drawQueue.push({
                  z,
                  drawFn: () => draw3DStandingEntity(ctx, obs, p.sx, p.sy, p.scale, eng.time),
                });
              }
            }

            // Successful Life Golden Arch in 3D perspective
            if (eng.goalActive) {
              const gz = toWorldZ(eng.goalY);
              if (gz > -60 && gz < Z_MAX) {
                drawQueue.push({
                  z: gz,
                  drawFn: () => {
                    const pL = project3D(-ROAD_HALF_3D - 18, 0, gz, camX, shakeX);
                    const pR = project3D(ROAD_HALF_3D + 18, 0, gz, camX, shakeX);
                    const tL = project3D(-ROAD_HALF_3D - 18, 190, gz, camX, shakeX);
                    const tR = project3D(ROAD_HALF_3D + 18, 190, gz, camX, shakeX);
                    ctx.strokeStyle = "#F59E0B";
                    ctx.lineWidth = Math.max(4, 16 * pL.scale);
                    ctx.beginPath();
                    ctx.moveTo(pL.sx, pL.sy);
                    ctx.lineTo(tL.sx, tL.sy);
                    ctx.moveTo(pR.sx, pR.sy);
                    ctx.lineTo(tR.sx, tR.sy);
                    ctx.stroke();

                    const bw = tR.sx - tL.sx;
                    const bh = Math.max(20, 56 * pL.scale);
                    ctx.fillStyle = "#0F172A";
                    ctx.strokeStyle = "#FACC15";
                    ctx.lineWidth = Math.max(2, 4 * pL.scale);
                    drawRoundedRect(ctx, tL.sx, tL.sy - bh / 2, bw, bh, Math.max(6, 12 * pL.scale));
                    ctx.fill();
                    ctx.stroke();
                    ctx.fillStyle = "#FDE047";
                    ctx.font = "900 " + Math.max(11, Math.floor(28 * pL.scale)) + "px system-ui, sans-serif";
                    ctx.textAlign = "center";
                    ctx.textBaseline = "middle";
                    ctx.fillText("★  SUCCESSFUL LIFE  ★", (tL.sx + tR.sx) / 2, tL.sy);
                  },
                });
              }
            }

            drawQueue.sort((a, b) => b.z - a.z);
            for (const item of drawQueue) item.drawFn();

            // Rear 3D Player Bike / Car at z = 0
            const pPlayer = project3D(playerWorldX, 0, 0, camX, shakeX);
            const blinkHide = eng.invuln > 0 && Math.floor(eng.time * 16) % 2 === 0;
            const jumpLift =
              eng.jumpTimer > 0
                ? Math.sin((1 - eng.jumpTimer / eng.jumpDur) * Math.PI) * JUMP_HEIGHT
                : 0;
            if (!blinkHide) {
              if (eng.stage === "kid") {
                draw3DPlayerBikeRear(ctx, pPlayer.sx, pPlayer.sy - 6, rider, eng.upgrades, eng.time, jumpLift);
              } else if (eng.stage === "yacht") {
                const yt = eng.yachtT;
                const k = Math.max(0, Math.min(1, (yt - 3.4) / 1.8));
                const bob = yt > 3.4 ? Math.sin(eng.time * 2.2) * 3 * k : 0;
                const roll = yt > 5.4 ? Math.max(-0.07, Math.min(0.07, (laneCenter(eng.lane) - eng.playerX) * 0.0016)) : 0;
                if (k < 1) {
                  ctx.save();
                  ctx.globalAlpha = 1 - k;
                  drawAdultSuvRear(ctx, pPlayer.sx, pPlayer.sy - 8 - k * 70, eng.upgrades, 0);
                  ctx.restore();
                }
                if (k > 0) {
                  if (jumpLift > 0) fillEll(ctx, pPlayer.sx, pPlayer.sy + 6, 90 - jumpLift * 0.4, 14, "rgba(255,255,255,0.45)");
                  draw3DYachtRear(ctx, pPlayer.sx, pPlayer.sy - 6 + (1 - k) * 50 - jumpLift, eng.time, k, bob, roll);
                }
                if (yt > 3.3 && yt < 5.6) {
                  const q = (yt - 3.3) / 2.3;
                  ctx.save();
                  ctx.strokeStyle = "rgba(253,230,138," + (1 - q).toFixed(2) + ")";
                  ctx.lineWidth = Math.max(2, 10 * (1 - q));
                  ctx.beginPath();
                  ctx.arc(pPlayer.sx, pPlayer.sy - 70, 40 + q * 220, 0, Math.PI * 2);
                  ctx.stroke();
                  for (let s = 0; s < 18; s++) {
                    const a = (s / 18) * Math.PI * 2 + q;
                    const rr = 30 + q * 190 * (0.6 + 0.4 * hash01(s + 3));
                    ctx.fillStyle = "rgba(255,248,214," + (1 - q).toFixed(2) + ")";
                    ctx.fillRect(pPlayer.sx + Math.cos(a) * rr - 3, pPlayer.sy - 70 + Math.sin(a) * rr * 0.8 - 3, 6, 6);
                  }
                  ctx.restore();
                }
              } else {
                drawStageVehicleRear(ctx, eng.stage, pPlayer.sx, pPlayer.sy - 8, rider.car, eng.upgrades, jumpLift);
              }
            }

            drawFamilyChaseGroup(ctx, eng, playerWorldX, camX, shakeX);

            if (eng.transformTimer > 0) {
              const prog = 1 - eng.transformTimer / 1.4;
              const rad = 30 + prog * 150;
              ctx.strokeStyle = "rgba(56, 224, 255, " + (1 - prog) + ")";
              ctx.lineWidth = Math.max(2, 12 * (1 - prog));
              ctx.beginPath();
              ctx.arc(pPlayer.sx, pPlayer.sy - 55, rad, 0, Math.PI * 2);
              ctx.stroke();
            }
          }

          if (eng.drivewayPhase === "loopback") {
            drawLoopBackOverlay(
              ctx,
              1 - eng.drivewayPause / LOOPBACK_DURATION,
              eng.drivewayPoints,
              eng.time,
              eng.drivewayLoopKind === "endless",
              ENDLESS_TITLES[eng.drivewayStoreName] ?? "ENDLESS LOSING PATH"
            );
          }

          // Health problems: pulsing red vignette + warning
          if (eng.stage === "adult" && !eng.losing && eng.health < 30 && phaseRef.current === "playing") {
            const pu = 0.5 + 0.5 * Math.sin(eng.time * 5);
            const vg = ctx.createRadialGradient(CW / 2, CH / 2, 360, CW / 2, CH / 2, 760);
            vg.addColorStop(0, "rgba(220,38,38,0)");
            vg.addColorStop(1, "rgba(220,38,38," + (0.22 + 0.28 * pu).toFixed(2) + ")");
            ctx.fillStyle = vg;
            ctx.fillRect(0, 0, CW, CH);
            ctx.save();
            ctx.globalAlpha = 0.65 + 0.35 * pu;
            ctx.fillStyle = "#FF5C6C";
            ctx.font = "900 20px system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("⚠ HEALTH WARNING — Visit Wellness/Golf! ⚠", CW / 2, 205, 680);
            ctx.restore();
          }

          // Floating pop-up texts (shared across both cameras)
          for (const fl of eng.floats) {
            const alpha = Math.max(0, fl.life / fl.maxLife);
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.font = "900 28px system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.fillStyle = "#0F172A";
            ctx.fillText(fl.text, fl.x + 2, fl.y + 332, 680);
            ctx.fillStyle = fl.color;
            ctx.fillText(fl.text, fl.x, fl.y + 330, 680);
            ctx.restore();
          }

          if (phaseRef.current === "playing" && eng.drivewayPhase === "none" && eng.stageResetTimer <= 0) {
            // "PULL IN" prompt whenever a store is in the pull-in zone and you are on the outer lane
            const pullSide: "left" | "right" | null = eng.lane === 0 ? "left" : eng.lane === 3 ? "right" : null;
            const pullStore = pullSide ? findPullInStore(eng, pullSide) : undefined;
            if (pullStore && !pullStore.visited && !pullStore.def.conquered) {
              const pulse = 0.65 + 0.35 * Math.sin(eng.time * 9);
              ctx.save();
              ctx.globalAlpha = pulse;
              ctx.fillStyle = "rgba(15,23,42,0.85)";
              ctx.strokeStyle = "#FDE047";
              ctx.lineWidth = 3;
              const bx = pullSide === "left" ? 14 : CW - 14 - 190;
              drawRoundedRect(ctx, bx, 760, 190, 50, 14);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = "#FDE047";
              ctx.font = "900 22px system-ui, sans-serif";
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              ctx.fillText(pullSide === "left" ? "◄ PULL IN" : "PULL IN ►", bx + 95, 785);
              ctx.restore();
            }
          }

          if (eng.losing && phaseRef.current === "playing") {
            ctx.save();
            ctx.globalAlpha = 0.6 + 0.4 * Math.sin(eng.time * 5);
            ctx.fillStyle = "#FF4D6D";
            ctx.font = "900 20px system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("▼ " + eng.losingTitle + " • NO FINISH LINE ▼", CW / 2, 205, 680);
            ctx.restore();
          }

          if (phaseRef.current === "playing" && isLowLifePoints(eng.stage, eng.lifePoints)) {
            const pu = 0.5 + 0.5 * Math.sin(eng.time * 6);
            ctx.save();
            ctx.globalAlpha = 0.7 + 0.3 * pu;
            ctx.fillStyle = "#FB7185";
            ctx.font = "900 18px system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(LOW_LIFE_CALLOUT, CW / 2, 188, 680);
            ctx.restore();
          }

          if (phaseRef.current === "playing" && eng.familyCaught) {
            ctx.save();
            ctx.fillStyle = "#F9A8D4";
            ctx.font = "900 18px system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(FAMILY_CAUGHT_CALLOUT, CW / 2, 168, 690);
            ctx.restore();
          }

          if (phaseRef.current === "playing" && eng.lifeGateHold) {
            ctx.save();
            ctx.fillStyle = "#FDE047";
            ctx.font = "900 16px system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(lifeGateMessage(eng.stage), CW / 2, 268, 690);
            ctx.restore();
          }

          // Top status banner inside canvas
          if (eng.bannerTimer > 0 && phaseRef.current === "playing" && !eng.outcomeCard) {
            ctx.save();
            ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
            ctx.strokeStyle = eng.bannerColor;
            ctx.lineWidth = 2.5;
            drawRoundedRect(ctx, CW / 2 - 335, 214, 670, 46, 14);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = eng.bannerColor;
            ctx.font = "800 17px system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(eng.bannerText, CW / 2, 237, 640);
            ctx.restore();
          }

          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [syncHudNow]);

  const containerStyle: CSSProperties = {
    background: theme.bg.base,
    color: theme.text.primary,
    minHeight: "100%",
    padding: "8px 10px 12px",
    fontFamily: "system-ui, -apple-system, sans-serif",
  };

  const innerStyle: CSSProperties = {
    maxWidth: 460,
    width: "100%",
    margin: "0 auto",
    display: "flex",
    flexDirection: "column",
    gap: 10,
  };

  const cardStyle: CSSProperties = {
    background: theme.bg.subtle,
    border: "1px solid " + theme.border.default,
    borderRadius: 14,
    padding: "14px 16px",
  };

  const btnBase: CSSProperties = {
    borderRadius: 10,
    padding: "10px 14px",
    fontWeight: 700,
    fontSize: 13.5,
    cursor: "pointer",
    border: "1px solid " + theme.border.default,
    background: theme.fill.secondary,
    color: theme.text.primary,
  };

  const btnPrimary: CSSProperties = {
    ...btnBase,
    background: theme.fill.primary,
    color: theme.text.onPrimary,
    border: "1px solid " + theme.fill.primary,
  };

  const activeUpgradesList: string[] = [];
  if (hud.upgrades.shockTires) activeUpgradesList.push(hud.stage === "kid" ? "Shock Tires" : "Sport Suspension");
  if (hud.upgrades.turboSteer) activeUpgradesList.push(hud.stage === "kid" ? "Turbo Steering" : "Nitro Handling");
  if (hud.upgrades.bumperGuard) activeUpgradesList.push(hud.stage === "kid" ? "Bumper Guard" : "Reinforced Frame");

  return (
    <div style={containerStyle}>
      <div style={innerStyle}>
        <div style={{ textAlign: "center" }}>
          <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>Stay In Your Lane</h1>
          <p style={{ margin: "2px 0 0", fontSize: 12.5, color: theme.text.secondary }}>
            A Map Organization highway game. Stay on the road and pull into the right driveways.
          </p>
        </div>

        <div
          style={{
            position: "relative",
            aspectRatio: "9 / 16",
            borderRadius: 18,
            overflow: "hidden",
            border: "1px solid " + theme.border.strong,
            background: "#111827",
            height: "min(calc(100dvh - 168px), 780px)",
            width: "auto",
            maxWidth: "100%",
            margin: "0 auto",
            touchAction: controlMode === "touch" ? "none" : "manipulation",
          }}
          data-control-mode={controlMode}
        >
          <canvas
            ref={canvasRef}
            width={720}
            height={1280}
            style={{
              display: "block",
              width: "100%",
              height: "100%",
              touchAction: controlMode === "touch" ? "none" : "manipulation",
            }}
          />

          {phase !== "select" && (
            <div
              style={{
                position: "absolute",
                top: 8,
                left: 8,
                right: 8,
                background: "rgba(10, 16, 34, 0.74)",
                border: "1px solid rgba(255,255,255,0.18)",
                borderRadius: 12,
                padding: "7px 10px",
                color: "#FFFFFF",
                pointerEvents: "none",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                <span style={{ fontWeight: 800, fontSize: 12.5, color: "#7DE7FF" }}>
                  {tierLabel(hud.stage, hud.carTier)}
                </span>
                <span style={{ fontSize: 12.5, color: hud.lowLife ? "#FB7185" : "#FDE047", fontWeight: 800 }}>
                  {hud.lifeHud}
                </span>
                <span style={{ fontSize: 13, color: "#FB7185", fontWeight: 800 }}>
                  {"♥".repeat(hud.hearts)}
                  {"♡".repeat(Math.max(0, 3 - hud.hearts))}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    unlockGameAudio();
                    setMusicOn((v) => !v);
                  }}
                  style={{
                    pointerEvents: "auto",
                    cursor: "pointer",
                    border: "1px solid rgba(255,255,255,0.28)",
                    background: "rgba(15,23,42,0.7)",
                    color: "#FDE047",
                    borderRadius: 8,
                    padding: "2px 7px",
                    fontSize: 10.5,
                    fontWeight: 800,
                  }}
                >
                  {musicOn ? "Music ON" : "Music OFF"}
                </button>
                <button
                  type="button"
                  data-control-toggle="true"
                  onClick={() => {
                    setControlMode((mode) => {
                      const next = mode === "touch" ? "buttons" : "touch";
                      saveControlMode(next);
                      return next;
                    });
                  }}
                  style={{
                    pointerEvents: "auto",
                    cursor: "pointer",
                    border: "1px solid rgba(255,255,255,0.28)",
                    background: "rgba(15,23,42,0.7)",
                    color: "#A5F3FC",
                    borderRadius: 999,
                    padding: "2px 7px",
                    fontSize: 10.5,
                    fontWeight: 800,
                  }}
                >
                  {controlMode === "touch" ? "Touch" : "Buttons"}
                </button>
              </div>
              {(hud.stage === "adult" || (hud.stage === "yacht" && !hud.intro)) && !hud.losing && (
                <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 4 }}>
                  <span style={{ fontSize: 11, fontWeight: 800, color: hud.health < 30 ? "#FB7185" : "#F9A8D4" }}>❤️ HEALTH</span>
                  <div style={{ flex: 1, height: 8, borderRadius: 99, background: "rgba(255,255,255,0.18)", overflow: "hidden" }}>
                    <div
                      style={{
                        height: "100%",
                        width: hud.health + "%",
                        background: hud.health < 30 ? "#EF4444" : hud.health < 60 ? "#FACC15" : "#4ADE80",
                        transition: "width 0.15s linear",
                      }}
                    />
                  </div>
                  <span style={{ fontSize: 11, fontWeight: 800 }}>{hud.health}%</span>
                </div>
              )}
              {(hud.stage === "adult" || hud.stage === "yacht") && !hud.losing && hud.health < 30 && (
                <div style={{ fontSize: 11, marginTop: 2, fontWeight: 900, color: "#FB7185" }}>
                  {hud.stage === "yacht" ? "⚠ STORM WARNING — points draining • Visit Longevity / Sanctuary!" : "⚠ HEALTH PROBLEMS — points draining • Visit Wellness / Golf!"}
                </div>
              )}
              {hud.stage === "yacht" && hud.bossActive && !hud.losing && (
                <div style={{ marginTop: 4 }}>
                  <div style={{ fontSize: 11, fontWeight: 900, color: "#FDE047" }}>⏳ THE CLOCK OF TIME — FATHER TIME • Grab 3 Golden Orbs</div>
                  <div style={{ display: "flex", gap: 6, marginTop: 2 }}>
                    {["TRUST", "LONGEVITY", "PEACE"].map((n, i) => (
                      <div key={n} style={{ flex: 1, textAlign: "center", fontSize: 10, fontWeight: 900, borderRadius: 8, padding: "2px 0", background: hud.orbs > i ? "#FACC15" : "rgba(255,255,255,0.14)", color: hud.orbs > i ? "#0F172A" : "#CBD5E1" }}>
                        {hud.orbs > i ? "★ " : "☆ "}{n}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 4 }}>
                <span style={{ fontSize: 10.5, fontWeight: 800, color: hud.lowLife ? "#FB7185" : "#FDE047" }}>TO NEXT STAGE</span>
                <div style={{ flex: 1, height: 7, borderRadius: 99, background: "rgba(255,255,255,0.18)", overflow: "hidden" }}>
                  <div
                    style={{
                      height: "100%",
                      width: Math.round(hud.lifeProgress * 100) + "%",
                      background: hud.lowLife ? "#FB7185" : hud.lifeProgress >= 1 ? "#4ADE80" : "#FACC15",
                    }}
                  />
                </div>
              </div>
              {hud.lowLife && (
                <div style={{ fontSize: 11, marginTop: 2, fontWeight: 900, color: "#FB7185" }}>
                  {LOW_LIFE_CALLOUT}
                </div>
              )}
              {hud.lifeGateHold && (
                <div style={{ fontSize: 11, marginTop: 2, fontWeight: 900, color: "#FDE047" }}>
                  {lifeGateMessage(hud.stage)}
                </div>
              )}
              {(hud.kids > 0 || hud.debt) && (
                <div style={{ fontSize: 11, marginTop: 2, fontWeight: 800, color: hud.familyDrain || hud.debt ? "#FB7185" : "#F9A8D4" }}>
                  {hud.familyHud}
                  {hud.debt ? (hud.kids > 0 ? " • " : "") + "Debt Interest" : ""}
                </div>
              )}
              {activeUpgradesList.length > 0 && (
                <div style={{ fontSize: 11, color: "#CBD5E1", marginTop: 2 }}>
                  Upgrades: {activeUpgradesList.join(", ")}
                </div>
              )}
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, color: "#CBD5E1", marginTop: 4 }}>
                <span>
                  {hud.losing
                    ? hud.losingTitle + " • no finish line"
                    : hud.stage === "kid"
                    ? "Road to Fork"
                    : hud.stage === "bridge"
                    ? "Bridge to City"
                    : hud.stage === "teen"
                    ? "Road to the 3-Way Fork"
                    : hud.stage === "ybridge"
                    ? "Young Adulthood Bridge"
                    : hud.stage === "young"
                    ? "Young Adult City • 2-Lane Fork ahead"
                    : hud.stage === "yacht"
                    ? hud.intro
                      ? "Marina Pier → Luxury Yacht"
                      : hud.bossActive
                      ? "FINAL BOSS — FATHER TIME"
                      : "Ocean Retirement & Legacy • Trusts " + hud.trusts
                    : "Coastal Boulevard • " + hud.rank + " • Crossroads ahead"}
                </span>
                <span>{Math.round(hud.progress * 100)}%</span>
              </div>
              <div style={{ height: 6, borderRadius: 99, background: "rgba(255,255,255,0.18)", overflow: "hidden", marginTop: 2 }}>
                <div
                  style={{
                    height: "100%",
                    width: Math.round(hud.progress * 100) + "%",
                    background: "#FACC15",
                    transition: "width 0.12s linear",
                  }}
                />
              </div>
            </div>
          )}

          {phase === "playing" && touchHintVisible && controlMode === "touch" && !adBusy && (
            <div className="siyl-touch-hint" aria-live="polite">
              {TOUCH_HINT_TEXT}
            </div>
          )}

          {phase === "playing" && hud.stageBannerTimer > 0 && !adBusy && !hud.outcomeCard && (
            <div className="siyl-stage-banner" aria-live="polite">
              <div className="siyl-stage-banner-text">{hud.stageBannerText}</div>
            </div>
          )}

          {phase === "playing" && hud.outcomeCard && !adBusy && !hud.countdownActive && !hud.wrongRouteHold && !hud.bankruptHold && (
            <div
              className={"siyl-outcome-card " + (hud.outcomeCard.positive ? "is-good" : "is-bad")}
              role="status"
              aria-live="assertive"
            >
              <div className="siyl-outcome-card-panel">
                <div className="siyl-outcome-header">{hud.outcomeCard.header}</div>
                <div className="siyl-outcome-points">{hud.outcomeCard.pointsLabel}</div>
                <div className="siyl-outcome-store">{hud.outcomeCard.storeName}</div>
                <p className="siyl-outcome-line">{hud.outcomeCard.explanation}</p>
              </div>
            </div>
          )}

          {phase === "playing" && hud.countdownActive && !adBusy && (
            <div className="siyl-countdown" aria-live="assertive">
              {hud.countdownBanner ? <div className="siyl-countdown-banner">{hud.countdownBanner}</div> : null}
              {hud.countdownSubtitle ? <div className="siyl-countdown-subtitle">{hud.countdownSubtitle}</div> : null}
              <div
                key={hud.countdownLabel}
                className={"siyl-countdown-label" + (hud.countdownLabel === "START!" ? " is-start" : "")}
              >
                {hud.countdownLabel}
              </div>
            </div>
          )}

          {phase === "playing" && hud.wrongRouteHold && !adBusy && (
            <div className="siyl-wrong-route-card" role="dialog" aria-labelledby="siyl-wrong-route-title">
              <h2 id="siyl-wrong-route-title">{WRONG_ROUTE_HEADLINE}</h2>
              <p className="siyl-wrong-route-trap">{hud.wrongRouteTrapName}</p>
              <p>{hud.wrongRouteMessage}</p>
            </div>
          )}

          {phase === "playing" && hud.bankruptHold && !adBusy && (
            <div className="siyl-bankrupt-card" role="dialog" aria-labelledby="siyl-bankrupt-title">
              <h2 id="siyl-bankrupt-title">BANKRUPT — BACK TO START!</h2>
              <p>Too many indulgences drained your points</p>
              <p>Back to start in a moment, or choose below.</p>
              {hud.canRescue && (
                <button
                  type="button"
                  onClick={() => void watchSecondChanceAd()}
                  style={{
                    cursor: "pointer",
                    borderRadius: 12,
                    padding: "11px 16px",
                    fontSize: 14,
                    fontWeight: 800,
                    background: "#FACC15",
                    color: "#0F172A",
                    border: "none",
                    maxWidth: 340,
                  }}
                >
                  🎬 Watch Short Ad — Escape &amp; Second Chance
                </button>
              )}
              <button
                type="button"
                onClick={applyBankruptcyReset}
                style={{
                  cursor: "pointer",
                  borderRadius: 12,
                  padding: "11px 20px",
                  fontSize: 15,
                  fontWeight: 800,
                  background: "rgba(255,255,255,0.12)",
                  color: "#FFFFFF",
                  border: "1px solid rgba(255,255,255,0.3)",
                }}
              >
                Back to Start
              </button>
            </div>
          )}

          {phase === "playing" && hud.losing && !adBusy && !hud.countdownActive && !hud.bankruptHold && !hud.wrongRouteHold && (
            <div
              style={{
                position: "absolute",
                left: 10,
                right: 10,
                bottom: 10,
                display: "flex",
                flexDirection: "column",
                gap: 8,
                alignItems: "stretch",
              }}
            >
              {hud.canRescue && (
                <button
                  type="button"
                  onClick={() => void watchSecondChanceAd()}
                  style={{
                    cursor: "pointer",
                    borderRadius: 12,
                    padding: "10px 12px",
                    fontSize: 13,
                    fontWeight: 800,
                    background: "#FACC15",
                    color: "#0F172A",
                    border: "none",
                  }}
                >
                  🎬 Watch Short Ad — Escape &amp; Second Chance
                </button>
              )}
              <button
                type="button"
                onClick={() => startGame(riderId, "kid", true)}
                style={{
                  cursor: "pointer",
                  borderRadius: 10,
                  padding: "6px 10px",
                  fontSize: 11.5,
                  fontWeight: 700,
                  background: "rgba(10, 16, 34, 0.7)",
                  color: "#E2E8F0",
                  border: "1px solid rgba(255,255,255,0.35)",
                  alignSelf: "flex-end",
                }}
              >
                Realize &amp; Restart
              </button>
            </div>
          )}

          {adBusy && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                background: "rgba(8, 12, 24, 0.92)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 10,
                color: "#FFFFFF",
                padding: 20,
                textAlign: "center",
              }}
            >
              <div style={{ fontSize: 13, letterSpacing: 1.4, fontWeight: 800, color: "#7DE7FF" }}>
                {adsAreLive() ? "REWARDED AD" : "DEMO PREVIEW MODE"}
              </div>
              <div style={{ fontSize: 22, fontWeight: 900, color: "#FDE047" }}>
                {adsAreLive() ? "Watch the short ad to escape" : "Simulated rewarded ad"}
              </div>
              <div style={{ fontSize: 42, fontWeight: 900 }}>{adCountdown == null ? "…" : adCountdown}</div>
              <div style={{ fontSize: 13, color: "#CBD5E1", maxWidth: 280, lineHeight: 1.4 }}>
                Optional second chance. After this break you return to the main road with a small Life Points buffer.
              </div>
            </div>
          )}

          {phase === "shop" && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                background: "rgba(10, 18, 34, 0.9)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                padding: 20,
                gap: 14,
                color: "#FFFFFF",
              }}
            >
              <div style={{ fontSize: 26, fontWeight: 900, color: "#FDE047" }}>
                {shopKind === "bike" ? "BIKE SHOP UPGRADES" : "CAR SHOP UPGRADES"}
              </div>
              <div style={{ fontSize: 14, color: "#CBD5E1" }}>
                Available Life Points:{" "}
                <strong style={{ color: "#38E0FF" }}>{hud.lifePoints} pts</strong>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                  gap: 12,
                  width: "100%",
                  maxWidth: 740,
                }}
              >
                <button
                  type="button"
                  disabled={hud.upgrades.shockTires || hud.lifePoints < (shopKind === "bike" ? 40 : 50)}
                  onClick={() => buyUpgrade("shockTires", shopKind === "bike" ? 40 : 50)}
                  style={{
                    cursor: hud.upgrades.shockTires ? "default" : "pointer",
                    borderRadius: 12,
                    padding: 14,
                    background: hud.upgrades.shockTires ? "rgba(16, 185, 129, 0.25)" : "rgba(30, 58, 108, 0.9)",
                    border: "2px solid " + (hud.upgrades.shockTires ? "#10B981" : "#38E0FF"),
                    color: "#FFFFFF",
                    textAlign: "left",
                  }}
                >
                  <div style={{ fontWeight: 800, fontSize: 15 }}>
                    {shopKind === "bike" ? "Shock Tires" : "Sport Suspension"}
                  </div>
                  <div style={{ fontSize: 12, color: "#CBD5E1", marginTop: 4 }}>
                    Roll over potholes without losing momentum.
                  </div>
                  <div style={{ fontWeight: 800, fontSize: 13, color: "#FDE047", marginTop: 8 }}>
                    {hud.upgrades.shockTires ? "OWNED ✓" : (shopKind === "bike" ? "40 pts" : "50 pts")}
                  </div>
                </button>

                <button
                  type="button"
                  disabled={hud.upgrades.turboSteer || hud.lifePoints < (shopKind === "bike" ? 50 : 60)}
                  onClick={() => buyUpgrade("turboSteer", shopKind === "bike" ? 50 : 60)}
                  style={{
                    cursor: hud.upgrades.turboSteer ? "default" : "pointer",
                    borderRadius: 12,
                    padding: 14,
                    background: hud.upgrades.turboSteer ? "rgba(16, 185, 129, 0.25)" : "rgba(30, 58, 108, 0.9)",
                    border: "2px solid " + (hud.upgrades.turboSteer ? "#10B981" : "#FACC15"),
                    color: "#FFFFFF",
                    textAlign: "left",
                  }}
                >
                  <div style={{ fontWeight: 800, fontSize: 15 }}>
                    {shopKind === "bike" ? "Turbo Steering" : "Nitro Handling"}
                  </div>
                  <div style={{ fontSize: 12, color: "#CBD5E1", marginTop: 4 }}>
                    Faster, sharper lane changes to dodge traps.
                  </div>
                  <div style={{ fontWeight: 800, fontSize: 13, color: "#FDE047", marginTop: 8 }}>
                    {hud.upgrades.turboSteer ? "OWNED ✓" : (shopKind === "bike" ? "50 pts" : "60 pts")}
                  </div>
                </button>

                <button
                  type="button"
                  disabled={hud.upgrades.bumperGuard || hud.lifePoints < (shopKind === "bike" ? 60 : 75)}
                  onClick={() => buyUpgrade("bumperGuard", shopKind === "bike" ? 60 : 75)}
                  style={{
                    cursor: hud.upgrades.bumperGuard ? "default" : "pointer",
                    borderRadius: 12,
                    padding: 14,
                    background: hud.upgrades.bumperGuard ? "rgba(16, 185, 129, 0.25)" : "rgba(30, 58, 108, 0.9)",
                    border: "2px solid " + (hud.upgrades.bumperGuard ? "#10B981" : "#A78BFA"),
                    color: "#FFFFFF",
                    textAlign: "left",
                  }}
                >
                  <div style={{ fontWeight: 800, fontSize: 15 }}>
                    {shopKind === "bike" ? "Bumper Guard" : "Reinforced Frame"}
                  </div>
                  <div style={{ fontSize: 12, color: "#CBD5E1", marginTop: 4 }}>
                    Cuts friend-shove &amp; collision penalties in half.
                  </div>
                  <div style={{ fontWeight: 800, fontSize: 13, color: "#FDE047", marginTop: 8 }}>
                    {hud.upgrades.bumperGuard ? "OWNED ✓" : (shopKind === "bike" ? "60 pts" : "75 pts")}
                  </div>
                </button>

                {shopKind === "car" && (
                  <button
                    type="button"
                    disabled={hud.carTier === "supercar" || hud.lifePoints < 100}
                    onClick={() => buyUpgrade("carTier", 100)}
                    style={{
                      cursor: hud.carTier === "supercar" ? "default" : "pointer",
                      borderRadius: 12,
                      padding: 14,
                      background: hud.carTier === "supercar" ? "rgba(16, 185, 129, 0.25)" : "rgba(120, 53, 15, 0.85)",
                      border: "2px solid #FDE047",
                      color: "#FFFFFF",
                      textAlign: "left",
                    }}
                  >
                    <div style={{ fontWeight: 800, fontSize: 15 }}>Upgrade Car Tier</div>
                    <div style={{ fontSize: 12, color: "#CBD5E1", marginTop: 4 }}>
                      Step up: Beater → Street Coupe → Dream Supercar.
                    </div>
                    <div style={{ fontWeight: 800, fontSize: 13, color: "#FDE047", marginTop: 8 }}>
                      {hud.carTier === "supercar" ? "MAX TIER ✓" : "100 pts"}
                    </div>
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={leaveShop}
                style={{
                  cursor: "pointer",
                  borderRadius: 12,
                  padding: "11px 28px",
                  fontSize: 15,
                  fontWeight: 800,
                  background: "#FACC15",
                  color: "#0F172A",
                  border: "none",
                }}
              >
                Back to Highway →
              </button>
            </div>
          )}

          {phase === "select" && (
            <div style={{ position: "absolute", inset: 0, background: "#0B0F1E", overflow: "hidden" }}>
              <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
                <img
                  src={`${import.meta.env.BASE_URL}characters-9x16.png`}
                  alt="Stay In Your Lane original characters: a male rider on a metallic teal BMX, a female rider on a coral and gold BMX, and a neutral rider on a matte black and cyan BMX, in golden-hour city light"
                  style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center 18%", display: "block" }}
                />
              </div>
              <div
                style={{
                  position: "absolute",
                  left: 0,
                  right: 0,
                  bottom: 0,
                  padding: "28px 12px 10px",
                  background:
                    "linear-gradient(to top, rgba(8,10,22,0.97) 0%, rgba(8,10,22,0.9) 60%, rgba(8,10,22,0) 100%)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 9,
                  alignItems: "center",
                }}
              >
                <div style={{ fontSize: 22, fontWeight: 900, letterSpacing: 1.2, color: "#FDE047", textAlign: "center", textShadow: "0 2px 10px rgba(0,0,0,0.7)" }}>
                  STAY IN YOUR LANE
                </div>
                <div style={{ fontSize: 11, color: "#CBD5E1", textAlign: "center" }}>
                  Choose your rider. Off-road = Game Over. Pull into store driveways for Life Points.
                </div>
                <div style={{ fontSize: 11, color: "#FDE047", textAlign: "center", fontWeight: 700 }}>
                  Personal Best: {records.bestLifePoints} Life Points • Highest Stage: {stageName(records.highestStage)}
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8, width: "100%" }}>
                  {RIDERS.map((r) => {
                    const selected = r.id === riderId;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setRiderId(r.id)}
                        style={{
                          cursor: "pointer",
                          borderRadius: 12,
                          padding: "9px 4px",
                          background: selected ? "rgba(30, 58, 108, 0.95)" : "rgba(20, 30, 52, 0.85)",
                          border: selected ? "3px solid " + r.accent : "2px solid rgba(148, 163, 184, 0.4)",
                          color: "#FFFFFF",
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          gap: 2,
                        }}
                      >
                        <span style={{ fontWeight: 900, fontSize: 15, letterSpacing: 1 }}>{r.label.toUpperCase()}</span>
                        <span style={{ fontSize: 10, color: "#CBD5E1", textAlign: "center" }}>{r.bikeName}</span>
                      </button>
                    );
                  })}
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center", width: "100%" }}>
                  <button
                    type="button"
                    onClick={() => startGame(riderId, "kid")}
                    style={{
                      cursor: "pointer",
                      borderRadius: 12,
                      padding: "11px 18px",
                      fontSize: 14,
                      fontWeight: 800,
                      background: "#FACC15",
                      color: "#0F172A",
                      border: "none",
                      flex: "1 1 auto",
                    }}
                  >
                    Start Kid Stage ({riderId.toUpperCase()})
                  </button>
                  <button
                    type="button"
                    onClick={() => startGame(riderId, "bridge")}
                    style={{
                      cursor: "pointer",
                      borderRadius: 12,
                      padding: "11px 14px",
                      fontSize: 13,
                      fontWeight: 700,
                      background: "rgba(56, 189, 248, 0.22)",
                      color: "#E0F2FE",
                      border: "1px solid #38BDF8",
                      flex: "1 1 auto",
                    }}
                  >
                    Jump to Teenage Bridge
                  </button>
                  <button
                    type="button"
                    onClick={() => startGame(riderId, "young")}
                    style={{
                      cursor: "pointer",
                      borderRadius: 12,
                      padding: "11px 14px",
                      fontSize: 13,
                      fontWeight: 700,
                      background: "rgba(244, 114, 182, 0.22)",
                      color: "#FCE7F3",
                      border: "1px solid #F472B6",
                      flex: "1 1 auto",
                    }}
                  >
                    Jump to Young Adult
                  </button>
                </div>
              </div>
            </div>
          )}

          {phase === "gameover" && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                background: "rgba(10, 16, 30, 0.88)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 14,
                color: "#FFFFFF",
                padding: 20,
                overflowY: "auto",
              }}
            >
              {gameOverReason.includes("BROKE!") || gameOverReason.startsWith("ENDLESS") ? (
                <div style={{ textAlign: "center", maxWidth: 360 }}>
                  <div style={{ fontSize: 24, fontWeight: 900, color: "#FB7185" }}>
                    {hud.losing ? hud.losingTitle + " — BROKE!" : "BROKE!"}
                  </div>
                  <div style={{ fontSize: 14.5, color: "#E2E8F0", marginTop: 8, lineHeight: 1.4 }}>
                    {gameOverReason}
                  </div>
                </div>
              ) : (
                <div style={{ fontSize: 24, fontWeight: 900, color: "#FB7185", textAlign: "center" }}>{gameOverReason}</div>
              )}
              <div style={{ fontSize: 15, color: "#CBD5E1", textAlign: "center" }}>
                Final Life Points: <strong style={{ color: "#FACC15" }}>{hud.lifePoints}</strong> •
                Vehicle: <strong>{tierLabel(hud.stage, hud.carTier)}</strong>
                <br />
                Stage Reached: <strong>{stageName(hud.peakStage)}</strong>
              </div>
              {hud.canRescue && !adBusy && (
                <button
                  type="button"
                  onClick={() => void watchSecondChanceAd()}
                  style={{
                    cursor: "pointer",
                    borderRadius: 12,
                    padding: "11px 16px",
                    fontSize: 14,
                    fontWeight: 800,
                    background: "#FACC15",
                    color: "#0F172A",
                    border: "none",
                    maxWidth: 340,
                  }}
                >
                  🎬 Watch Short Ad — Escape &amp; Second Chance
                </button>
              )}
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center" }}>
                <button
                  type="button"
                  onClick={() =>
                    startGame(
                      riderId,
                      hud.losing
                        ? "bridge"
                        : hud.stage === "kid"
                        ? "kid"
                        : hud.stage === "young" || hud.stage === "ybridge"
                        ? "young"
                        : hud.stage === "adult"
                        ? "adult"
                        : hud.stage === "yacht"
                        ? "yacht"
                        : "bridge",
                      true
                    )
                  }
                  style={{
                    cursor: "pointer",
                    borderRadius: 12,
                    padding: "11px 24px",
                    fontSize: 15,
                    fontWeight: 800,
                    background: "#FACC15",
                    color: "#0F172A",
                    border: "none",
                  }}
                >
                  Try Again
                </button>
                <button
                  type="button"
                  onClick={() => startGame(riderId, "kid", true)}
                  style={{
                    cursor: "pointer",
                    borderRadius: 12,
                    padding: "11px 20px",
                    fontSize: 15,
                    fontWeight: 700,
                    background: "rgba(255,255,255,0.12)",
                    color: "#FFFFFF",
                    border: "1px solid rgba(255,255,255,0.3)",
                  }}
                >
                  Restart
                </button>
                <button
                  type="button"
                  onClick={() => void shareCurrentRun()}
                  style={{
                    cursor: "pointer",
                    borderRadius: 12,
                    padding: "11px 20px",
                    fontSize: 15,
                    fontWeight: 800,
                    background: "rgba(56, 189, 248, 0.22)",
                    color: "#E0F2FE",
                    border: "1px solid #38BDF8",
                  }}
                >
                  Share Your Run
                </button>
              </div>
              {shareNote && <div style={{ fontSize: 12.5, color: "#A5F3FC", textAlign: "center" }}>{shareNote}</div>}
            </div>
          )}

          {phase === "victory" && hud.stage === "yacht" && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                background: "linear-gradient(180deg, rgba(40,10,40,0.92), rgba(120,53,15,0.9))",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 10,
                color: "#FFFFFF",
                padding: 18,
              }}
            >
              <div style={{ fontSize: 26, fontWeight: 900, color: "#FDE047", textAlign: "center", lineHeight: 1.15 }}>
                ⚓ STAY IN YOUR LANE — COMPLETE! ⚓
              </div>
              <div style={{ fontSize: 17, fontWeight: 900, color: "#7DE7FF", textAlign: "center" }}>LEGACY SECURED FOREVER!</div>
              <div style={{ width: "100%", maxWidth: 360, borderRadius: 14, background: "rgba(0,0,0,0.35)", border: "1px solid rgba(253,224,71,0.5)", padding: "10px 14px", fontSize: 14, lineHeight: 1.75 }}>
                <div style={{ fontWeight: 900, color: "#FDE047", marginBottom: 2 }}>RUN SCORECARD</div>
                <div>Final Life Points: <strong style={{ color: "#FACC15" }}>{hud.lifePoints}</strong></div>
                <div>Legacy Rank: <strong style={{ color: "#F9A8D4" }}>{legacyRankFor(hud.lifePoints)}</strong></div>
                <div>Trusts Secured: <strong>{hud.trusts}</strong> docks • Golden Orbs <strong>{hud.orbs}/3</strong></div>
                <div>Stage 1→5: <strong style={{ color: "#4ADE80" }}>✓ Kid ✓ Teen ✓ Young ✓ Adult ✓ Ocean</strong> (100%)</div>
                <div>Health: <strong>{hud.health}%</strong>{hud.kids > 0 ? " • Kids: " + hud.kids : ""} • Dodged: <strong>{hud.dodged}</strong></div>
              </div>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center" }}>
                <button
                  type="button"
                  onClick={() => startGame(riderId, "kid")}
                  style={{ cursor: "pointer", borderRadius: 12, padding: "11px 24px", fontSize: 15, fontWeight: 800, background: "#FACC15", color: "#0F172A", border: "none" }}
                >
                  Play Again
                </button>
                <button
                  type="button"
                  onClick={() => void shareCurrentRun()}
                  style={{ cursor: "pointer", borderRadius: 12, padding: "11px 20px", fontSize: 15, fontWeight: 800, background: "rgba(56, 189, 248, 0.22)", color: "#E0F2FE", border: "1px solid #38BDF8" }}
                >
                  Share Your Run
                </button>
                <button
                  type="button"
                  onClick={backToSelect}
                  style={{ cursor: "pointer", borderRadius: 12, padding: "11px 20px", fontSize: 15, fontWeight: 700, background: "rgba(255,255,255,0.12)", color: "#FFFFFF", border: "1px solid rgba(255,255,255,0.3)" }}
                >
                  Character Select
                </button>
              </div>
              {shareNote && <div style={{ fontSize: 12.5, color: "#A5F3FC", textAlign: "center" }}>{shareNote}</div>}
            </div>
          )}

          {phase === "victory" && hud.stage !== "yacht" && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                background: "rgba(10, 18, 34, 0.88)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 14,
                color: "#FFFFFF",
                padding: 20,
              }}
            >
              <div style={{ fontSize: 28, fontWeight: 900, color: "#FDE047", textAlign: "center" }}>
                ★ SUCCESSFUL LIFE — FULL ADULTHOOD ACHIEVED! ★
              </div>
              <div style={{ fontSize: 15, color: "#E2E8F0", textAlign: "center", maxWidth: 340 }}>
                You steered clear of the traps and built a life worth celebrating.
              </div>
              <div style={{ fontSize: 15, color: "#CBD5E1", textAlign: "center", lineHeight: 1.7 }}>
                Life Points: <strong style={{ color: "#FACC15" }}>{hud.lifePoints}</strong>
                <br />
                Vehicle Tier: <strong>{tierLabel(hud.stage, hud.carTier)}</strong>
                <br />
                Stage Reached: <strong>{stageName(hud.stage)}</strong> • Rank: <strong>{hud.rank}</strong>
                {hud.kids > 0 && (
                  <>
                    <br />
                    Kids: <strong>{hud.kids}</strong>
                  </>
                )}

              </div>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center" }}>
                <button
                  type="button"
                  onClick={() => startGame(riderId, "kid")}
                  style={{
                    cursor: "pointer",
                    borderRadius: 12,
                    padding: "11px 24px",
                    fontSize: 15,
                    fontWeight: 800,
                    background: "#FACC15",
                    color: "#0F172A",
                    border: "none",
                  }}
                >
                  Play Again
                </button>
                <button
                  type="button"
                  onClick={() => void shareCurrentRun()}
                  style={{
                    cursor: "pointer",
                    borderRadius: 12,
                    padding: "11px 20px",
                    fontSize: 15,
                    fontWeight: 800,
                    background: "rgba(56, 189, 248, 0.22)",
                    color: "#E0F2FE",
                    border: "1px solid #38BDF8",
                  }}
                >
                  Share Your Run
                </button>
                <button
                  type="button"
                  onClick={backToSelect}
                  style={{
                    cursor: "pointer",
                    borderRadius: 12,
                    padding: "11px 20px",
                    fontSize: 15,
                    fontWeight: 700,
                    background: "rgba(255,255,255,0.12)",
                    color: "#FFFFFF",
                    border: "1px solid rgba(255,255,255,0.3)",
                  }}
                >
                  Character Select
                </button>
              </div>
              {shareNote && <div style={{ fontSize: 12.5, color: "#A5F3FC", textAlign: "center" }}>{shareNote}</div>}
            </div>
          )}
        </div>

        {controlMode === "buttons" && (
          <div data-button-bar="true" style={{ display: "grid", gridTemplateColumns: "1fr 1.15fr 1fr", gap: 8 }}>
            <button
              type="button"
              onClick={() => moveLane(-1)}
              style={{ ...btnBase, padding: "20px 6px", fontSize: 17, fontWeight: 900, borderRadius: 16 }}
            >
              ← LEFT
            </button>
            <button
              type="button"
              onClick={doJump}
              style={{
                ...btnBase,
                padding: "20px 6px",
                fontSize: 17,
                fontWeight: 900,
                borderRadius: 16,
                background: "#FACC15",
                color: "#0F172A",
                border: "1px solid #FACC15",
              }}
            >
              ▲ JUMP
            </button>
            <button
              type="button"
              onClick={() => moveLane(1)}
              style={{ ...btnBase, padding: "20px 6px", fontSize: 17, fontWeight: 900, borderRadius: 16 }}
            >
              RIGHT →
            </button>
          </div>
        )}
        <div style={{ textAlign: "center", fontSize: 11.5, color: theme.text.secondary }}>
          {controlMode === "touch"
            ? "Drag / swipe ← → to steer, swipe ↑ to jump. Tap the left or right side to change lanes."
            : "Keys: A / ← and D / → steer, W / ↑ / Space jump. From the outer lane, press LEFT / RIGHT when you see PULL IN."}
        </div>

        <div style={{ display: "flex", justifyContent: "center" }}>
          <div
            style={{
              display: "inline-flex",
              borderRadius: 99,
              overflow: "hidden",
              border: "1px solid " + theme.border.default,
              background: theme.fill.secondary,
            }}
          >
            {(
              [
                ["slow", "Cruise (Slow)"],
                ["normal", "Normal"],
                ["fast", "Fast"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSpeedMode(id)}
                style={{
                  cursor: "pointer",
                  border: "none",
                  padding: "5px 13px",
                  fontSize: 11.5,
                  fontWeight: 800,
                  background: speedMode === id ? theme.fill.primary : "transparent",
                  color: speedMode === id ? theme.text.onPrimary : theme.text.primary,
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "center", gap: 8 }}>
          <button
            type="button"
            onClick={() => {
              unlockCountdownAudio();
              setSoundOn((v) => !v);
            }}
            style={{ ...btnBase, padding: "6px 12px", fontSize: 12 }}
          >
            {soundOn ? "Sound: ON" : "Sound: OFF"}
          </button>
          <button
            type="button"
            onClick={() => {
              unlockGameAudio();
              setMusicOn((v) => !v);
            }}
            style={{ ...btnBase, padding: "6px 12px", fontSize: 12 }}
          >
            {musicOn ? "Music: ON" : "Music: OFF"}
          </button>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
          <button
            type="button"
            onClick={() => setAutoPlay((v) => !v)}
            style={{ ...(autoPlay ? btnPrimary : btnBase), padding: "8px 11px", fontSize: 12.5 }}
          >
            {autoPlay ? "Auto-Play: ON" : "Watch Demo"}
          </button>
          <button
            type="button"
            onClick={() => startGame(riderId, "bridge")}
            style={{ ...btnBase, padding: "8px 11px", fontSize: 12.5 }}
          >
            Jump to Teenage Bridge
          </button>
          <button
            type="button"
            onClick={startEndless}
            style={{ ...btnBase, padding: "8px 11px", fontSize: 12.5, borderColor: "#FB7185", color: "#FB7185" }}
          >
            Test Endless Highway
          </button>
          <button
            type="button"
            onClick={() => startGame(riderId, "young")}
            style={{ ...btnBase, padding: "8px 11px", fontSize: 12.5, borderColor: "#F472B6", color: "#F472B6" }}
          >
            Jump to Young Adult
          </button>
          <button
            type="button"
            onClick={() => startGame(riderId, "adult")}
            style={{ ...btnBase, padding: "8px 11px", fontSize: 12.5, borderColor: "#FDE047", color: "#FDE047" }}
          >
            Jump to Full Adult
          </button>
          <button
            type="button"
            onClick={() => startGame(riderId, "yacht")}
            style={{ ...btnBase, padding: "8px 11px", fontSize: 12.5, borderColor: "#38E0FF", color: "#38E0FF" }}
          >
            Jump to Ocean Retirement
          </button>
          <button
            type="button"
            onClick={() => startGame(riderId, "kid", true)}
            style={{ ...btnBase, padding: "8px 11px", fontSize: 12.5 }}
          >
            Restart
          </button>
          <button
            type="button"
            onClick={backToSelect}
            style={{ ...btnBase, padding: "8px 11px", fontSize: 12.5 }}
          >
            Change Rider
          </button>
        </div>

        <div
          style={{
            ...cardStyle,
            display: "flex",
            flexWrap: "wrap",
            gap: 12,
            fontSize: 13,
            color: theme.text.secondary,
          }}
        >
          <span>
            <strong style={{ color: theme.text.primary }}>Road Rules:</strong>{" "}
            Off-road = Game Over (except store driveways) • Barricades cost points • Potholes &amp; road people restart the stage • Store lure characters stand beside the entrance and pull you in • Jump clears potholes, cones, barricades &amp; debt cards
          </span>
          <span>
            <strong style={{ color: theme.text.primary }}>Vehicle Tiers:</strong>{" "}
            &lt;100 Starter Beater • 100–249 Street Coupe • 250+ Dream Supercar
          </span>
          <span>
            <strong style={{ color: theme.text.primary }}>Upgrades:</strong>{" "}
            Pull into <strong>BIKE SHOP</strong> (Kid) or <strong>CAR SHOP</strong> (Teen) • Full-Grown Adult: <strong>WELLNESS</strong> &amp; <strong>GOLF</strong> restore Health
          </span>
        </div>
      </div>
    </div>
  );
}
