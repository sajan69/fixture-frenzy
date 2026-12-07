"use client";

import { createClient, type User } from "@supabase/supabase-js";
import { useEffect, useState, type FormEvent } from "react";
import { LeagueRoster } from "./league-roster";
import { LeagueEntry } from "./league-entry";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const auth = url && key ? createClient(url, key) : null;

export function LeagueDesk() {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [rosterVersion, setRosterVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!auth) return;
    const { data } = auth.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!auth || busy) return;
    const values = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const result = await auth.auth.signInWithPassword({
        email: String(values.get("email")),
        password: String(values.get("password")),
      });
      if (result.error)
        setError("Could not sign in. Check your email and password.");
    } catch {
      setError("Could not reach sign-in. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    if (!auth || busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await auth.auth.signOut({ scope: "local" });
      if (result.error) setError("Could not sign out. Try again.");
    } catch {
      setError("Could not sign out. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="league-board" aria-labelledby="clubhouse-title">
      <h2 id="clubhouse-title">Clubhouse access</h2>
      {!auth ? (
        <p>
          Private leagues are unavailable on this installation. You can still
          play the matchday demo.
        </p>
      ) : !ready ? (
        <p role="status">Checking your sign-in…</p>
      ) : user ? (
        <>
          <p>Signed in as {user.email ?? "a player"}.</p>
          <LeagueRoster key={user.id + ":" + rosterVersion} client={auth} />
          <LeagueEntry
            key={user.id}
            client={auth}
            onJoined={() => setRosterVersion((version) => version + 1)}
          />
          <button type="button" disabled={busy} onClick={signOut}>
            Sign out
          </button>
        </>
      ) : (
        <form onSubmit={signIn}>
          <label>
            Email{" "}
            <input name="email" type="email" autoComplete="username" required />
          </label>
          <label>
            Password{" "}
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
          <button disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
