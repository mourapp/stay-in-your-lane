/** Mother and children chase the player once the family has started. */

export const FAMILY_CAUGHT_CALLOUT = "FAMILY CAUGHT UP! FEED THEM OR GET AWAY!";
export const FAMILY_START_GAP = 240;
export const FAMILY_CATCH_GAP = 72;
export const FAMILY_ESCAPE_GAP = 188;

export function familyGroupSize(kidsCount: number): { mother: number; children: number } {
  const children = Math.max(0, Math.min(6, Math.floor(kidsCount)));
  return { mother: children > 0 ? 1 : 0, children };
}

export function familyDrainPerSecond(kidsCount: number): number {
  if (kidsCount <= 0) return 0;
  return 3.2 + 2.8 * kidsCount;
}

export function familyCatchClosesGap(input: {
  gap: number;
  moving: boolean;
  lingering: boolean;
  dt: number;
}): number {
  const closing = input.lingering || !input.moving ? 96 : 28;
  const opening = input.moving && !input.lingering ? 54 : 0;
  return Math.max(36, input.gap + (closing - opening) * input.dt);
}

export function familyHasCaughtUp(gap: number): boolean {
  return gap <= FAMILY_CATCH_GAP;
}

export function familyHasEscaped(gap: number, moving: boolean, lingering: boolean): boolean {
  return moving && !lingering && gap >= FAMILY_ESCAPE_GAP;
}

export function familyHudLabel(kidsCount: number, gap: number, caught: boolean): string {
  if (kidsCount <= 0) return "";
  if (caught) return "FAMILY CAUGHT UP • " + kidsCount + (kidsCount === 1 ? " CHILD" : " CHILDREN");
  const meters = Math.max(1, Math.round(gap / 8));
  return "FAMILY " + meters + "m BACK • " + kidsCount + (kidsCount === 1 ? " CHILD" : " CHILDREN");
}
