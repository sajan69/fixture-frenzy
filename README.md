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
