import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const config = JSON.parse(readFileSync(0, "utf8"));
const url = config.API_URL;
assert.equal(new URL(url).origin, "http://127.0.0.1:54321");
const publicKey = config.PUBLISHABLE_KEY || config.ANON_KEY;
const adminKey = config.SECRET_KEY || config.SERVICE_ROLE_KEY;
assert.ok(publicKey && adminKey, "Local API keys are required");
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, adminKey, options);

async function player() {
  const client = createClient(url, publicKey, options);
  const credentials = {
    email: `player-${randomUUID()}@example.test`,
    password: randomUUID(),
  };
  const created = await admin.auth.admin.createUser({
    ...credentials,
    email_confirm: true,
  });
  assert.ok(!created.error, "Local Auth account creation failed");
  const session = await client.auth.signInWithPassword(credentials);
  assert.ok(session.data.session, "Local password sign-in failed");
  return client;
}

const owner = await player();
const member = await player();
const outsider = await player();
const league = await owner.rpc("ff_create_league", {
  p_name: "Harbour League",
  p_display_name: "Owner",
});
assert.ok(
  !league.error && typeof league.data === "string",
  "League creation failed",
);
const invite = await owner.rpc("ff_issue_invite", { p_league: league.data });
assert.ok(
  !invite.error && typeof invite.data === "string",
  "Invite issuance failed",
);
const joined = await member.rpc("ff_join_league", {
  p_token: invite.data,
  p_display_name: "Member",
});
assert.ok(!joined.error, "Invite redemption failed");
assert.equal(joined.data, league.data);
const replayed = await outsider.rpc("ff_join_league", {
  p_token: invite.data,
  p_display_name: "Outsider",
});
assert.equal(
  replayed.error?.code,
  "22023",
  "A redeemed invite must be refused",
);
const outsideRoster = await outsider.rpc("ff_list_leagues");
assert.ok(!outsideRoster.error, "Could not read outsider roster");
assert.deepEqual(outsideRoster.data, []);
const fixture = await owner.rpc("ff_schedule_fixture", {
  p_league: league.data,
  p_home: "East Vale",
  p_away: "West Pier",
  p_kickoff: new Date(Date.now() + 3600_000).toISOString(),
});
assert.ok(
  !fixture.error && typeof fixture.data === "string",
  "Fixture scheduling failed",
);
const pick = await member.rpc("ff_save_pick", {
  p_league: league.data,
  p_fixture: fixture.data,
  p_home: 0,
  p_away: 2,
});
assert.ok(!pick.error, "Pick write failed");
const rows = await member.rpc("ff_read_fixtures", {
  p_league: league.data,
  p_offset: 0,
});
assert.ok(!rows.error && Array.isArray(rows.data), "Fixture read failed");
assert.deepEqual(
  rows.data.map((row) => [row.fixture_id, row.pick_home, row.pick_away]),
  [[fixture.data, 0, 2]],
);
const ownerRows = await owner.rpc("ff_read_fixtures", {
  p_league: league.data,
  p_offset: 0,
});
assert.ok(!ownerRows.error && Array.isArray(ownerRows.data));
assert.deepEqual(
  ownerRows.data.map((row) => [row.fixture_id, row.pick_home, row.pick_away]),
  [[fixture.data, null, null]],
);
const denied = await outsider.rpc("ff_read_fixtures", {
  p_league: league.data,
  p_offset: 0,
});
assert.equal(denied.error?.code, "42501", "A nonmember must not read fixtures");
console.log("Local Supabase Auth and league RPC smoke passed.");
