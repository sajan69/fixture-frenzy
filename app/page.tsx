"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { pointsFor, scoreline } from "../src/scoring";

import { replayFrames } from "../src/replay";

const fixtures = [
  {
    home: "Harbour City",
    away: "Northbank",
    short: ["HC", "NB"],
    final: scoreline(2, 1),
  },
  {
    home: "East Vale",
    away: "West Pier",
    short: ["EV", "WP"],
    final: scoreline(0, 0),
  },
  {
    home: "Redcliff",
    away: "South Union",
    short: ["RC", "SU"],
    final: scoreline(1, 3),
  },
];
const rival = [scoreline(1, 0), scoreline(1, 1), scoreline(1, 0)];

export default function Matchday() {
  const [picks, setPicks] = useState(() => fixtures.map(() => scoreline(0, 0)));
  const [step, setStep] = useState(0);
  const reveal = step > 0;
  const heading = useRef<HTMLHeadingElement>(null);
  const focusHeading = useRef(false);

  useEffect(() => {
    if (focusHeading.current) {
      focusHeading.current = false;
      heading.current?.focus();
    }
  }, [reveal]);

  function changeMode(next: number) {
    focusHeading.current = true;
    setStep(next);
  }
  const frames = replayFrames(
    fixtures.map((fixture) => fixture.final),
    picks,
    rival,
  );
  const frame = frames[step - 1];
  const current = fixtures[step - 1];
  const leadingName = frame?.leader === "you" ? "You" : "Jules";
  const commentary =
    frame?.change === "overtook"
      ? `${leadingName} ${frame.leader === "you" ? "take" : "takes"} the lead.`
      : frame?.change === "equalized"
        ? "Back level."
        : frame?.leader === "level"
          ? "Still level."
          : frame?.leader === "you"
            ? "You lead."
            : "Jules leads.";

  function adjust(index: number, side: "home" | "away", delta: number) {
    setPicks((previous) =>
      previous.map((pick, i) =>
        i === index
          ? { ...pick, [side]: Math.max(0, Math.min(99, pick[side] + delta)) }
          : pick,
      ),
    );
  }

  return (
    <main>
      <header>
        <strong>FIXTURE FRENZY</strong>
        <span>DEMO ROUND · 01</span>
        <Link href="/league">Private leagues</Link>
      </header>
      <section className="hero">
        <p>THE WEEKEND PREDICTION CLUB</p>
        <h1>
          Call the
          <br /> <em>score.</em>
        </h1>
        <p>
          Three matches. One table. Make your picks, then see how the weekend
          plays out.
        </p>
      </section>
      <section aria-label="Matchday">
        <div className="section-title">
          <h2 ref={heading} tabIndex={-1}>
            {reveal ? "Matchday Replay" : "Your scorecard"}
          </h2>
          <span>
            {reveal
              ? `${step} / ${fixtures.length} FINAL`
              : "3 EXACT · 1 OUTCOME"}
          </span>
        </div>
        {frame && current && (
          <div className="table" role="status">
            <strong>
              You {frame.total.you} — {frame.total.rival} Jules
            </strong>
            <span>
              {current?.home} {current?.final.home}–{current?.final.away}{" "}
              {current?.away}. {commentary}
            </span>
            <span className="points-strip">
              This match · You +{frame.earned.you} · Jules +{frame.earned.rival}
            </span>
          </div>
        )}
        {reveal && (
          <div
            className="actions replay-actions"
            role="group"
            aria-label="Replay controls"
          >
            <button
              type="button"
              className="primary"
              onClick={() =>
                step === fixtures.length ? changeMode(0) : setStep(step + 1)
              }
            >
              {step === fixtures.length ? "Back to picks" : "Next result"}
            </button>
            <button
              type="button"
              aria-disabled={step === 1}
              onClick={() => {
                if (step > 1) setStep(step - 1);
              }}
            >
              Previous result
            </button>
          </div>
        )}
        {fixtures.map((match, index) => (
          <article key={match.home}>
            <span className="match-no">0{index + 1}</span>
            <div className="teams">
              {(["home", "away"] as const).map((side, j) => (
                <div className="team" key={side}>
                  <span className={`crest crest-${j}`} aria-hidden>
                    {match.short[j]}
                  </span>
                  <strong>{match[side]}</strong>
                  {reveal ? (
                    <span className="digit">
                      {index < step ? match.final[side] : "–"}
                    </span>
                  ) : (
                    <div className="counter">
                      <button
                        type="button"
                        aria-label={`Decrease ${match[side]} prediction`}
                        onClick={() => adjust(index, side, -1)}
                        disabled={picks[index][side] === 0}
                      >
                        −
                      </button>
                      <output
                        className="digit"
                        aria-label={`${match[side]} prediction`}
                      >
                        {picks[index][side]}
                      </output>
                      <button
                        type="button"
                        aria-label={`Increase ${match[side]} prediction`}
                        onClick={() => adjust(index, side, 1)}
                        disabled={picks[index][side] === 99}
                      >
                        +
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
            {reveal && (
              <small>
                Your pick: {picks[index].home}–{picks[index].away}
                {index < step
                  ? ` · +${pointsFor(picks[index], match.final)} pts`
                  : ""}
              </small>
            )}
          </article>
        ))}
        {!reveal && (
          <div className="actions">
            <button
              type="button"
              className="primary"
              onClick={() => changeMode(1)}
            >
              Lock picks &amp; start replay <span aria-hidden>↗</span>
            </button>
          </div>
        )}
      </section>
      <footer>FICTIONAL FIXTURES · SINGLE-PLAYER DEMO</footer>
    </main>
  );
}
