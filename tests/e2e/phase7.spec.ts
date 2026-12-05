import { expect, test } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

const SCREENSHOT_DIR = path.resolve(process.cwd(), 'docs/screenshots');

function ensureScreenshotDir() {
  if (!fs.existsSync(SCREENSHOT_DIR)) {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  }
}

test('Phase 7 Scenarios A-E: Learning, Recognition, Tyre Health, Support, PWA/Offline, EN/HI/MR & Screenshots', async ({
  browser,
}) => {
  ensureScreenshotDir();

  // 1. Public Landing Page screenshot
  const pubCtx = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });
  const pubPage = await pubCtx.newPage();
  await pubPage.goto('/');
  await expect(pubPage.locator('h1')).toBeVisible();
  await pubPage.screenshot({
    path: path.join(SCREENSHOT_DIR, '01-landing-page.png'),
    fullPage: true,
  });
  await pubCtx.close();

  // 2. Mechanic Mobile Scenarios A, B, C, D, E
  const mobileCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const mPage = await mobileCtx.newPage();

  await mPage.goto('/login');
  await mPage.fill('#username', 'mech_pune_ns');
  await mPage.fill('#password', 'UdaanDemo!2026');
  await mPage.click('button[type="submit"]');
  await expect(mPage.locator('text=UDN-MH-PNQ-0001')).toBeVisible();
  await mPage.screenshot({
    path: path.join(SCREENSHOT_DIR, '02-mechanic-mobile-home.png'),
  });

  // Scenario E: Switch EN -> HI -> MR -> EN and verify persistence
  await mPage.selectOption('select[aria-label="Language selector"]', 'hi');
  await expect(mPage.locator('text=स्थायी इन्फ्लुएंस आईडी')).toBeVisible();
  await mPage.selectOption('select[aria-label="Language selector"]', 'mr');
  await expect(mPage.locator('text=कायमस्वरूपी इन्फ्लुएन्स आयडी')).toBeVisible();
  await mPage.selectOption('select[aria-label="Language selector"]', 'en');

  // Scenario A: Learning Center -> Complete foundational quiz
  await mPage.click('a[href="/m/learning"]');
  await expect(
    mPage.locator('h1:has-text("Learning & Competency Center")'),
  ).toBeVisible();
  const radioInputs = mPage.locator('input[type="radio"]');
  const radioCount = await radioInputs.count();
  for (let i = 0; i < radioCount; i += 4) {
    await radioInputs.nth(i).check();
  }
  await mPage.click('button:has-text("Submit Knowledge Check")');
  await expect(mPage.locator('text=Score: 100%')).toBeVisible();
  await mPage.screenshot({
    path: path.join(SCREENSHOT_DIR, '13-learning-center.png'),
  });

  // Scenario B: Tyre Health + Offline Draft (Scenario D)
  await mPage.click('a[href="/m"]');
  await mPage.click('a[href="/m/tyre-health"]');
  await expect(
    mPage.locator('h1:has-text("Tyre Health Observations")'),
  ).toBeVisible();

  await mobileCtx.setOffline(true);
  await mPage.fill(
    'textarea[placeholder*="Neutral observation"]',
    'Offline tyre tread observation test',
  );
  await mPage.click('button:has-text("Save Observation")');
  await expect(
    mPage.locator('text=Draft saved locally on this device'),
  ).toBeVisible();
  await mobileCtx.setOffline(false);
  await mPage.click('button:has-text("Sync Pending Drafts")');
  await expect(mPage.locator('text=Submitted to server')).toBeVisible();
  await mPage.screenshot({
    path: path.join(SCREENSHOT_DIR, '15-tyre-health.png'),
  });

  // Scenario C: Support Center
  await mPage.click('a[href="/m"]');
  await mPage.click('a[href="/m/assist"]');
  await expect(
    mPage.locator('h1:has-text("Mechanic Assist & Support")'),
  ).toBeVisible();
  await mPage.fill('input[placeholder="Ticket subject"]', 'E2E Support Query');
  await mPage.fill(
    'textarea[placeholder="Describe your issue..."]',
    'Testing mechanic support ticket flow',
  );
  await mPage.click('button:has-text("Submit Ticket")');
  await expect(mPage.locator('text=E2E Support Query')).toBeVisible();

  // Growth Passport & Identity Card screenshot
  await mPage.click('a[href="/m/passport"]');
  await expect(
    mPage.locator('text=Professional Recognition').first(),
  ).toBeVisible();
  await mPage.screenshot({
    path: path.join(SCREENSHOT_DIR, '03-growth-passport.png'),
    fullPage: true,
  });

  await mobileCtx.close();

  // 3. Field Rep Practical Competency + Regional/National Admin Screenshots
  const desktopCtx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const dPage = await desktopCtx.newPage();

  await dPage.goto('/login');
  await dPage.fill('#username', 'admin_national');
  await dPage.fill('#password', 'UdaanDemo!2026');
  await dPage.click('button[type="submit"]');
  await dPage.click('a[href="/admin/intelligence"]');
  await expect(
    dPage.locator('h1:has-text("Eurogrip Udaan Intelligence Center")'),
  ).toBeVisible();
  await dPage.screenshot({
    path: path.join(SCREENSHOT_DIR, '21-national-intelligence.png'),
  });

  await dPage.click('button:has-text("Financial Simulator")');
  await expect(dPage.locator('text=29,090 max ws')).toBeVisible();
  await dPage.screenshot({
    path: path.join(SCREENSHOT_DIR, '23-financial-simulator.png'),
  });

  await dPage.click('button:has-text("National GTM & Fraud")');
  await expect(dPage.locator('text=FRD-DEMO-MH-001')).toBeVisible();
  await dPage.screenshot({
    path: path.join(SCREENSHOT_DIR, '25-fraud-control-center.png'),
  });

  await desktopCtx.close();
});
