import { expect, test } from '@playwright/test';

test('Phase 6 Intelligence Center: RBAC, Overview, Advocacy Funnel, DiD Pilot Impact, Financial Simulator & National GTM / Fraud Control', async ({
  browser,
}) => {
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const page = await ctx.newPage();

  // 1. Login as National Admin and open Intelligence Center
  await page.goto('/login');
  await page.fill('#username', 'admin_national');
  await page.fill('#password', 'UdaanDemo!2026');
  await page.click('button[type="submit"]');

  await page.click('a[href="/admin/intelligence"]');
  await expect(
    page.locator('h1:has-text("Eurogrip Udaan Intelligence Center")'),
  ).toBeVisible();
  await expect(
    page.locator('text=Operational DB (Demo Records)').first(),
  ).toBeVisible();
  await expect(page.locator('text=Verified Workshops (In Scope)')).toBeVisible();

  // 2. Advocacy & Attribution Tab
  await page.click('button:has-text("Advocacy & Attribution")');
  await expect(
    page.locator(
      'text=Verified purchase attribution is NOT equivalent to incremental sales.',
    ),
  ).toBeVisible();
  await expect(
    page.locator('text=Referral-to-Purchase Conversion Funnel'),
  ).toBeVisible();

  // 3. Pilot Impact (DiD) Tab
  await page.click('button:has-text("Pilot Impact (DiD)")');
  await expect(page.locator('text=+80 tyres')).toBeVisible();
  await expect(page.locator('text=+10 pp')).toBeVisible();

  // 4. Financial Simulator Tab
  await page.click('button:has-text("Financial Simulator")');
  await expect(page.locator('text=29,090 max ws')).toBeVisible();
  await page.click('button:has-text("Save Scenario Version")');
  await expect(page.locator('text=Scenario version saved.')).toBeVisible();

  // 5. National GTM & Fraud Control Tab
  await page.click('button:has-text("National GTM & Fraud")');
  await expect(
    page.locator('text=National Expansion Readiness Stage-Gates'),
  ).toBeVisible();
  await expect(page.locator('text=FRD-DEMO-MH-001')).toBeVisible();
  await page.click('button:has-text("Review / Update Case")');
  await page.fill('input[placeholder="Review notes"]', 'Verified in Playwright E2E');
  await page.click('button:has-text("Submit Review")');
  await expect(page.locator('text=Verified in Playwright E2E')).toBeVisible();

  await ctx.close();
});
