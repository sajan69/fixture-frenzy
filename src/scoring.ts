export type Scoreline = { home: number; away: number };
/** Validate the goal totals accepted by the prediction game. */
export function scoreline(home: unknown, away: unknown) {
  if (
    ![home, away].every(
      (goals) =>
        typeof goals === "number" &&
        Number.isInteger(goals) &&
        goals >= 0 &&
        goals <= 99,
    )
  ) {
    throw new RangeError("Goals must be integers from 0 to 99");
  }
  return { home: home as number, away: away as number };
}

export function pointsFor(pick: Scoreline | null, result: Scoreline | null) {
  if (pick == null || result == null) return 0;
  const prediction = scoreline(pick.home, pick.away);
  const final = scoreline(result.home, result.away);
  if (prediction.home === final.home && prediction.away === final.away)
    return 3;
  return Math.sign(prediction.home - prediction.away) ===
    Math.sign(final.home - final.away)
    ? 1
    : 0;
}
