import { expect, test } from "@playwright/test";

for (const isOwner of [false, true]) {
  test(`signed-in ${isOwner ? "owner" : "member"} plays with a simulated backend`, async ({
    page,
  }) => {
    const origin = "https://fixture-frenzy-test.invalid";
    test.skip(
      process.env.NEXT_PUBLIC_SUPABASE_URL !== origin,
      "Requires the simulated backend build.",
    );

    const user = {
      id: "00000000-0000-4000-8000-000000000001",
      email: "player@example.test",
      aud: "authenticated",
      role: "authenticated",
      app_metadata: {},
      user_metadata: {},
    };
    const league = "00000000-0000-4000-8000-000000000002";
    const fixture = "00000000-0000-4000-8000-000000000003";
    const accessToken = [
      Buffer.from('{"alg":"HS256","typ":"JWT"}').toString("base64url"),
      Buffer.from(
        JSON.stringify({
          sub: user.id,
          exp: Math.floor(Date.now() / 1000) + 3600,
        }),
      ).toString("base64url"),
      "fake",
    ].join(".");
    let saved: unknown;
    let kickoffPassed = false;
    let invitesIssued = 0;
    let result: [number, number] | null = null;
    let revision = 0;
    let resultWrites = 0;
    const inviteCode = "10000000-0000-4000-8000-000000000001";
    const expiredCode = "10000000-0000-4000-8000-000000000002";
    let joined = isOwner;
    await page.route(origin + "/**", async (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path === "/auth/v1/token")
        return route.fulfill({
          json: {
            access_token: accessToken,
            refresh_token: "synthetic-refresh",
            expires_in: 3600,
            token_type: "bearer",
            user,
          },
        });
      if (path === "/rest/v1/rpc/ff_join_league") {
        const body = route.request().postDataJSON();
        expect(isOwner).toBe(false);
        expect(body.p_display_name).toBe("Captain");
        if (body.p_token === expiredCode)
          return route.fulfill({ status: 400, json: { code: "22023" } });
        expect(body.p_token).toBe(inviteCode);
        joined = true;
        return route.fulfill({ json: league });
      }
      if (path === "/rest/v1/rpc/ff_list_leagues" && !joined)
        return route.fulfill({ json: [] });
      if (path === "/rest/v1/rpc/ff_list_leagues")
        return route.fulfill({
          json: [
            {
              league_id: league,
              league_name: "Harbour League",
              display_name: "Captain",
              is_owner: isOwner,
            },
          ],
        });
      if (path === "/rest/v1/rpc/ff_issue_invite") {
        expect(isOwner).toBe(true);
        expect(route.request().postDataJSON()).toEqual({ p_league: league });
        invitesIssued++;
        return route.fulfill({ json: inviteCode });
      }
      if (path === "/rest/v1/rpc/ff_read_fixtures")
        return route.fulfill({
          json: [
            {
              fixture_id: fixture,
              home_team: "East Vale",
              away_team: "West Pier",
              kickoff: "2099-01-01T00:00:00Z",
              locked: kickoffPassed,
              pick_home: kickoffPassed ? 0 : null,
              pick_away: kickoffPassed ? 2 : null,
              result_home: result?.[0] ?? null,
              result_away: result?.[1] ?? null,
              result_revision: revision,
            },
          ],
        });
      if (path === "/rest/v1/rpc/ff_save_pick") {
        expect(route.request().headers().authorization).toBe(
          "Bearer " + accessToken,
        );
        if (kickoffPassed) {
          return route.fulfill({
            status: 400,
            json: { code: "P0001", message: "Predictions closed at kickoff" },
          });
        }
        saved = route.request().postDataJSON();
        return route.fulfill({ json: null });
      }
      if (path === "/rest/v1/rpc/ff_record_result") {
        expect(isOwner).toBe(true);
        const body = route.request().postDataJSON();
        expect(body).toEqual({
          p_league: league,
          p_fixture: fixture,
          p_home: 0,
          p_away: 0,
          p_expected: revision,
        });
        resultWrites++;
        if (revision === 0) {
          result = [1, 1];
          revision = 1;
          return route.fulfill({ status: 409, json: { code: "40001" } });
        }
        result = [0, 0];
        revision++;
        return route.fulfill({ json: revision });
      }
      if (path === "/rest/v1/rpc/ff_standings")
        return route.fulfill({
          json: [
            {
              place: 1,
              player_id: user.id,
              display_name: "Captain",
              points: 3,
              exact_picks: 1,
            },
          ],
        });
      return route.fulfill({
        status: 404,
        json: { message: "Unexpected simulated endpoint" },
      });
    });

    await page.goto("/league");
    await page.getByLabel("Email").fill(user.email);
    await page.getByLabel("Password").fill("synthetic-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    if (!isOwner) {
      await expect(page.getByText("You have no leagues yet.")).toBeVisible();
      const player = page.getByLabel("Your player name");
      const code = page.getByLabel("Invite code", { exact: true });
      const join = page.getByRole("button", {
        name: "Join league",
        exact: true,
      });
      await player.fill(" Captain ");
      await code.fill(expiredCode);
      await join.click();
      await expect(
        page.getByText(/ask the league owner for a fresh one/),
      ).toBeVisible();
      await expect(player).toHaveValue(" Captain ");
      await expect(page.getByText("You have no leagues yet.")).toBeVisible();
      await code.fill(inviteCode);
      await join.click();
      await expect(page.getByText("You joined the league.")).toBeVisible();
      await expect(code).toHaveValue("");
    }
    await expect(
      page.getByText("Harbour League", { exact: true }),
    ).toBeVisible();
    const issueInvite = page.getByRole("button", {
      name: "Create invite code",
    });
    if (isOwner) {
      await issueInvite.click();
      await expect(
        page.getByText(/expires in 24 hours or after one use/),
      ).toBeVisible();
      await expect(
        page.locator("input[readonly]").filter({ visible: true }),
      ).toHaveValue(inviteCode);
      await page.getByRole("button", { name: "Hide code" }).click();
      await expect(issueInvite).toBeVisible();
      expect(invitesIssued).toBe(1);
    } else {
      await expect(issueInvite).toHaveCount(0);
    }
    await page.getByText("Matchday fixtures", { exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "East Vale vs West Pier" }),
    ).toBeVisible();
    await page.getByLabel("East Vale goals").fill("0");
    await page.getByLabel("West Pier goals").fill("2");
    await page.getByRole("button", { name: "Save pick" }).click();
    await expect(page.getByText("Your pick: 0–2")).toBeVisible();
    expect(saved).toEqual({
      p_league: league,
      p_fixture: fixture,
      p_home: 0,
      p_away: 2,
    });
    kickoffPassed = true;
    await page.getByLabel("East Vale goals").fill("1");
    await page.getByRole("button", { name: "Save pick" }).click();
    await expect(page.getByRole("article").getByRole("alert")).toContainText(
      "Kickoff has passed",
    );
    await expect(page.getByText("Your pick: 0–2")).toBeVisible();
    await expect(
      page.getByText("Picks closed", { exact: false }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Save pick" })).toHaveCount(
      0,
    );
    if (isOwner) {
      const card = page.getByRole("article");
      await card.getByText("Record final score", { exact: true }).click();
      const home = card.getByLabel("East Vale final goals");
      const away = card.getByLabel("West Pier final goals");
      const submit = card.getByRole("button", { name: "Save result" });
      await home.fill("0");
      await away.fill("0");
      await submit.click();
      await expect(
        card.getByText(/result changed in another session/),
      ).toBeVisible();
      await expect(home).toHaveValue("0");
      await expect(submit).toBeDisabled();
      await page.getByRole("button", { name: "Refresh fixtures" }).click();
      await expect(card.getByText("Final: 1–1")).toBeVisible();
      await card.getByText("Correct final score", { exact: true }).click();
      await expect(home).toHaveValue("1");
      await home.fill("0");
      await away.fill("0");
      await submit.click();
      await expect(card.getByText("Final: 0–0")).toBeVisible();
      expect(resultWrites).toBe(2);
    }
    await page.getByText("League standings", { exact: true }).click();
    await expect(
      page.getByRole("row", { name: "1 Captain 3 1" }),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(page.viewportSize()!.width);
    await page.screenshot({
      path: test.info().outputPath("clubhouse.png"),
      fullPage: true,
    });
  });
}
