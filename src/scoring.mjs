/** Validate the goal totals accepted by the prediction game. */
export function scoreline(home, away) {
  if (![home, away].every((goals) => Number.isInteger(goals) && goals >= 0 && goals <= 99)) {
    throw new RangeError('Goals must be integers from 0 to 99');
  }
  return { home, away };
}

export function pointsFor(pick, result) {
  if (pick == null || result == null) return 0;
  const prediction = scoreline(pick.home, pick.away);
  const final = scoreline(result.home, result.away);
  if (prediction.home === final.home && prediction.away === final.away) return 3;
  return Math.sign(prediction.home - prediction.away) === Math.sign(final.home - final.away)
    ? 1
    : 0;
}
