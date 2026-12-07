"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import { useState, type FormEvent } from "react";

export function LeagueEntry({
  client,
  onJoined,
}: {
  client: SupabaseClient;
  onJoined: () => void;
}) {
  const [mode, setMode] = useState<"create" | "join">("join");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{
    text: string;
    error: boolean;
  } | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const displayName = String(fields.get("displayName")).trim();
    const joining = mode === "join";
    setBusy(true);
    setMessage(null);
    try {
      const result = joining
        ? await client.rpc("ff_join_league", {
            p_token: String(fields.get("invite")).trim(),
            p_display_name: displayName,
          })
        : await client.rpc("ff_create_league", {
            p_name: String(fields.get("name")).trim(),
            p_display_name: displayName,
          });
      if (result.error) {
        setMessage({
          text: joining
            ? "Could not join. Check the invite code or ask the league owner for a fresh one."
            : "Could not create the league. Check both names and try again.",
          error: true,
        });
        return;
      }
      form.reset();
      setMessage({
        text: joining ? "You joined the league." : "League created.",
        error: false,
      });
      onJoined();
    } catch {
      setMessage({
        text: "Connection interrupted. Check your league list before trying again.",
        error: true,
      });
      onJoined();
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="league-board" aria-labelledby="entry-title">
      <h2 id="entry-title">
        {mode === "join" ? "Join a league" : "Start a league"}
      </h2>
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          setMode(mode === "join" ? "create" : "join");
          setMessage(null);
        }}
      >
        {mode === "join" ? "Create a league instead" : "Use an invite instead"}
      </button>
      <form key={mode} onSubmit={submit}>
        <label>
          Your player name <input name="displayName" maxLength={40} required />
        </label>
        {mode === "join" ? (
          <label>
            Invite code{" "}
            <input
              name="invite"
              maxLength={36}
              autoComplete="off"
              spellCheck={false}
              required
            />
          </label>
        ) : (
          <label>
            League name <input name="name" maxLength={80} required />
          </label>
        )}
        <button disabled={busy}>
          {busy
            ? "Working…"
            : mode === "join"
              ? "Join league"
              : "Create league"}
        </button>
      </form>
      {message && (
        <p role={message.error ? "alert" : "status"}>{message.text}</p>
      )}
    </section>
  );
}
