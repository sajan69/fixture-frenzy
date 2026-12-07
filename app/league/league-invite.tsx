"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import { useState } from "react";

export function LeagueInvite({
  client,
  leagueId,
}: {
  client: SupabaseClient;
  leagueId: string;
}) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function issue() {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const { data, error } = await client.rpc("ff_issue_invite", {
        p_league: leagueId,
      });
      if (error || typeof data !== "string") setFailed(true);
      else setCode(data);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {!code && (
        <button type="button" disabled={busy} onClick={issue}>
          {busy ? "Creating code…" : "Create invite code"}
        </button>
      )}
      {failed && <p role="alert">Could not get an invite code. Try again.</p>}
      {code && (
        <>
          <p role="status">
            Invite ready. Share it privately. It expires in 24 hours or after
            one use.
          </p>
          <label>
            Invite code{" "}
            <input
              value={code}
              readOnly
              onFocus={(event) => event.currentTarget.select()}
            />
          </label>
          <button type="button" onClick={() => setCode("")}>
            Hide code
          </button>
        </>
      )}
    </>
  );
}
