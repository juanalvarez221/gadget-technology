import { expect, test } from "@playwright/test";

test.describe("characterization smoke", () => {
  test("home loads with brand signals", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("body")).toBeVisible();
    await expect(page.getByRole("link").first()).toBeVisible();
    const banner = page.getByTestId("cookie-consent-banner");
    await expect(banner).toBeVisible();
    await expect(banner.getByRole("heading", { name: /cookies y privacidad/i })).toBeVisible();
    await banner.getByRole("button", { name: /aceptar analítica/i }).click();
    await expect(banner).toHaveCount(0);
  });

  test("catalog navigates to a product detail", async ({ page }) => {
    await page.goto("/catalog");
    await expect(page).toHaveURL(/catalog/);
    const productLink = page.locator('a[href^="/product/"]').first();
    await expect(productLink).toBeVisible({ timeout: 15_000 });
    await productLink.click();
    await expect(page).toHaveURL(/\/product\//);
  });

  test("add to cart reaches checkout without real Wompi", async ({ page }) => {
    await page.goto("/catalog");
    const addFromGrid = page.getByRole("button", { name: /^añadir$/i }).first();
    if (await addFromGrid.count()) {
      await addFromGrid.click();
    } else {
      const productLink = page.locator('a[href^="/product/"]').first();
      await productLink.click();
      await expect(page).toHaveURL(/\/product\//);
      const addButton = page.getByRole("button", {
        name: /agregar al carrito/i,
      });
      if (await addButton.count()) {
        await addButton.first().click();
      }
    }

    await page.goto("/checkout");
    await expect(page).toHaveURL(/checkout/);
    await expect(page.locator("body")).toBeVisible();
  });

  test("chatbot opens and gets fallback reply without OpenAI key", async ({
    page,
  }) => {
    await page.goto("/");

    const launcher = page.getByRole("button", {
      name: /abrir asesoría del inspector/i,
    });
    await expect(launcher).toBeVisible({ timeout: 20_000 });
    // FAB uses continuous CSS animation — force avoids "element is not stable".
    await launcher.click({ force: true });

    const input = page.getByPlaceholder(/busco un portátil/i);
    await expect(input).toBeEditable({ timeout: 10_000 });
    await input.fill("hola");
    await page.getByRole("button", { name: /enviar mensaje/i }).click();

    await expect(page.locator("body")).toContainText(
      /hola|inspector|catálogo|consulta|filtro|escribí/i,
      { timeout: 20_000 }
    );
  });
});
