import { pointsFor, type Scoreline } from "./scoring.ts";

type PointPair = { you: number; rival: number };

function leader({ you, rival }: PointPair) {
  return you === rival ? "level" : you > rival ? "you" : "rival";
}

export function replayFrames(
  results: readonly Scoreline[],
  picks: readonly Scoreline[],
  rivalPicks: readonly Scoreline[],
) {
  let total: PointPair = { you: 0, rival: 0 };
  return results.map((result, index) => {
    const earned = {
      you: pointsFor(picks[index] ?? null, result),
      rival: pointsFor(rivalPicks[index] ?? null, result),
    };
    const previous = leader(total);
    total = { you: total.you + earned.you, rival: total.rival + earned.rival };
    const current = leader(total);
    const change =
      current === previous
        ? "held"
        : current === "level"
          ? "equalized"
          : previous === "level"
            ? "ahead"
            : "overtook";
    return { earned, total, leader: current, change };
  });
}
