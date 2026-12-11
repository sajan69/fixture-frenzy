"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { LeagueInvite } from "./league-invite";
import { FixtureSchedule } from "./fixture-schedule";
import { LeagueFixtures } from "./league-fixtures";
import { LeagueStandings } from "./league-standings";

type League = {
  league_id: string;
  league_name: string;
  display_name: string;
  is_owner: boolean;
};

export function LeagueRoster({ client }: { client: SupabaseClient }) {
  const [leagues, setLeagues] = useState<League[] | null>(null);
  const [error, setError] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const abort = new AbortController();
    void (async () => {
      try {
        const result = await client
          .rpc("ff_list_leagues")
          .abortSignal(abort.signal);
        if (abort.signal.aborted) return;
        if (result.error) setError(true);
        else setLeagues(result.data ?? []);
      } catch {
        if (!abort.signal.aborted) setError(true);
      }
    })();
    return () => abort.abort();
  }, [client, refresh]);

  return (
    <section className="league-board" aria-labelledby="roster-title">
      <h2 id="roster-title">Your leagues</h2>
      {error ? (
        <>
          <p role="alert">Could not load your leagues.</p>
          <button
            type="button"
            onClick={() => {
              setError(false);
              setRefresh(refresh + 1);
            }}
          >
            Try again
          </button>
        </>
      ) : leagues === null ? (
        <p role="status">Loading leagues…</p>
      ) : leagues.length === 0 ? (
        <p>You have no leagues yet.</p>
      ) : (
        <ul>
          {leagues.map((league) => (
            <li key={league.league_id}>
              <strong>{league.league_name}</strong> · {league.display_name}
              {league.is_owner ? " · Owner" : ""}
              {league.is_owner && (
                <FixtureSchedule client={client} leagueId={league.league_id} />
              )}
              {league.is_owner && (
                <LeagueInvite client={client} leagueId={league.league_id} />
              )}
              <LeagueStandings client={client} leagueId={league.league_id} />
              <FixturePanel client={client} league={league} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function FixturePanel({
  client,
  league,
}: {
  client: SupabaseClient;
  league: League;
}) {
  const [opened, setOpened] = useState(false);

  return (
    <details
      onToggle={(event) => {
        if (event.currentTarget.open) setOpened(true);
      }}
    >
      <summary>Matchday fixtures</summary>
      {opened && (
        <LeagueFixtures
          client={client}
          leagueId={league.league_id}
          isOwner={league.is_owner}
        />
      )}
    </details>
  );
}
