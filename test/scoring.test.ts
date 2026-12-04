import assert from "node:assert/strict";
import test from "node:test";
import { pointsFor, scoreline } from "../src/scoring.ts";

test("all score pairs up to five goals use the published points rules", () => {
  const scores = Array.from({ length: 36 }, (_, i) =>
    scoreline(i % 6, Math.floor(i / 6)),
  );
  const outcome = ({ home, away }: { home: number; away: number }) =>
    home === away ? "draw" : home > away ? "home" : "away";
  for (const pick of scores) {
    for (const result of scores) {
      const exact = pick.home === result.home && pick.away === result.away;
      assert.equal(
        pointsFor(pick, result),
        exact ? 3 : Number(outcome(pick) === outcome(result)),
      );
    }
  }
});

test("unplayed matches and absent picks earn zero", () => {
  assert.equal(pointsFor(scoreline(0, 0), null), 0);
  assert.equal(pointsFor(null, scoreline(0, 0)), 0);
});

test("invalid goal counts are refused", () => {
  for (const value of [-1, 100, 0.5, NaN, Infinity, "1", null]) {
    assert.throws(() => scoreline(value, 0), RangeError);
    assert.throws(() => scoreline(0, value), RangeError);
  }
});
