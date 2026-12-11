import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

test("two players create and join a league through Supabase", async ({
  page,
  browser,
}) => {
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

  const viewer = await browser.newContext({ viewport: page.viewportSize() });
  try {
    const member = await viewer.newPage();
    await signIn(member);
    await member.getByLabel("Your player name").fill("Striker");
    await member.getByLabel("Invite code").fill(code);
    await member
      .getByRole("button", { name: "Join league", exact: true })
      .click();
    await expect(
      member.getByText("Harbour League", { exact: true }),
    ).toBeVisible();
    await expect(
      member.getByRole("button", { name: "Create invite code" }),
    ).toHaveCount(0);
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
  } finally {
    await viewer.close();
  }
});
