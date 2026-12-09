"use client";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useState } from "react";

import { FixturePick } from "./fixture-pick";
import { FixtureResult } from "./fixture-result";

export type LeagueFixture = {
  fixture_id: string;
  home_team: string;
  away_team: string;
  kickoff: string;
  locked: boolean;
  pick_home: number | null;
  pick_away: number | null;
  result_home: number | null;
  result_away: number | null;
  result_revision: number;
};

export function LeagueFixtures({
  client,
  leagueId,
  isOwner,
}: {
  client: SupabaseClient;
  leagueId: string;
  isOwner: boolean;
}) {
  const [request, setRequest] = useState({ offset: 0, revision: 0 });
  const [rows, setRows] = useState<LeagueFixture[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [resultNotice, setResultNotice] = useState("");

  function load(offset: number) {
    setFailed(false);
    setRows(null);
    setRequest((previous) => ({ offset, revision: previous.revision + 1 }));
  }

  useEffect(() => {
    const abort = new AbortController();
    void (async () => {
      try {
        const { data, error } = await client
          .rpc("ff_read_fixtures", {
            p_league: leagueId,
            p_offset: request.offset,
          })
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
    <div>
      <button type="button" onClick={() => load(request.offset)}>
        Refresh fixtures
      </button>
      {resultNotice && <p role="status">{resultNotice}</p>}
      {failed ? (
        <p role="alert">Could not load fixtures. Try refreshing.</p>
      ) : rows === null ? (
        <p role="status">Loading fixtures…</p>
      ) : rows.length === 0 ? (
        <p>
          {request.offset ? "No more fixtures." : "No fixtures scheduled yet."}
        </p>
      ) : (
        rows.map((fixture) => (
          <article key={fixture.fixture_id}>
            <h3>
              {fixture.home_team} vs {fixture.away_team}
            </h3>
            <p>
              <time dateTime={fixture.kickoff}>
                {new Date(fixture.kickoff).toLocaleString()}
              </time>{" "}
              · {fixture.locked ? "Picks closed" : "Picks open"}
            </p>
            <p>
              {fixture.result_home === null
                ? "No final score yet"
                : `Final: ${fixture.result_home}–${fixture.result_away}`}
            </p>
            {isOwner && fixture.locked && (
              <FixtureResult
                client={client}
                leagueId={leagueId}
                fixture={fixture}
                onSaved={() => {
                  setResultNotice("Final score saved.");
                  load(request.offset);
                }}
              />
            )}
            <FixturePick
              client={client}
              leagueId={leagueId}
              fixture={fixture}
              onClosed={() =>
                setRows(
                  (current) =>
                    current?.map((row) =>
                      row.fixture_id === fixture.fixture_id
                        ? { ...row, locked: true }
                        : row,
                    ) ?? null,
                )
              }
            />
          </article>
        ))
      )}
      {request.offset > 0 && (
        <button type="button" onClick={() => load(request.offset - 100)}>
          Previous fixtures
        </button>
      )}
      {rows?.length === 100 && request.offset < 10000 && (
        <button type="button" onClick={() => load(request.offset + 100)}>
          Next fixtures
        </button>
      )}
    </div>
  );
}
