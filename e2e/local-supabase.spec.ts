import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

test("players schedule, predict and score a private fixture through Supabase", async ({
  page,
  browser,
}, testInfo) => {
  test.skip(
    process.env.FF_LOCAL_SUPABASE !== "1",
    "Requires the disposable Supabase stack.",
  );
  const url = "http://127.0.0.1:54321";
  expect(process.env.NEXT_PUBLIC_SUPABASE_URL).toBe(url);
  const key = process.env.FF_LOCAL_ADMIN_KEY;
  if (!key) throw new Error("Missing local admin key");
  const admin = createClient(url, key, { auth: { persistSession: false } });

  async function signIn(tab: Page) {
    const credentials = {
      email: `player-${randomUUID()}@example.test`,
      password: randomUUID(),
    };
    const { error } = await admin.auth.admin.createUser({
      ...credentials,
      email_confirm: true,
    });
    if (error) throw new Error("Could not provision the local player");
    await tab.goto("/league");
    await tab.getByLabel("Email").fill(credentials.email);
    await tab.getByLabel("Password").fill(credentials.password);
    await tab.getByRole("button", { name: "Sign in" }).click();
    await expect(tab.getByText("You have no leagues yet.")).toBeVisible();
  }

  await signIn(page);
  await page.getByRole("button", { name: "Create a league instead" }).click();
  await page.getByLabel("League name").fill("Harbour League");
  await page.getByLabel("Your player name").fill("Captain");
  await page
    .getByRole("button", { name: "Create league", exact: true })
    .click();
  await expect(page.getByText("Harbour League", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Create invite code" }).click();
  const invite = page.locator("input[readonly]");
  await expect(invite).toHaveValue(/^[0-9a-f-]{36}$/);
  const code = await invite.inputValue();

  await page.getByText("Schedule a fixture", { exact: true }).click();
  await page.getByLabel("Home team").fill("East Vale");
  await page.getByLabel("Away team").fill("West Pier");
  const kickoff = await page.evaluate(() => {
    const date = new Date(Date.now() + 60 * 60 * 1000);
    return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
      .toISOString()
      .slice(0, 16);
  });
  await page.getByLabel("Kickoff (your device time)").fill(kickoff);
  const scheduled = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/rest/v1/rpc/ff_schedule_fixture",
  );
  await page
    .getByRole("button", { name: "Schedule fixture", exact: true })
    .click();
  await expect(page.getByText("Fixture scheduled.")).toBeVisible();

  const fixtureId: unknown = await (await scheduled).json();
  if (typeof fixtureId !== "string" || !/^[a-f0-9-]{36}$/.test(fixtureId))
    throw new Error("Expected a fixture UUID");

  async function openFixture(tab: Page) {
    const summary = tab.getByText("Matchday fixtures", { exact: true });
    await summary.focus();
    await expect(summary).toBeFocused();
    await tab.keyboard.press("Enter");
    await expect(
      tab.getByRole("heading", { name: "East Vale vs West Pier" }),
    ).toBeVisible();
  }

  const viewer = await browser.newContext({ viewport: page.viewportSize() });
  try {
    const member = await viewer.newPage();
    await signIn(member);
    await member.locator('section[aria-labelledby="entry-title"]').screenshot({
      path: testInfo.outputPath("join.png"),
      animations: "disabled",
    });
    await member.getByLabel("Your player name").fill("Striker");
    const join = member.getByRole("button", {
      name: "Join league",
      exact: true,
    });
    const inviteField = member.getByLabel("Invite code");
    await inviteField.fill(randomUUID());
    await join.click();
    const joinError = member
      .locator('section[aria-labelledby="entry-title"]')
      .getByRole("alert");
    await expect(joinError).toHaveText(
      "Could not join. Check the invite code or ask the league owner for a fresh one.",
    );
    await expect(member.getByText("You have no leagues yet.")).toBeVisible();
    await expect(member.getByLabel("Your player name")).toHaveValue("Striker");
    await inviteField.fill(code);
    await join.click();
    await expect(joinError).toHaveCount(0);
    await expect(
      member.getByText("Harbour League", { exact: true }),
    ).toBeVisible();
    await expect(
      member.getByRole("button", { name: "Create invite code" }),
    ).toHaveCount(0);
    await openFixture(member);
    await member.getByLabel("East Vale goals").fill("0");
    await member.getByLabel("West Pier goals").fill("2");
    await member.keyboard.press("Tab");
    const savePick = member.getByRole("button", { name: "Save pick" });
    await expect(savePick).toBeFocused();
    await expect(savePick).toHaveCSS("outline-style", "solid");
    await expect(savePick).toHaveCSS("outline-width", "3px");
    await member.keyboard.press("Enter");
    await expect(member.getByText("Your pick: 0–2")).toBeVisible();
    await openFixture(page);
    await expect(page.getByLabel("East Vale goals")).toHaveValue("");
    await expect(page.getByLabel("West Pier goals")).toHaveValue("");
    await member.getByText("League standings", { exact: true }).click();
    await expect(
      member.getByRole("row").filter({ hasText: "Captain" }),
    ).toBeVisible();
    await expect(
      member.getByRole("row").filter({ hasText: "Striker" }),
    ).toBeVisible();
    await member.reload();
    await expect(
      member.getByText("Harbour League", { exact: true }),
    ).toBeVisible();
    await openFixture(member);
    await expect(member.getByText("Your pick: 0–2")).toBeVisible();

    await member.locator('section[aria-labelledby="roster-title"]').screenshot({
      path: testInfo.outputPath("saved-pick.png"),
      animations: "disabled",
    });

    // Move only this disposable fixture across kickoff; scoring still goes through the UI.
    const db = new URL(process.env.FF_LOCAL_DB_URL ?? "");
    expect([db.hostname, db.port, db.pathname]).toEqual([
      "127.0.0.1",
      "54322",
      "/postgres",
    ]);
    const updated = execFileSync(
      "psql",
      [
        "-XAtq",
        "-v",
        "ON_ERROR_STOP=1",
        "-h",
        db.hostname,
        "-p",
        db.port,
        "-U",
        decodeURIComponent(db.username),
        "-d",
        "postgres",
        "-c",
        `update fixture_private.fixtures set kickoff = now() - interval '1 minute' where id = '${fixtureId}' returning id`,
      ],
      {
        encoding: "utf8",
        timeout: 5000,
        env: {
          ...process.env,
          PGPASSWORD: decodeURIComponent(db.password),
        },
      },
    ).trim();
    expect(updated).toBe(fixtureId);
    await page.getByRole("button", { name: "Refresh fixtures" }).click();
    await expect(page.getByText(/Picks closed/)).toBeVisible();

    async function recordScore(control: string, away: string) {
      await page.getByText(control, { exact: true }).click();
      await page.getByLabel("East Vale final goals").fill("0");
      await page.getByLabel("West Pier final goals").fill(away);
      await page.getByRole("button", { name: "Save result" }).click();
      await expect(page.getByText(`Final: 0–${away}`)).toBeVisible();
    }

    await member.getByText("League standings", { exact: true }).click();
    const striker = member.getByRole("row", { name: /Striker/ });
    await recordScore("Record final score", "2");
    await member.getByRole("button", { name: "Refresh standings" }).click();
    await expect(striker.getByRole("cell")).toHaveText(["1", "3", "1"]);
    await recordScore("Correct final score", "1");
    await member.getByRole("button", { name: "Refresh standings" }).click();
    await expect(striker.getByRole("cell")).toHaveText(["1", "1", "0"]);
    await member.getByRole("button", { name: "Refresh fixtures" }).click();
    await expect(member.getByText("Final: 0–1")).toBeVisible();
    expect(
      await member.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    await member.locator('section[aria-labelledby="roster-title"]').screenshot({
      path: testInfo.outputPath("corrected-standings.png"),
      animations: "disabled",
    });
  } finally {
    await viewer.close();
  }
});
