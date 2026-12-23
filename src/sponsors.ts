/**
 * Positive storefront sponsors for Stay In Your Lane.
 *
 * Leave `sponsorName` / `tagline` empty to keep the clean unbranded game names.
 * Drop in a real brand by filling those fields — the highway signs, pull-in
 * banners, and visit messages pick them up automatically.
 *
 * Keys match the in-game stop names exactly.
 */

export interface SponsorStop {
  /** Unbranded game name shown when no sponsor is configured. */
  gameName: string;
  /** Optional brand name drawn on the storefront sign. */
  sponsorName?: string;
  /** Optional short line under the sign / in the visit message. */
  tagline?: string;
}

export const POSITIVE_STOP_SPONSORS: Record<string, SponsorStop> = {
  BANK: {
    gameName: "Bank",
    sponsorName: "",
    tagline: "",
  },
  GYM: {
    gameName: "Gym",
    sponsorName: "",
    tagline: "",
  },
  "WELLNESS CLINIC": {
    gameName: "Wellness Clinic",
    sponsorName: "",
    tagline: "",
  },
  "FAMILY TRUST VAULT": {
    gameName: "Family Trust Vault",
    sponsorName: "",
    tagline: "",
  },
  "STARTING BUSINESSES": {
    gameName: "Starting Businesses",
    sponsorName: "",
    tagline: "",
  },
  "GOING BACK TO SCHOOL": {
    gameName: "Going Back to School",
    sponsorName: "",
    tagline: "",
  },
};

export function sponsoredStop(gameStopName: string): SponsorStop | undefined {
  return POSITIVE_STOP_SPONSORS[gameStopName];
}
