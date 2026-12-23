/** 3 → 2 → 1 → START! timing and Endless Highway reset rules. */

export const COUNTDOWN_BEAT_SECONDS = 0.65;
export const COUNTDOWN_LABELS = ["3", "2", "1", "START!"] as const;
export const COUNTDOWN_TOTAL_SECONDS = COUNTDOWN_BEAT_SECONDS * COUNTDOWN_LABELS.length;

/** Hidden Endless Losing Highway auto-reset. Kept off the HUD so the trap stays covert. */
export const ENDLESS_RESET_SECONDS = 45;

export const MISTAKE_BANNER = "MISTAKE — BACK TO START!";
export const ENDLESS_RESET_BANNER = "ENDLESS HIGHWAY — BACK TO START!";
export const BANKRUPT_BANNER = "BANKRUPT — BACK TO START!";
export const BANKRUPT_SUBTITLE = "Too many indulgences drained your points";
export const BANKRUPT_CARD_SECONDS = 2.8;

export const WRONG_ROUTE_SECONDS = 2.8;
export const WRONG_ROUTE_HEADLINE = "YOU CHOSE THE WRONG ROUTE";
export const WRONG_ROUTE_ROAD_MESSAGE =
  "This road is never-ending and leads nowhere — this is a bad choice in life.";
export const WRONG_ROUTE_OCEAN_MESSAGE =
  "This route is never-ending and leads nowhere — this is a bad choice in life.";

export function wrongRouteMessage(stage: StageId): string {
  return stage === "yacht" ? WRONG_ROUTE_OCEAN_MESSAGE : WRONG_ROUTE_ROAD_MESSAGE;
}

export type StageId = "kid" | "bridge" | "teen" | "ybridge" | "young" | "adult" | "yacht";

export type CountdownLabel = (typeof COUNTDOWN_LABELS)[number];

export function countdownBeatIndex(elapsedSeconds: number): number {
  if (elapsedSeconds < 0) return 0;
  return Math.min(COUNTDOWN_LABELS.length - 1, Math.floor(elapsedSeconds / COUNTDOWN_BEAT_SECONDS));
}

export function countdownLabelAt(elapsedSeconds: number): CountdownLabel {
  return COUNTDOWN_LABELS[countdownBeatIndex(elapsedSeconds)];
}

export function countdownFinished(elapsedSeconds: number): boolean {
  return elapsedSeconds >= COUNTDOWN_TOTAL_SECONDS;
}

export function shouldResetEndlessHighway(elapsedSeconds: number, lifePoints: number): boolean {
  return elapsedSeconds >= ENDLESS_RESET_SECONDS && lifePoints > 0;
}

export function shouldDeclareBankruptcy(lifePoints: number): boolean {
  return lifePoints <= 0;
}

export function stageStartingPoints(stage: StageId): number {
  if (stage === "kid") return 100;
  if (stage === "young") return 320;
  if (stage === "adult") return 620;
  if (stage === "yacht") return 3200;
  return 180;
}

export function bankruptcyResetPlan(lifePoints: number): {
  banner: string;
  subtitle: string;
  countdown: readonly CountdownLabel[];
} | null {
  if (!shouldDeclareBankruptcy(lifePoints)) return null;
  return {
    banner: BANKRUPT_BANNER,
    subtitle: BANKRUPT_SUBTITLE,
    countdown: COUNTDOWN_LABELS,
  };
}

export { playCountdownChime as playCountdownBeep, unlockGameAudio as unlockCountdownAudio } from "./audio.ts";
