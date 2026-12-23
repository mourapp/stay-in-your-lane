/** Stage-crossing banners, sidewalk casts, and ocean scenery placement. */

import type { StageId } from "./countdown.ts";

export const STAGE_CROSSING_SECONDS = 2.5;
export const ROAD_HALF_3D = 300;
export const SIDEWALK_OUTER = ROAD_HALF_3D + 48;
export const DRIVEWAY_CLEAR_Z = 124;
export const ENDLESS_RAMP_CLEAR_Z = 190;
export const ENDLESS_SIDE_HIGHWAY_REACH = 310;
export const ENDLESS_SIDE_HIGHWAY_HALF_Z = 156;
export const STORE_SIGN_FONT_SCALE = 2.25;
export const SIGN_MIN_FONT = 18;
export const SIGN_MAX_FONT = 58;
export const SIGN_DRAW_Z_MAX = 1920;
export const STORE_SPAWN_LEFT_Y = -280;
export const STORE_SPAWN_RIGHT_Y = -390;

/** Side-stop visibility: wider glowing mouths and animated entry chevrons. */
export const SIDE_STOP_APRON_HALF_Z = 138;
export const SIDE_STOP_DRIVE_HALF_Z = 86;
export const SIDE_STOP_CHEVRON_COUNT = 4;
export const SIDE_STOP_GLOW = "#FDE047";
export const SIDE_STOP_CURB = "#FFF7CC";
export const SIDE_STOP_BEACON = "#67E8F9";

export function sideStopChevronPhase(timeMs: number, index: number): number {
  return (Math.sin(timeMs / 180 + index * 0.9) + 1) / 2;
}

export function sideStopMouthIsWide(halfZ: number): boolean {
  return halfZ >= 120;
}

/** Top-down road edges used by lure placement and driveway clearance. */
export const ROAD_X0 = 240;
export const ROAD_W = 480;
export const OUTER_LANE_LEFT_X = ROAD_X0 + ROAD_W / 8;
export const OUTER_LANE_RIGHT_X = ROAD_X0 + ROAD_W - ROAD_W / 8;
export const STORE_ENTRY_CLEAR_Y = 128;
export const ENTRANCE_LURE_Y_OFFSET = -54;
export const ENTRANCE_LURE_CONTACT_DX = 64;
export const ENTRANCE_LURE_CONTACT_DY = 72;

/** Sidewalk / curb / dock-edge x, clear of the outer pull-in lane and driveway mouth. */
export function entranceLureX(side: "left" | "right"): number {
  return side === "left" ? ROAD_X0 - 22 : ROAD_X0 + ROAD_W + 22;
}

export function entranceLureY(storeY: number): number {
  return storeY + ENTRANCE_LURE_Y_OFFSET;
}

export function entranceLureClearsDriveway(side: "left" | "right"): boolean {
  const lureX = entranceLureX(side);
  const laneX = side === "left" ? OUTER_LANE_LEFT_X : OUTER_LANE_RIGHT_X;
  const mouthX = side === "left" ? ROAD_X0 : ROAD_X0 + ROAD_W;
  return Math.abs(lureX - laneX) > 70 && Math.abs(lureX - mouthX) >= 18 && (side === "left" ? lureX < ROAD_X0 : lureX > ROAD_X0 + ROAD_W);
}

export function lureContactEntersStore(dx: number, dy: number): boolean {
  return dx < ENTRANCE_LURE_CONTACT_DX && dy < ENTRANCE_LURE_CONTACT_DY;
}

/** Road hazards stay out of the outer-lane approach to a store, dock, or side highway. */
export function storeEntryBlocksHazard(
  stores: readonly { side: "left" | "right"; y: number }[],
  lane: number,
  hazardY: number,
): boolean {
  return stores.some((st) => {
    if (Math.abs(st.y - hazardY) >= STORE_ENTRY_CLEAR_Y) return false;
    return st.side === "left" ? lane === 0 : lane === 3;
  });
}

export function entranceLureRestartsStage(): boolean {
  return false;
}

export function luminousSignFontSize(scale: number): number {
  return Math.max(SIGN_MIN_FONT, Math.min(SIGN_MAX_FONT, Math.floor(26 * STORE_SIGN_FONT_SCALE * Math.max(scale, 0.2))));
}

export function luminousSignSize(scale: number, label: string): { w: number; h: number; font: number } {
  const font = luminousSignFontSize(scale);
  const w = Math.max(font * 4.4, Math.min(320, label.length * font * 0.62 + 28));
  const h = Math.max(40, Math.round(font * 1.85));
  return { w, h, font };
}

export const STAGE_CROSSING_BANNERS = {
  teen: "YOU CROSSED INTO TEENAGE YEARS!",
  young: "YOU CROSSED INTO YOUNG ADULTHOOD!",
  adult: "YOU CROSSED INTO FULL-GROWN ADULTHOOD!",
  yacht: "YOU CROSSED INTO RETIREMENT & LEGACY!",
} as const;

export function stageCrossingBanner(stage: StageId): string | null {
  if (stage === "teen") return STAGE_CROSSING_BANNERS.teen;
  if (stage === "young") return STAGE_CROSSING_BANNERS.young;
  if (stage === "adult") return STAGE_CROSSING_BANNERS.adult;
  if (stage === "yacht") return STAGE_CROSSING_BANNERS.yacht;
  return null;
}

export function sidewalkWorldX(side: -1 | 1, laneOffset = 22): number {
  return side * (ROAD_HALF_3D + laneOffset);
}

export function isSidewalkWorldX(worldX: number): boolean {
  const ax = Math.abs(worldX);
  return ax > ROAD_HALF_3D + 8 && ax < SIDEWALK_OUTER - 4;
}

export function drivewayBlocksPedestrian(pedZ: number, storeZ: number): boolean {
  return Math.abs(pedZ - storeZ) < DRIVEWAY_CLEAR_Z;
}

export function sidewalkCastForStage(stage: StageId): readonly string[] {
  if (stage === "kid") {
    return ["backpack", "balloon", "skater", "family", "dogwalker", "student", "toykid", "candykid"];
  }
  if (stage === "teen") {
    return ["hoodie", "skater", "partycrew", "peercrowd", "jogger", "gamer", "clout", "flexer"];
  }
  if (stage === "young") {
    return ["commuter", "banker", "chef", "trainer", "escort", "dealer", "gas", "shopper"];
  }
  if (stage === "adult") {
    return ["coastwalker", "exec", "golfer", "jogger", "escort", "dealer", "captain", "doctor"];
  }
  return [];
}

export function oceanCastLooks(): readonly string[] {
  return ["lovegirl", "vip", "gamer", "dealer", "robber", "babymama", "clout", "scammer", "bettor", "flexer"];
}

export function oceanSceneryWorldX(index: number): number {
  if (index % 5 === 4) {
    const divider = [-150, 0, 150][index % 3];
    return divider;
  }
  const side = index % 2 === 0 ? -1 : 1;
  const band = 420 + (index % 5) * 90;
  return side * band;
}

export function isEndlessHighwayStage(stage: StageId): boolean {
  return stage === "kid" || stage === "teen" || stage === "young" || stage === "adult" || stage === "yacht";
}

export function isEndlessHighwayEntrance(stage: StageId, loopBack: boolean | undefined): boolean {
  return !!loopBack && isEndlessHighwayStage(stage);
}

export function endlessSideHighwayOuterX(side: -1 | 1): number {
  return side * (ROAD_HALF_3D + ENDLESS_SIDE_HIGHWAY_REACH);
}

export function isOceanSceneryWorldX(worldX: number): boolean {
  const ax = Math.abs(worldX);
  if (ax > ROAD_HALF_3D + 70) return true;
  return ax === 0 || ax === 150;
}
