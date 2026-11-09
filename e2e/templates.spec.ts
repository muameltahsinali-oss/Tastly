import { expect, test, type Page } from "@playwright/test";

/**
 * Journey E (rendering part) + responsive checks. Uses the development-only template
 * preview route with illustrative content, so it runs without a backend.
 */
const hasSupabase = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY));
const TEMPLATES = ["editorial", "vibrant", "luxury", "heritage"] as const;

async function noHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, "page must not scroll horizontally").toBeLessThanOrEqual(1);
}

for (const template of TEMPLATES) {
  for (const locale of ["ar", "en"] as const) {
    test(`${template} renders correctly in ${locale}`, async ({ page }) => {
      await page.goto(`/${locale}/dev/templates?t=${template}&cart=1`, { waitUntil: "networkidle" });
      const root = page.locator(`[dir="${locale === "ar" ? "rtl" : "ltr"}"][lang="${locale}"]`).first();
      await expect(root).toBeVisible();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(locale === "ar" ? "بيت الشبوط" : "Beit Al Shabout");
      await noHorizontalOverflow(page);

      // Category navigation is present and points at sections
      const firstSection = page.locator('section[id^="cat-"]').first();
      await expect(firstSection).toBeVisible();

      // Search filters products and reports no-results
      const search = page.getByRole("searchbox");
      await search.fill(locale === "ar" ? "كباب" : "kebab");
      await expect(page.locator('section[id^="cat-"]')).toHaveCount(1);
      await search.fill("zzzz-no-match");
      await expect(page.getByRole("status")).toBeVisible();
      await search.fill("");

      // Product details open in an accessible dialog with variants
      await page.getByRole("heading", { name: locale === "ar" ? "كباب عراقي" : "Iraqi Kebab", level: 3 }).first().click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await dialog.getByText(locale === "ar" ? "نفرين" : "Double").click();
      await expect(dialog.getByText(/17,000|17٬000/).first()).toBeVisible();
      await noHorizontalOverflow(page);
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
    });
  }
}

test("WhatsApp order cart computes totals", async ({ page }) => {
  await page.goto(`/en/dev/templates?t=editorial&cart=1`, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "Iraqi Kebab", level: 3 }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByText("Double").click();
  await dialog.getByRole("button", { name: "+" }).click(); // qty 2
  await dialog.getByRole("button", { name: /Add to order/ }).click();
  await page.getByRole("button", { name: /View order/ }).click();
  const cart = page.getByRole("dialog");
  await expect(cart.getByText("34,000 IQD").first()).toBeVisible();
  await expect(cart.getByRole("button", { name: /Send order on WhatsApp/ })).toBeVisible();
});

test("landing page has no horizontal overflow and switches language", async ({ page }) => {
  await page.goto("/en");
  await noHorizontalOverflow(page);
  await page.getByRole("link", { name: "العربية" }).first().click();
  await expect(page).toHaveURL(/\/ar$/);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await noHorizontalOverflow(page);
});

test("protected pages redirect signed-out users to login", async ({ page }) => {
  test.skip(!hasSupabase, "needs Supabase credentials");
  await page.goto("/en/dashboard/menu");
  await expect(page).toHaveURL(/\/en\/login\?next=/);
});

test("AI and analytics endpoints reject unauthenticated or malformed calls", async ({ request }) => {
  if (hasSupabase) {
    const ai = await request.post("/api/ai/extract", { multipart: { transcript: "tea 500" } });
    expect(ai.status()).toBe(401);
  }
  const ev = await request.post("/api/events", { data: { events: [] } });
  expect(ev.status()).toBe(400);
});
