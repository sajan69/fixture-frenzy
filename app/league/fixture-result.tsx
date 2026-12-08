"use client";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useState, type FormEvent } from "react";
import type { LeagueFixture } from "./league-fixtures";

export function FixtureResult({
  client,
  leagueId,
  fixture,
  onSaved,
}: {
  client: SupabaseClient;
  leagueId: string;
  fixture: LeagueFixture;
  onSaved: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [stale, setStale] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || stale) return;
    const values = new FormData(event.currentTarget);
    setBusy(true);
    setMessage("");
    try {
      const { error } = await client.rpc("ff_record_result", {
        p_league: leagueId,
        p_fixture: fixture.fixture_id,
        p_home: Number(values.get("home")),
        p_away: Number(values.get("away")),
        p_expected: fixture.result_revision,
      });
      if (error?.code === "40001") {
        setStale(true);
        setMessage(
          "The result changed in another session. Refresh fixtures to review the latest score before editing again.",
        );
      } else if (error)
        setMessage("Could not save the result. Check the score and try again.");
      else onSaved();
    } catch {
      setMessage(
        "Could not confirm the save. Refresh fixtures to check the current score.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <details>
      <summary>
        {fixture.result_revision ? "Correct final score" : "Record final score"}
      </summary>
      <form onSubmit={submit}>
        <label>
          {fixture.home_team} final goals{" "}
          <input
            name="home"
            type="number"
            min={0}
            max={99}
            step={1}
            defaultValue={fixture.result_home ?? ""}
            required
          />
        </label>
        <label>
          {fixture.away_team} final goals{" "}
          <input
            name="away"
            type="number"
            min={0}
            max={99}
            step={1}
            defaultValue={fixture.result_away ?? ""}
            required
          />
        </label>
        <button disabled={busy || stale}>
          {busy ? "Saving result…" : "Save result"}
        </button>
      </form>
      {message && <p role="alert">{message}</p>}
    </details>
  );
}
