import { expect, test } from "@playwright/test";

test("shows explicit recovery guidance when the engine iframe is unavailable", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "gpu", {
      configurable: true,
      value: {},
    });
  });

  await page.goto("/play?seed=5307499&wrapped=1");

  const overlay = page.getByTestId("engine-unavailable-overlay");
  await expect(overlay).toBeVisible({ timeout: 5_000 });
  await expect(overlay).toContainText("Engine unavailable");
  await expect(overlay).toContainText("pnpm dev:play");
  await expect(overlay).toContainText("apps/engine");
});
