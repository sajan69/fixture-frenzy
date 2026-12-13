import { expect, test } from "@playwright/test";

test("make a pick, overtake Jules, rewind and return to the scorecard", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await page.screenshot({
    path: test.info().outputPath("scorecard.png"),
    fullPage: true,
  });
  await expect(
    page.getByRole("heading", { name: "Your scorecard" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Decrease East Vale prediction" }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Increase South Union prediction" })
    .click();
  await page.getByRole("button", { name: "Lock picks & start replay" }).focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Matchday Replay" }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Next result" })).toBeFocused();
  await expect(
    page.getByRole("button", { name: "Previous result" }),
  ).toBeDisabled();
  await expect(
    page.getByRole("heading", { name: "Matchday Replay" }),
  ).toBeVisible();
  const scoreboard = page.getByRole("status");
  await expect(scoreboard).toContainText("You 0 — 1 Jules");
  await page.getByRole("button", { name: "Next result" }).click();
  await expect(scoreboard).toContainText("You 3 — 2 Jules");
  const controls = await page
    .getByRole("group", { name: "Replay controls" })
    .boundingBox();
  const firstMatch = await page.getByRole("article").first().boundingBox();
  expect(controls!.y + controls!.height).toBeLessThanOrEqual(firstMatch!.y);
  await expect(scoreboard).toContainText("You take the lead.");
  await page.screenshot({
    path: test.info().outputPath("replay.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Previous result" }).click();
  await expect(scoreboard).toContainText("You 0 — 1 Jules");
  await page.getByRole("button", { name: "Next result" }).click();
  await page.getByRole("button", { name: "Next result" }).click();
  await expect(scoreboard).toContainText("You 4 — 2 Jules");
  await page.getByRole("button", { name: "Back to picks" }).click();
  await expect(
    page.getByRole("heading", { name: "Your scorecard" }),
  ).toBeFocused();
  await expect(
    page.getByLabel("South Union prediction", { exact: true }),
  ).toHaveText("1");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize()!.width);
  expect(errors).toEqual([]);
});

test("replay remains manually controlled with reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  expect(
    await page.evaluate(
      () => matchMedia("(prefers-reduced-motion: reduce)").matches,
    ),
  ).toBe(true);
  await page
    .getByRole("button", { name: "Increase South Union prediction" })
    .click();
  await page.getByRole("button", { name: "Lock picks & start replay" }).click();
  await expect(
    page.getByRole("heading", { name: "Matchday Replay" }),
  ).toBeFocused();
  await expect(page.getByRole("status")).toContainText("You 0 — 1 Jules");
  await page.getByRole("button", { name: "Next result" }).click();
  await expect(page.getByRole("status")).toContainText("You 3 — 2 Jules");
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});
