import { expect, test } from "@playwright/test";

test("the demo links to a clear unavailable state without hosted league configuration", async ({
  page,
}) => {
  test.skip(
    Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    ),
    "Requires an unconfigured build.",
  );
  await page.goto("/");
  await page.getByRole("link", { name: "Private leagues" }).click();
  await expect(
    page.getByRole("heading", { name: "Private leagues" }),
  ).toBeVisible();
  await expect(
    page.getByText("Private leagues are unavailable", { exact: false }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign in" })).toHaveCount(0);
  await page.getByRole("link", { name: "Matchday demo", exact: false }).click();
  await expect(
    page.getByRole("heading", { name: "Your scorecard" }),
  ).toBeVisible();
});
