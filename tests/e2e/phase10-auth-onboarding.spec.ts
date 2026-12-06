import path from 'path';
import { expect, test } from '@playwright/test';

const SHOTS_DIR = path.resolve(process.cwd(), 'docs', 'screenshots');

test('Phase 10 Registration, Onboarding, Approval, Localization & Branding', async ({
  browser,
}) => {
  const email = `e2e.mech.${Date.now()}@example.com`;
  const password = 'UdaanPhase10!StrongPass2026';

  // 1. Desktop landing, EN/HI/MR switching, and registration
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });
  const page = await ctx.newPage();

  await page.goto('/');
  await expect(
    page
      .locator('#about')
      .getByText('Mechanic ki tarakki, Eurogrip par bharosa.'),
  ).toBeVisible();
  await expect(page.locator('a:has-text("Get Started")')).toBeVisible();
  await page.screenshot({ path: path.join(SHOTS_DIR, 'phase10-01-landing.png') });

  // Switch EN -> HI -> MR -> EN on login page
  await page.click('a:has-text("Sign In")');
  await expect(page.locator('a:has-text("Create Account")')).toBeVisible();
  await page.selectOption('select[aria-label="Language selector"]', 'hi');
  await expect(page.locator('text=खाता बनाएं')).toBeVisible();
  await page.selectOption('select[aria-label="Language selector"]', 'mr');
  await expect(page.locator('text=खाते तयार करा')).toBeVisible();
  await page.selectOption('select[aria-label="Language selector"]', 'en');
  await page.screenshot({ path: path.join(SHOTS_DIR, 'phase10-02-login.png') });

  // Navigate to Create Account & register
  await page.click('a:has-text("Create Account")');
  await page.fill('#displayName', 'Phase 10 E2E Mechanic');
  await page.fill('#email', email);
  await page.fill('#reg-password', password);
  await page.fill('#reg-confirm', password);
  await page.check('input[type="checkbox"]');
  await page.screenshot({ path: path.join(SHOTS_DIR, 'phase10-03-register.png') });
  await page.click('button[type="submit"]');

  await page.waitForURL('**/onboarding');
  await expect(page.locator('h1:has-text("Stakeholder Onboarding")')).toBeVisible();

  // Submit Mechanic Workshop application in Maharashtra region
  await page.selectOption('main select >> nth=0', {
    label: 'Maharashtra (Demo)',
  });
  await page.fill('input >> nth=0', 'Phase 10 E2E Garage');
  await page.fill('input >> nth=1', 'Rohan Deshmukh');
  await page.fill('input >> nth=2', '9820055511');
  await page.fill('input >> nth=3', 'Pune');
  await page.fill('input >> nth=4', 'FC Road, Pune');
  await page.screenshot({ path: path.join(SHOTS_DIR, 'phase10-04-onboarding.png') });
  await page.click('button:has-text("Submit Application")');
  await expect(page.locator('text=Pending Review')).toBeVisible();

  // Check Account Settings page on mobile viewport
  await page.setViewportSize({ width: 390, height: 844 });
  await page.click('a[href="/account"]');
  await expect(page.locator('h1:has-text("Account Settings")')).toBeVisible();
  await page.screenshot({ path: path.join(SHOTS_DIR, 'phase10-05-account.png') });
  await ctx.close();

  // 2. Regional Admin approves the mechanic onboarding application
  const adminCtx = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });
  const adminPage = await adminCtx.newPage();
  await adminPage.goto('/login');
  await adminPage.fill('#username', 'admin_mh');
  await adminPage.fill('#password', 'UdaanDemo!2026');
  await adminPage.click('button[type="submit"]');
  await adminPage.waitForURL('**/regional');
  await adminPage.click('a[href="/regional/applications"]');
  await expect(adminPage.locator('text=Phase 10 E2E Garage')).toBeVisible();
  await adminPage.click('button:has-text("Approve")');
  await expect(adminPage.locator('text=Approved').first()).toBeVisible();
  await adminCtx.close();

  // 3. Approved mechanic logs in and reaches mobile mechanic dashboard + Growth Passport
  const mechCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const mechPage = await mechCtx.newPage();
  await mechPage.goto('/login');
  await mechPage.fill('#username', email);
  await mechPage.fill('#password', password);
  await mechPage.click('button[type="submit"]');
  await mechPage.waitForURL('**/m');
  await expect(mechPage.locator('text=Phase 10 E2E Garage')).toBeVisible();
  await mechPage.click('a[href="/m/passport"]');
  await expect(mechPage.locator('text=Growth Passport').first()).toBeVisible();
  await mechPage.goto('/invite/accept');
  await expect(
    mechPage.locator('h1:has-text("Accept Stakeholder Invitation")'),
  ).toBeVisible();
  await mechCtx.close();
});
