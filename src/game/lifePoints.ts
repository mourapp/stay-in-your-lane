/** Continuous Life Points drain, recharge targets, and stage-advancement gates. */

import type { StageId } from "./countdown.ts";

export const LOW_LIFE_CALLOUT = "LOW LIFE POINTS — PULL OVER TO RECHARGE!";

export const STAGE_LIFE_TARGETS: Record<StageId, number> = {
  kid: 100,
  bridge: 100,
  teen: 220,
  ybridge: 220,
  young: 400,
  adult: 800,
  yacht: 3600,
};

/** Drain per stage-second while the player is moving forward. Tuned so a no-stop run hits 0 before the stage ends. */
export const STAGE_LIFE_DRAIN: Record<StageId, number> = {
  kid: 6,
  bridge: 3.2,
  teen: 10.5,
  ybridge: 4,
  young: 12,
  adult: 20,
  yacht: 120,
};

export function stageLifeTarget(stage: StageId): number {
  return STAGE_LIFE_TARGETS[stage];
}

export function stageLifeDrain(stage: StageId): number {
  return STAGE_LIFE_DRAIN[stage];
}

export function meetsLifeGate(stage: StageId, lifePoints: number): boolean {
  return lifePoints >= stageLifeTarget(stage);
}

export function lifeGateMessage(stage: StageId): string {
  return "NEED " + stageLifeTarget(stage) + " LIFE POINTS TO ADVANCE — PULL OVER TO CHARGE UP!";
}

export function isLowLifePoints(stage: StageId, lifePoints: number): boolean {
  if (lifePoints <= 0) return false;
  const target = stageLifeTarget(stage);
  return lifePoints <= Math.max(25, Math.round(target * 0.35));
}

export function lifeHudLabel(lifePoints: number, stage: StageId): string {
  return "LIFE POINTS: " + Math.max(0, Math.round(lifePoints)) + " / " + stageLifeTarget(stage);
}

export function lifeProgress(lifePoints: number, stage: StageId): number {
  const target = stageLifeTarget(stage);
  if (target <= 0) return 0;
  return Math.max(0, Math.min(1, lifePoints / target));
}

export function noStopDrainEmptiesStage(stage: StageId, startPoints: number, duration: number): boolean {
  return startPoints - stageLifeDrain(stage) * duration <= 0;
}

const FEED_STOPS = new Set([
  "GAS STATION",
  "FAST FOOD",
  "WELLNESS CLINIC",
  "GOLF CLUB",
  "RETIREMENT SANCTUARY",
  "GROCERY MARKET",
]);

export function isFamilyFeedStop(storeName: string): boolean {
  return FEED_STOPS.has(storeName);
}

export function isRechargeStop(points: number): boolean {
  return points > 0;
}
