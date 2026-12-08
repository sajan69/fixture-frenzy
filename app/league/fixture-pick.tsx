"use client";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useState, type FormEvent } from "react";
import type { LeagueFixture } from "./league-fixtures";

export function FixturePick({
  client,
  leagueId,
  fixture,
}: {
  client: SupabaseClient;
  leagueId: string;
  fixture: LeagueFixture;
}) {
  const [busy, setBusy] = useState(false);
  const [closed, setClosed] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(
    null,
  );
  const [saved, setSaved] = useState([fixture.pick_home, fixture.pick_away]);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || closed) return;
    const values = new FormData(event.currentTarget);
    const home = Number(values.get("home"));
    const away = Number(values.get("away"));
    setBusy(true);
    setNotice(null);
    try {
      const { error } = await client.rpc("ff_save_pick", {
        p_league: leagueId,
        p_fixture: fixture.fixture_id,
        p_home: home,
        p_away: away,
      });
      if (error?.code === "P0001") {
        setClosed(true);
        setNotice({
          text: "Kickoff has passed. Your change was not saved.",
          error: true,
        });
      } else if (error)
        setNotice({
          text: "Could not save your pick. Refresh fixtures to check your saved score.",
          error: true,
        });
      else {
        setSaved([home, away]);
        setNotice({ text: "Pick saved.", error: false });
      }
    } catch {
      setNotice({
        text: "Could not confirm the save. Refresh fixtures to check your saved score.",
        error: true,
      });
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <p>
        {saved[0] === null
          ? "No saved pick"
          : `Your pick: ${saved[0]}–${saved[1]}`}
      </p>
      {!fixture.locked && !closed && (
        <form onSubmit={save}>
          <label>
            {fixture.home_team} goals{" "}
            <input
              name="home"
              type="number"
              min={0}
              max={99}
              step={1}
              defaultValue={saved[0] ?? ""}
              required
            />
          </label>
          <label>
            {fixture.away_team} goals{" "}
            <input
              name="away"
              type="number"
              min={0}
              max={99}
              step={1}
              defaultValue={saved[1] ?? ""}
              required
            />
          </label>
          <button disabled={busy}>{busy ? "Saving…" : "Save pick"}</button>
        </form>
      )}
      {notice && <p role={notice.error ? "alert" : "status"}>{notice.text}</p>}
    </>
  );
}
