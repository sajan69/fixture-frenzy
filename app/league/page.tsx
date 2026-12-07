import Link from "next/link";
import { LeagueDesk } from "./league-desk";
import "./league.css";

export default function LeaguePage() {
  return (
    <main className="league-shell">
      <nav>
        <Link href="/">← Matchday demo</Link>
      </nav>
      <header>
        <p className="league-kicker">Fixture Frenzy / Clubhouse</p>
        <h1>Private leagues</h1>
        <p>
          Get your group together, call the score and see who read the game
          best.
        </p>
      </header>
      <LeagueDesk />
    </main>
  );
}
