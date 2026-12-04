import assert from "node:assert/strict";
import test from "node:test";
import { replayFrames } from "../src/replay.ts";
import { scoreline } from "../src/scoring.ts";

test("replay tracks an overtake, equalizer and final held lead without mutating earlier totals", () => {
  const result = scoreline(2, 1);
  const miss = scoreline(0, 0);
  const outcome = scoreline(1, 0);
  const frames = replayFrames(
    [result, result, result, result, result],
    [outcome, result, miss, result, outcome],
    [result, miss, outcome, miss, outcome],
  );
  assert.deepEqual(
    frames.map(({ change }) => change),
    ["ahead", "overtook", "equalized", "ahead", "held"],
  );
  assert.deepEqual(
    frames.map(({ total }) => total),
    [
      { you: 1, rival: 3 },
      { you: 4, rival: 3 },
      { you: 4, rival: 4 },
      { you: 7, rival: 4 },
      { you: 8, rival: 5 },
    ],
  );
  assert.deepEqual(frames[1].earned, { you: 3, rival: 0 });
});

test("empty results and absent picks do not invent points", () => {
  assert.deepEqual(replayFrames([], [], []), []);
  assert.deepEqual(replayFrames([scoreline(0, 0)], [], [])[0].total, {
    you: 0,
    rival: 0,
  });
});
