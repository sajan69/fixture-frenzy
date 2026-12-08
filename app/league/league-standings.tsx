"use client";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useState } from "react";

type Standing = {
  place: number;
  player_id: string;
  display_name: string;
  points: number;
  exact_picks: number;
};

export function LeagueStandings({
  client,
  leagueId,
}: {
  client: SupabaseClient;
  leagueId: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <details onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>League standings</summary>
      {open && <StandingsTable client={client} leagueId={leagueId} />}
    </details>
  );
}

function StandingsTable({
  client,
  leagueId,
}: {
  client: SupabaseClient;
  leagueId: string;
}) {
  const [rows, setRows] = useState<Standing[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [request, setRequest] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    void (async () => {
      try {
        const { data, error } = await client
          .rpc("ff_standings", { p_league: leagueId })
          .abortSignal(abort.signal);
        if (abort.signal.aborted) return;
        if (error || !Array.isArray(data)) setFailed(true);
        else setRows(data);
      } catch {
        if (!abort.signal.aborted) setFailed(true);
      }
    })();
    return () => abort.abort();
  }, [client, leagueId, request]);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setRows(null);
          setFailed(false);
          setRequest((value) => value + 1);
        }}
      >
        Refresh standings
      </button>
      {failed ? (
        <p role="alert">Could not load standings. Try refreshing.</p>
      ) : rows === null ? (
        <p role="status">Loading standings…</p>
      ) : rows.length === 0 ? (
        <p>No players to rank yet.</p>
      ) : (
        <table className="league-rankings">
          <caption>
            3 points for an exact score · 1 for the right outcome
          </caption>
          <thead>
            <tr>
              <th scope="col">Rank</th>
              <th scope="col">Player</th>
              <th scope="col">Pts</th>
              <th scope="col">Exact</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.player_id}>
                <td>{row.place}</td>
                <th scope="row">{row.display_name}</th>
                <td>{row.points}</td>
                <td>{row.exact_picks}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
