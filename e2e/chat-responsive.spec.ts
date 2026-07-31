import { expect, test } from "@playwright/test";

/**
 * Responsive characterization: chat sessions must own the viewport
 * on compact devices and remain a tall docked card on desktop.
 */
const VIEWPORTS = [
  { name: "iphone-se", width: 375, height: 667 },
  { name: "iphone-14", width: 390, height: 844 },
  { name: "pixel-7", width: 412, height: 915 },
  { name: "ipad-portrait", width: 768, height: 1024 },
  { name: "desktop", width: 1280, height: 800 },
] as const;

for (const vp of VIEWPORTS) {
  test.describe(`chat session @ ${vp.name}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    test("opens and fills the session surface", async ({ page }) => {
      await page.goto("/");

      const launcher = page.getByRole("button", {
        name: /abrir asesoría del inspector/i,
      });
      await expect(launcher).toBeVisible({ timeout: 20_000 });
      await launcher.click({ force: true });

      const dialog = page.getByRole("dialog", { name: /inspector/i });
      await expect(dialog).toBeVisible({ timeout: 10_000 });

      const isCompact = vp.width < 768;
      const session = page.locator(
        isCompact
          ? '[data-inspector-session="fullscreen"]'
          : '[data-inspector-session="card"]'
      );
      await expect(session).toBeVisible({ timeout: 5_000 });

      const box = await session.boundingBox();
      expect(box).toBeTruthy();

      if (isCompact) {
        expect(box!.width).toBeGreaterThanOrEqual(vp.width - 4);
        expect(box!.height).toBeGreaterThanOrEqual(vp.height * 0.9);
        await expect(
          page.getByRole("button", { name: /abrir asesoría del inspector/i })
        ).toHaveCount(0);
      } else {
        expect(box!.height).toBeGreaterThanOrEqual(280);
        expect(box!.width).toBeLessThanOrEqual(Math.min(vp.width, 430));
      }

      const input = page.getByPlaceholder(/busco un portátil/i);
      await expect(input).toBeEditable({ timeout: 10_000 });
      await expect(input).toBeInViewport();
    });
  });
}

test.describe("advisor live session", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("chat stage claims most of the phone viewport", async ({ page }) => {
    await page.goto("/advisor");
    await expect(
      page.getByRole("heading", { level: 1, name: /inspector/i })
    ).toBeVisible({ timeout: 15_000 });

    const shell = page.locator("[data-chat-session]").first();
    await expect(shell).toBeVisible();
    await expect
      .poll(async () => {
        return shell.evaluate((el) => {
          const r = el.getBoundingClientRect();
          return r.height;
        });
      })
      .toBeGreaterThanOrEqual(300);

    const input = page.getByPlaceholder(/contame qué buscás/i);
    await expect(input).toBeVisible();
    await expect(input).toBeInViewport();
  });
});
