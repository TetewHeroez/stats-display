import { expect, test } from "@playwright/test";

test("updates the preview when the Stats progress style changes", async ({
  page,
}) => {
  await page.goto("");

  await page.getByRole("button", { name: "Modify Parameters" }).click();
  // Scoped to the page content: Astro's dev toolbar has headings of its own.
  await expect(
    page.locator("main").getByRole("heading", { level: 1 }),
  ).toContainText("Modify Card Parameters");

  const preview = page.locator("#svg-wrapper");
  const rankCircle = preview.locator('[data-testid="rank-circle"]');

  await expect(rankCircle.getByTestId("level-rank-icon")).toHaveText(
    /^\s*[SABC][+-]?\s*$/,
  );

  const progressStyle = page.getByRole("combobox", { name: "Progress Style" });
  await progressStyle.selectOption({ label: "Percentile" });
  await expect(rankCircle.getByTestId("percentile-rank-value")).toHaveText(
    /^\s*\d+\.\d%\s*$/,
  );

  await progressStyle.selectOption({ label: "GitHub" });
  await expect(rankCircle.getByTestId("github-rank-icon")).toBeAttached();

  await progressStyle.selectOption({ label: "None" });
  await expect(rankCircle).toHaveCount(0);
  await expect(preview.getByTestId("commits")).toBeAttached();
});
