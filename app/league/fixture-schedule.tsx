"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import { useState, type FormEvent } from "react";

export function FixtureSchedule({
  client,
  leagueId,
}: {
  client: SupabaseClient;
  leagueId: string;
}) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [failed, setFailed] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const kickoff = new Date(String(fields.get("kickoff")));
    if (!Number.isFinite(kickoff.getTime())) {
      setFailed(true);
      setStatus("Choose a valid kickoff time.");
      return;
    }
    setBusy(true);
    setFailed(false);
    setStatus("");
    try {
      const { error } = await client.rpc("ff_schedule_fixture", {
        p_league: leagueId,
        p_home: String(fields.get("home")).trim(),
        p_away: String(fields.get("away")).trim(),
        p_kickoff: kickoff.toISOString(),
      });
      if (error) {
        setFailed(true);
        setStatus(
          "Could not schedule this match. Check both teams and choose a future kickoff.",
        );
      } else {
        form.reset();
        setStatus("Fixture scheduled.");
      }
    } catch {
      setFailed(true);
      setStatus(
        "Could not confirm scheduling. Check with your league before submitting again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <details>
      <summary>Schedule a fixture</summary>
      <form onSubmit={submit}>
        <label>
          Home team <input name="home" maxLength={60} required />
        </label>
        <label>
          Away team <input name="away" maxLength={60} required />
        </label>
        <label>
          Kickoff (your device time){" "}
          <input name="kickoff" type="datetime-local" required />
        </label>
        <button disabled={busy}>
          {busy ? "Scheduling…" : "Schedule fixture"}
        </button>
      </form>
      {status && <p role={failed ? "alert" : "status"}>{status}</p>}
    </details>
  );
}
