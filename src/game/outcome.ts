/** Post-stop Outcome Card copy, timing, and layout for phone-readable point effects. */

export const OUTCOME_PAUSE_SECONDS = 0.85;
export const OUTCOME_CARD_SECONDS = 2.5;
export const OUTCOME_CARD_BACKDROP = "rgba(8, 12, 22, 0.92)";

export type OutcomeKind = "good" | "secret" | "upgrade" | "bad";

export interface OutcomeCard {
  kind: OutcomeKind;
  header: string;
  pointsLabel: string;
  storeName: string;
  explanation: string;
  positive: boolean;
}

const SECRET_REWARD_STOPS = new Set([
  "LIBRARY",
  "BANK",
  "BUSINESS MENTOR",
  "STARTING BUSINESSES",
  "FAMILY TRUST VAULT",
  "LEGACY FOUNDATION",
  "CHARTER CLUB",
]);

const UPGRADE_STOPS = new Set([
  "SCHOOL",
  "TRADE SCHOOL",
  "GYM",
  "GOING BACK TO SCHOOL",
  "CHILDREN IN COLLEGE",
  "WELLNESS CLINIC",
  "ESTATE & LONGEVITY",
  "RETIREMENT SANCTUARY",
  "GOLF CLUB",
]);

const EXPLANATIONS: Record<string, string> = {
  "GAS STATION": "FUELED UP! You recharged Life Points.",
  LIBRARY: "Knowledge paid off with more Life Points.",
  "TOY STORE": "Toys pulled you off course and cost points.",
  "VIDEO GAME STORE": "Games distracted you and cost points.",
  "ENDLESS ARCADE": "The arcade loop stole time and points.",
  "CANDY STORE": "Candy distracted you and cost points.",
  "ICE CREAM SHOP": "A sweet stop pulled you off the road.",
  "FAST FOOD": "NOURISHED! A quick bite recharged Life Points.",
  "GROCERY MARKET": "NOURISHED! Groceries recharged Life Points.",
  SCHOOL: "Staying sharp in school earned points.",
  "NEVER-GROW-UP PLAYLAND": "Playland pulled you into a long loop.",
  GYM: "Training made you stronger and added points.",
  BANK: "Saving money grew your Life Points.",
  "DEAD-END 9-TO-5": "A dead-end job drained a lot of points.",
  "VIP STRIP CLUB": "The VIP trap cost a heavy pile of points.",
  "DRIP SHOP": "Overspending on drip lost Life Points.",
  "NIGHT LOUNGE": "The lounge distracted you and cut points.",
  "MEGA-CHURCH": "Blind dogma pulled you off course.",
  SPORTSBOOK: "The easy-win pitch cost Life Points.",
  "FAST CASH ALLEY": "Fast cash looked easy and cost points.",
  "CLOUT STUDIO": "Chasing clout burned time and points.",
  "GUARANTEED RICHES": "The scam guru took points with a lie.",
  "DRUG CORNER SPOT": "The corner spot was a costly setback.",
  "GOOD NEW JOB": "The no-reward job still cost points.",
  "TRADE SCHOOL": "New skills leveled you up and added points.",
  "CLUB & LIQUOR": "Club night drained a lot of Life Points.",
  "DATING LOUNGE": "The romance trap cost Life Points.",
  "BUSINESS MENTOR": "Mentor tips paid off with more points.",
  "CHARTER CLUB": "The boat yard reward added a big boost.",
  "GOLF CLUB": "Golf restored health and added points.",
  "STARTING BUSINESSES": "Launching a business gained Life Points.",
  "CHILDREN IN COLLEGE": "Investing in college paid off.",
  "GOING BACK TO SCHOOL": "Going back to school added points.",
  "WELLNESS CLINIC": "Wellness restored health and added points.",
  "PENTHOUSE LOUNGE": "The affair scandal cost a heavy penalty.",
  "FORECLOSURE SALE": "Foreclosure hit hard and cut points.",
  "VIP LUXURY LEASE": "Lifestyle inflation burned a lot of points.",
  "FAMILY TRUST VAULT": "Generational wealth locked in more points.",
  "ESTATE & LONGEVITY": "Your estate stayed protected and health rose.",
  "RETIREMENT SANCTUARY": "Peace and restored health added points.",
  "LEGACY FOUNDATION": "The scholarship fund added Life Points.",
  "SCAMMER DOCK": "A bad investment wiped out many points.",
  "PONZI PIER": "The Ponzi scheme was a costly setback.",
  "BIKE SHOP": "You pulled in for a bike upgrade.",
  "CAR SHOP": "You pulled in for a car upgrade.",
};

export function outcomeKindFor(storeName: string, points: number): OutcomeKind {
  if (points < 0) return "bad";
  if (storeName === "BIKE SHOP" || storeName === "CAR SHOP") return "upgrade";
  if (SECRET_REWARD_STOPS.has(storeName) || points >= 150) return "secret";
  if (UPGRADE_STOPS.has(storeName)) return "upgrade";
  return "good";
}

export function outcomeHeader(kind: OutcomeKind): string {
  if (kind === "secret") return "★ SECRET REWARD";
  if (kind === "upgrade") return "⬆ UPGRADE";
  if (kind === "bad") return "✕ BAD CHOICE / SETBACK";
  return "✓ GOOD CHOICE";
}

export function outcomePointsLabel(points: number): string {
  if (points > 0) return "+" + points + " LIFE POINTS";
  if (points < 0) return points + " LIFE POINTS";
  return "0 LIFE POINTS";
}

export function outcomeExplanation(storeName: string, points: number, visitMsg = ""): string {
  const mapped = EXPLANATIONS[storeName];
  if (mapped) return mapped;
  if (points > 0) return "This stop helped your run and added Life Points.";
  if (points < 0) return "This stop was a setback and deducted Life Points.";
  const cleaned = visitMsg.replace(/\s*[•].*$/, "").replace(/\s*[+-]\d+\s*$/, "").trim();
  return cleaned || "You pulled into this stop.";
}

export function buildOutcomeCard(storeName: string, points: number, visitMsg = ""): OutcomeCard {
  const kind = outcomeKindFor(storeName, points);
  return {
    kind,
    header: outcomeHeader(kind),
    pointsLabel: outcomePointsLabel(points),
    storeName,
    explanation: outcomeExplanation(storeName, points, visitMsg),
    positive: points >= 0,
  };
}

export function outcomeCardClearsHudAndControls(cardTopPct: number, cardBottomPct: number): boolean {
  return cardTopPct >= 24 && cardBottomPct <= 78;
}
