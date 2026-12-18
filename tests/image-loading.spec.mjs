import { test, expect } from "@playwright/test";

for (const path of ["/", "/index-dev.html", "/dev/"]) {
  test(`${path} keeps drawing while artwork loads, then displays the battlefield`, async ({
    page,
  }) => {
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    let releaseImages;
    const imagesHeld = new Promise((resolve) => {
      releaseImages = resolve;
    });
    await page.route("**/images/**", async (route) => {
      await imagesHeld;
      await route.continue();
    });

    try {
      await page.goto(path, { waitUntil: "domcontentloaded" });
      await page.getByRole("button", { name: "New Game", exact: true }).click();
      await expect(page.locator("canvas")).toBeVisible();
      // The draw loop must survive while all artwork is unavailable.
      await page.waitForFunction(async () => {
        const entry = globalThis.document.querySelector(
          'script[type="module"]',
        );
        const { game } = await import(entry.src);
        return game.frameCount >= 3;
      });
      expect(errors).toEqual([]);
      await expect(page.locator(".battle-surface")).toHaveAttribute(
        "data-artwork",
        "loading",
      );
      releaseImages();
      await expect(page.locator(".battle-surface")).toHaveAttribute(
        "data-artwork",
        "ready",
      );
      expect(errors).toEqual([]);
    } finally {
      releaseImages();
      await page.unrouteAll({ behavior: "wait" });
    }
  });
}
