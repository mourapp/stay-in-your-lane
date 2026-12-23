export interface ShareRunInput {
  stageReached: string;
  lifePoints: number;
  legacyRank: string;
  outcome: "victory" | "gameover";
}

export function gameUrl(): string {
  if (typeof window === "undefined") return "https://stayinyourlane.themaporg.com";
  return window.location.origin + "/";
}

export function buildShareText(input: ShareRunInput): string {
  const headline =
    input.outcome === "victory"
      ? "I finished Stay In Your Lane and locked in my legacy."
      : "I ran Stay In Your Lane and stayed on the road as far as I could.";
  return [
    headline,
    "Stage Reached: " + input.stageReached,
    "Life Points: " + input.lifePoints,
    "Legacy Rank: " + input.legacyRank,
    "Play: " + gameUrl(),
    "— The Map Organization",
  ].join("\n");
}

export async function shareRun(input: ShareRunInput): Promise<"shared" | "copied" | "failed"> {
  const text = buildShareText(input);
  const url = gameUrl();
  try {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      await navigator.share({
        title: "Stay In Your Lane",
        text,
        url,
      });
      return "shared";
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") return "failed";
  }

  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return "copied";
    }
  } catch {
    // Fall through to the textarea copy path.
  }

  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.left = "-9999px";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok ? "copied" : "failed";
  } catch {
    return "failed";
  }
}
