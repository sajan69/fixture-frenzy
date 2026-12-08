import assert from "node:assert/strict";
import { execFile, execFileSync, spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { promisify } from "node:util";

const args = [
  "-XqAt",
  "-v",
  "ON_ERROR_STOP=1",
  "-h",
  "127.0.0.1",
  "-U",
  "postgres",
];
const query = (sql: string) =>
  execFileSync("psql", [...args, "-c", sql], {
    encoding: "utf8",
    timeout: 5000,
  }).trim();
const user = "a0000000-0000-4000-8000-000000000001";
const fixture = "a0000000-0000-4000-8000-000000000002";

query(`insert into auth.users values ('${user}');`);
const league = query(`insert into fixture_private.leagues(name, owner_id)
  values ('Kickoff race', '${user}') returning id`);
query(`insert into fixture_private.members values ('${league}', '${user}', 'Captain');
  insert into fixture_private.fixtures(id, league_id, home_team, away_team, kickoff)
  values ('${fixture}', '${league}', 'East', 'West', clock_timestamp() + interval '12 seconds');`);

const holder = spawn("psql", args, {
  env: { ...process.env, PGAPPNAME: "ff-race-holder" },
  stdio: ["pipe", "ignore", "inherit"],
});
holder.stdin.end(`begin;
  select id from fixture_private.fixtures where id = '${fixture}' for update;
  select pg_sleep(30);
  rollback;`);
const holderExited = new Promise<void>((resolve, reject) => {
  holder.once("close", () => resolve());
  holder.once("error", reject);
});
const run = promisify(execFile);
async function observe(sql: string) {
  for (let attempt = 0; attempt < 50; attempt++) {
    if (query(sql) === "t") return;
    await delay(50);
  }
  assert.fail("Expected database session state was not observed");
}

async function observeKickoff() {
  for (let attempt = 0; attempt < 150; attempt++) {
    if (
      query(
        `select clock_timestamp() >= kickoff from fixture_private.fixtures where id = '${fixture}'`,
      ) === "t"
    )
      return;
    await delay(80);
  }
  assert.fail("Kickoff did not elapse");
}
try {
  await observe(`select exists (select from pg_stat_activity
    where application_name = 'ff-race-holder' and wait_event = 'PgSleep')`);
  const pick = run(
    "psql",
    [
      ...args,
      "-c",
      `
    set role authenticated;
    set request.jwt.claim.sub = '${user}';
    select public.ff_save_pick('${league}', '${fixture}', 2, 1);`,
    ],
    {
      env: {
        ...process.env,
        PGAPPNAME: "ff-race-picker",
        PGOPTIONS: "-c statement_timeout=20000",
      },
      timeout: 25000,
    },
  ).then(
    () => "",
    (error: { stderr?: string }) =>
      error.stderr ?? "psql did not report a database error",
  );
  await observe(`select exists (select from pg_stat_activity picker
    join pg_stat_activity holder on holder.pid = any(pg_blocking_pids(picker.pid))
    where picker.application_name = 'ff-race-picker'
      and holder.application_name = 'ff-race-holder'
      and clock_timestamp() < (select kickoff from fixture_private.fixtures where id = '${fixture}'))`);
  await observeKickoff();
  query(
    "select pg_terminate_backend(pid) from pg_stat_activity where application_name = 'ff-race-holder'",
  );
  assert.match(await pick, /Predictions closed at kickoff/);
  assert.equal(
    query(
      `select count(*) from fixture_private.picks where fixture_id = '${fixture}'`,
    ),
    "0",
  );
  console.log("Waiting pick crossed kickoff and was rejected without a write.");
} finally {
  holder.kill();
  await holderExited;
}
