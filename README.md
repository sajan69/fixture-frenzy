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
The browser suite covers the demo and the clubhouse with no Supabase configured.
Database CI runs PostgreSQL with simulated Supabase roles and identity claims.
