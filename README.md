# Fixture Frenzy

Pick scores for three fictional football fixtures and replay the results against
a preset opponent. Exact scores earn three points; the right outcome earns one.

Requires Node.js 24. Run `npm ci` and `npm run dev`, then open
`http://localhost:3000`. Adjust each score, start the replay, and reveal the
remaining results. Picks stay in memory for the current page.

This demo has no accounts, sharing, kickoff deadlines, or live fixtures.
Run `npm test` for the scoring suite and `npm run build` for the production build.

## Private clubhouse

The matchday demo runs without a backend. To enable the clubhouse, apply the SQL
files in [Supabase migrations](supabase/migrations) in timestamp order to a
Supabase project. Enable email/password authentication and provision confirmed
test accounts in that project. Set the following in your local environment before
starting Next.js, or in the hosting environment before building:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
```

Use the publishable key; a service-role or secret key must never be passed to
the browser. Open **Private leagues** from the demo, sign in with a provisioned
account, then create a league or join an existing one using a single-use invite
code. The browser calls the database functions under the player's session.
PostgreSQL checks membership and ownership; client roles cannot read or write
the private tables directly.

League owners can generate invite codes and schedule future fixtures from the
clubhouse. The kickoff form uses the time zone on the owner’s device. Members can save picks before kickoff and view standings. Owners can record
or correct final scores after kickoff. Refresh standings to see the latest scores.

### Run the clubhouse locally

Start Docker and install the [Supabase CLI](https://supabase.com/docs/guides/local-development).
CI uses CLI 3.6.0. From the repository root, run:

```sh
npm ci
supabase init
supabase start
```

Run `supabase init` only if `supabase/config.toml` does not exist. The local stack
applies the migrations on first start. Copy the local API URL and publishable
key shown by `supabase status` into the two variables above, using
`.env.local`. In the local Studio URL printed by the CLI, create two confirmed
email/password users under **Authentication → Users**. Run `npm run dev`, open
`/league`, and use two browser profiles to sign in separately. Create a league
in one profile and redeem its invite in the other. Use `supabase stop` when done.

### Host a personal demo

Import the repository into Vercel using the Next.js preset and select Node.js
24.x. The public demo needs no Supabase project. For a hosted clubhouse, use a
separate Supabase project, [link it and apply the migrations](https://supabase.com/docs/guides/deployment/database-migrations),
and provision confirmed accounts before sharing the clubhouse URL. This app
has no public registration form. Set the two public variables in the intended
Vercel environment and redeploy whenever they change.

Use [Vercel Hobby](https://vercel.com/docs/plans/hobby) only for personal,
non-commercial use. [Supabase Free](https://supabase.com/pricing) has a 500 MB
database limit and pauses inactive projects after one week. Local CI verifies
the configured app against a disposable stack; it does not verify a hosted
installation.

## Verification

- `npm test` checks scoring and replay, including 1,296 score pairs.
- `npm run lint`, `npm run typecheck`, `npm run format:check`, and
  `npm run build` check the project before browser testing.
- [Web CI](.github/workflows/ci.yml) runs desktop and phone Chromium projects
  against the demo and against simulated clubhouse responses. Replay is also
  exercised with reduced motion enabled.
- [Database CI](.github/workflows/database.yml) runs PostgreSQL with simulated
  Supabase roles and identity claims. It also checks a pick waiting on a lock
  across kickoff.
- [Supabase CI](.github/workflows/supabase.yml) starts a disposable local Supabase
  stack and runs the private league flow in desktop and phone Chromium.

The Supabase browser scenario uses two synthetic players. It checks recovery from
an invalid invite, keyboard pick submission, pick privacy and persistence, and
standings after a correction. A 0–2 pick earns 3 points when the final is 0–2.
Correcting the final to 0–1 reduces the same pick to 1 point and zero exact picks.
Both viewport runs matched these expected values on 13 December 2026
([Supabase run](https://github.com/sajan69/fixture-frenzy/actions/runs/49079050882)).

Selected solid colour pairs, measured from the stylesheet using sRGB relative
luminance, were 15.72:1 for demo body text, 10.31:1 for muted demo text, 14.52:1
for clubhouse input text, and 13.05:1 for the primary clubhouse button label.
These are targeted checks with synthetic data in Chromium; they do not establish
site-wide accessibility conformance, cross-browser coverage, or hosted capacity.
