/** Escape ramps that let a player leave the Endless Losing Highway before the 45s lesson. */

import type { StageId } from "./countdown.ts";

export const ESCAPE_CALLOUT = "GOOD CHOICE! BACK IN YOUR LANE!";

export const ESCAPE_SIGN_NAMES = [
  "BACK TO MAIN HIGHWAY",
  "BETTER CHOICE EXIT",
  "RETURN TO YOUR LANE",
] as const;

export type EscapeSignName = (typeof ESCAPE_SIGN_NAMES)[number];

export function escapeSignName(index: number, stage: StageId): string {
  const name = ESCAPE_SIGN_NAMES[Math.abs(index) % ESCAPE_SIGN_NAMES.length];
  if (stage === "yacht" && name === "BACK TO MAIN HIGHWAY") return "BACK TO MAIN CHANNEL";
  return name;
}

export function isEscapeSignName(name: string): boolean {
  return (
    name === "BACK TO MAIN CHANNEL" ||
    (ESCAPE_SIGN_NAMES as readonly string[]).includes(name)
  );
}

export function shouldSpawnEscapeRamp(losing: boolean, spawnIndex: number): boolean {
  return losing && spawnIndex >= 0;
}
