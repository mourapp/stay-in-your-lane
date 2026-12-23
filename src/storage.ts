export type StageId = "kid" | "bridge" | "teen" | "ybridge" | "young" | "adult" | "yacht";

const BEST_POINTS_KEY = "stayinyourlane.bestLifePoints";
const HIGHEST_STAGE_KEY = "stayinyourlane.highestStage";

const STAGE_ORDER: readonly StageId[] = ["kid", "bridge", "teen", "ybridge", "young", "adult", "yacht"];

export interface RunRecords {
  bestLifePoints: number;
  highestStage: StageId;
}

export function stageRank(stage: StageId): number {
  const idx = STAGE_ORDER.indexOf(stage);
  return idx < 0 ? 0 : idx;
}

export function stageLabel(stage: StageId): string {
  switch (stage) {
    case "kid":
      return "Adolescent Highway";
    case "bridge":
      return "Teenage Suspension Bridge";
    case "teen":
      return "Teenage City";
    case "ybridge":
      return "Young Adulthood Bridge";
    case "young":
      return "Young Adult City";
    case "adult":
      return "Full-Grown Adult";
    case "yacht":
      return "Ocean Retirement";
  }
}

function readNumber(key: string, fallback: number): number {
  try {
    const raw = localStorage.getItem(key);
    if (raw == null) return fallback;
    const n = Number(raw);
    return Number.isFinite(n) ? n : fallback;
  } catch {
    return fallback;
  }
}

function readStage(key: string, fallback: StageId): StageId {
  try {
    const raw = localStorage.getItem(key);
    if (raw && (STAGE_ORDER as readonly string[]).includes(raw)) return raw as StageId;
    return fallback;
  } catch {
    return fallback;
  }
}

export function loadRecords(): RunRecords {
  return {
    bestLifePoints: Math.max(0, Math.floor(readNumber(BEST_POINTS_KEY, 0))),
    highestStage: readStage(HIGHEST_STAGE_KEY, "kid"),
  };
}

export function recordRun(lifePoints: number, stage: StageId): RunRecords {
  const current = loadRecords();
  const next: RunRecords = {
    bestLifePoints: Math.max(current.bestLifePoints, Math.max(0, Math.floor(lifePoints))),
    highestStage: stageRank(stage) >= stageRank(current.highestStage) ? stage : current.highestStage,
  };
  try {
    localStorage.setItem(BEST_POINTS_KEY, String(next.bestLifePoints));
    localStorage.setItem(HIGHEST_STAGE_KEY, next.highestStage);
  } catch {
    // Private mode / blocked storage: keep playing without persistence.
  }
  return next;
}
