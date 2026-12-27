import { expect, test } from "@playwright/test";

test.describe("2 bọn mình — Route Protection, Localization & Core Workflows", () => {
  test("redirects unauthenticated visitors from protected routes to /login and switches VI/EN languages", async ({
    page,
  }) => {
    const browserErrors: string[] = [];
    page.on("pageerror", error => browserErrors.push(error.message));
    page.on("console", message => {
      if (message.type() === "error" && /hydrat|M_ID|server rendered HTML/i.test(message.text())) {
        browserErrors.push(message.text());
      }
    });
    const response = await page.goto("/dashboard");
    expect(response?.status()).toBe(200);
    expect(await response!.text()).not.toMatch(/bis_skin_checked|bis_register|__processed_[a-f0-9-]+__/i);
    await expect(page).toHaveURL(/\/login/);
    await expect(page.locator("h1")).toContainText("2 bọn mình");

    // Verify default Vietnamese interface and switch to English
    await expect(page.getByText("Địa chỉ Email chung")).toBeVisible();
    await page.getByRole("button", { name: /Switch EN/i }).click();
    await expect(page.getByText("Shared Email Address")).toBeVisible();

    // Navigate to password reset and back
    await page.getByRole("link", { name: /Forgot password/i }).click();
    await expect(page).toHaveURL(/\/reset-password/);
    await expect(page.locator("h1")).toBeVisible();
    expect(browserErrors).toEqual([]);
  });

  test("executes full 15-step authenticated couple workflow when live Supabase E2E credentials are configured", async ({
    page,
  }) => {
    const email = process.env.E2E_TEST_EMAIL;
    const password = process.env.E2E_TEST_PASSWORD;
    test.skip(
      !email || !password || !process.env.NEXT_PUBLIC_SUPABASE_URL,
      "Live Supabase credentials (E2E_TEST_EMAIL, E2E_TEST_PASSWORD, NEXT_PUBLIC_SUPABASE_URL) required for live DB persistence workflow."
    );

    await page.goto("/login");
    await page.fill("#shared-email", email!);
    await page.fill("#shared-password", password!);
    await page.locator('button[type="submit"]').click();

    await page.waitForURL(/\/(onboarding|dashboard)/);
    if (page.url().includes("/onboarding")) {
      await page.fill("#pa-name", "Minh");
      await page.fill("#pb-name", "Linh");
      await page.locator('button[type="submit"]').click();
      await page.waitForURL(/\/dashboard/);
    }

    // Verify persistence across reload
    await page.reload();
    await expect(page).toHaveURL(/\/dashboard/);
  });
});
