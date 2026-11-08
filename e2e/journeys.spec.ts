import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

/**
 * Critical journeys A–F against a real (non-production!) Supabase project.
 * B and C additionally need GEMINI_API_KEY. Skipped with a reason otherwise.
 */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const service = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
const hasSupabase = Boolean(url && service && (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY));
const hasGemini = Boolean(process.env.GEMINI_API_KEY);

test.describe.configure({ mode: "serial" });
test.skip(!hasSupabase, "Supabase credentials not configured — journeys A–F skipped");
// Journeys mutate data; run them once (desktop) rather than per viewport.
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "desktop", "journeys run once, in the desktop project");
});

const run = Date.now().toString(36);
const owner = { email: `e2e-a-${run}@example.com`, password: `E2e!pass-${run}`, name: "Rana" };
const other = { email: `e2e-b-${run}@example.com`, password: `E2e!pass-${run}`, name: "Omar" };
const slug = `e2e-grill-${run}`;

function admin() {
  return createClient(url!, service!, { auth: { persistSession: false } });
}

async function login(page: Page, who: { email: string; password: string }) {
  await page.goto("/en/login");
  await page.getByLabel("Email").fill(who.email);
  await page.getByLabel("Password").fill(who.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/(onboarding|dashboard)/, { timeout: 30_000 });
}

test.beforeAll(async ({}, info) => {
  if (info.project.name !== "desktop") return;
  // Email confirmation is a Supabase-side email flow; tests create confirmed users directly.
  for (const u of [owner, other]) {
    const { error } = await admin().auth.admin.createUser({ email: u.email, password: u.password, email_confirm: true, user_metadata: { full_name: u.name } });
    if (error) throw error;
  }
});

test.afterAll(async () => {
  const { data } = await admin().auth.admin.listUsers({ perPage: 200 });
  for (const u of data.users.filter((x) => x.email?.includes(`-${run}@`))) await admin().auth.admin.deleteUser(u.id);
});

test("A: new restaurant onboarding → publish → public menu", async ({ page }) => {
  await login(page, owner);
  await expect(page).toHaveURL(/\/en\/onboarding/);

  // Step 1 — business
  await page.getByLabel("Name in English").fill("E2E Grill House");
  await page.getByLabel("Name in Arabic").fill("مشويات التجربة");
  await page.getByLabel("Menu link").fill(slug);
  await page.getByRole("button", { name: "Continue" }).click();
  // Step 2 — languages (defaults) — progress persisted
  await expect(page.getByRole("heading", { name: "Languages & currency" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Languages & currency" })).toBeVisible(); // resumed
  await page.getByRole("button", { name: "Continue" }).click();
  // Step 3 — template
  await page.getByRole("radio", { name: /Luxury Dark/ }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  // Step 4 — manual products
  await page.getByRole("button", { name: /Type them in/ }).click();
  await page.getByLabel("Category").fill("Grills");
  await page.getByLabel("Product name 1").fill("Lamb Kebab");
  await page.getByLabel("Price 1").fill("9,000");
  await page.getByLabel("Product name 2").fill("Chicken Tikka");
  await page.getByLabel("Price 2").fill("8000");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("2 products in your menu")).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  // Step 5 — publish
  await page.getByRole("button", { name: "Publish menu" }).click();
  await expect(page.getByText("Your menu is live!")).toBeVisible();
  await expect(page.getByRole("img", { name: /QR code/ })).toBeVisible();
  await page.getByRole("button", { name: "Go to dashboard" }).click();
  await expect(page).toHaveURL(/\/en\/dashboard$/);

  await page.goto(`/en/m/${slug}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("E2E Grill House");
  await expect(page.getByText("Lamb Kebab")).toBeVisible();
  await expect(page.getByText("9,000 IQD")).toBeVisible();
});

test("D: analytics collects real events and the dashboard reflects them", async ({ page, context }) => {
  const guest = await context.newPage();
  await guest.goto(`/en/m/${slug}?src=qr`);
  await guest.getByRole("heading", { name: "Lamb Kebab", level: 3 }).click();
  await guest.keyboard.press("Escape");
  await guest.getByRole("searchbox").fill("kebab");
  await guest.waitForTimeout(1500);
  await guest.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await guest.close(); // pagehide flushes the beacon
  await page.waitForTimeout(1500);

  await login(page, owner);
  await page.goto("/en/dashboard/analytics?range=today");
  await expect(page.getByText("Menu views").first()).toBeVisible();
  const views = page.locator("text=Menu views").first().locator("xpath=following-sibling::p[1]");
  await expect(views).toHaveText(/^[1-9]/);
  await expect(page.getByText("Lamb Kebab").first()).toBeVisible();
});

test("E: switching templates preserves menu data in both languages", async ({ page }) => {
  await login(page, owner);
  await page.goto("/en/dashboard/design");
  await page.getByRole("radio", { name: /Classic Heritage/ }).click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Design saved")).toBeVisible();
  for (const locale of ["en", "ar"]) {
    await page.goto(`/${locale}/m/${slug}`);
    await expect(page.getByText("Lamb Kebab")).toBeVisible(); // English name falls back in Arabic
    await expect(page.locator(`[dir="${locale === "ar" ? "rtl" : "ltr"}"]`).first()).toBeVisible();
  }
});

test("F: tenant isolation through the app", async ({ page }) => {
  await login(page, other);
  await expect(page).toHaveURL(/onboarding/); // B has no restaurant; cannot see A's dashboard
  await page.goto("/en/dashboard/menu");
  await expect(page).toHaveURL(/onboarding/);
  await expect(page.getByText("Lamb Kebab")).toHaveCount(0);
});

test("B: voice import (typed transcript) → review → edit → import", async ({ page }) => {
  test.skip(!hasGemini, "GEMINI_API_KEY not configured");
  await login(page, owner);
  await page.goto("/en/dashboard/import?tab=voice");
  await page.getByLabel("Transcript").fill("Classic burger 7500 dinars, chicken burger 6500, and fries 2500");
  await page.getByRole("button", { name: "Extract products" }).click();
  await expect(page.getByText("Review before importing")).toBeVisible({ timeout: 60_000 });
  const firstPrice = page.getByLabel("Price").first();
  await firstPrice.fill("8000");
  await page.getByRole("button", { name: /Import \d+ products/ }).click();
  await expect(page.getByText(/products added to your menu/)).toBeVisible();
  const { data } = await admin().from("products").select("name_en, price").ilike("name_en", "%burger%");
  expect((data ?? []).length).toBeGreaterThanOrEqual(2);
});

test("C: image import → review → import", async ({ page }) => {
  test.skip(!hasGemini, "GEMINI_API_KEY not configured");
  const sharp = (await import("sharp")).default;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500"><rect width="100%" height="100%" fill="white"/>
    <text x="40" y="80" font-size="44" font-family="Arial">DESSERTS</text>
    <text x="40" y="170" font-size="34" font-family="Arial">Kunafa ........ 4,000</text>
    <text x="40" y="240" font-size="34" font-family="Arial">Baklava ....... 3,500</text></svg>`;
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  await login(page, owner);
  await page.goto("/en/dashboard/import?tab=image");
  await page.locator('input[type="file"]').setInputFiles({ name: "menu.png", mimeType: "image/png", buffer: png });
  await page.getByRole("button", { name: "Extract products" }).click();
  await expect(page.getByText("Review before importing")).toBeVisible({ timeout: 90_000 });
  await page.getByRole("button", { name: /Import \d+ products/ }).click();
  await expect(page.getByText(/products added to your menu/)).toBeVisible();
  const { data } = await admin().from("products").select("name_en, price").in("name_en", ["Kunafa", "Baklava"]);
  expect((data ?? []).map((p) => Number(p.price)).sort()).toEqual([3500, 4000]);
});

