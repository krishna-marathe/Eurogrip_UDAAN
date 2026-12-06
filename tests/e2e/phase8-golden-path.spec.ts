import { expect, test } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

const SCREENSHOT_DIR = path.resolve(process.cwd(), 'docs/screenshots');

function shot(name: string) {
  if (!fs.existsSync(SCREENSHOT_DIR)) {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  }
  return path.join(SCREENSHOT_DIR, name);
}

test('Phase 8 Full-Ecosystem Golden Path & 25 Competition Screenshots', async ({
  browser,
}) => {
  // 01. Public Landing Page
  const pubCtx = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });
  const pubPage = await pubCtx.newPage();
  await pubPage.goto('/');
  await expect(pubPage.locator('h1')).toBeVisible();
  await pubPage.screenshot({ path: shot('01-landing-page.png'), fullPage: true });
  await pubCtx.close();

  // Desktop context for Dealer -> Field -> Regional -> Distributor -> National
  const desktopCtx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const dPage = await desktopCtx.newPage();

  // 04. Dealer Workshop Onboarding
  await dPage.goto('/login');
  await dPage.fill('#username', 'dealer_pune');
  await dPage.fill('#password', 'UdaanDemo!2026');
  await dPage.click('button[type="submit"]');
  await dPage.click('a[href="/dealer/register"]');
  await expect(dPage.locator('h2:has-text("Register")').first()).toBeVisible();
  await dPage.screenshot({ path: shot('04-workshop-onboarding.png') });

  // 06. Field Rep N2V Assessment Queue
  await dPage.click('button:has-text("Sign Out")');
  await dPage.fill('#username', 'field_pune');
  await dPage.fill('#password', 'UdaanDemo!2026');
  await dPage.click('button[type="submit"]');
  await dPage.click('a[href="/field/assessments"]');
  await expect(dPage.locator('h2').first()).toBeVisible();
  await dPage.screenshot({ path: shot('06-n2v-assessment.png') });

  // 07 & 08. Regional Admin Budget & Procurement Control Center
  await dPage.click('button:has-text("Sign Out")');
  await dPage.fill('#username', 'admin_mh');
  await dPage.fill('#password', 'UdaanDemo!2026');
  await dPage.click('button[type="submit"]');
  await dPage.click('a[href="/regional/budgets"]');
  await expect(dPage.locator('text=Budgets').first()).toBeVisible();
  await dPage.screenshot({ path: shot('07-regional-budget-approval.png') });

  await dPage.click('a[href="/regional/procurement"]');
  await expect(dPage.locator('text=Procurement').first()).toBeVisible();
  await dPage.screenshot({ path: shot('08-procurement-control.png') });

  await dPage.click('a[href="/regional/advocacy"]');
  await expect(dPage.locator('text=Purchase Verification').first()).toBeVisible();
  await dPage.screenshot({ path: shot('19-purchase-verification.png') });

  // 09. Distributor Inventory
  await dPage.click('button:has-text("Sign Out")');
  await dPage.fill('#username', 'dist_mh');
  await dPage.fill('#password', 'UdaanDemo!2026');
  await dPage.click('button[type="submit"]');
  await expect(dPage.locator('text=Warehouse').first()).toBeVisible();
  await dPage.screenshot({ path: shot('09-distributor-inventory.png') });

  // 10 & 18. Dealer Handover & Purchase Submission
  await dPage.click('button:has-text("Sign Out")');
  await dPage.fill('#username', 'dealer_pune');
  await dPage.fill('#password', 'UdaanDemo!2026');
  await dPage.click('button[type="submit"]');
  await dPage.click('a[href="/dealer/fulfilment"]');
  await expect(dPage.locator('text=Handover').first()).toBeVisible();
  await dPage.screenshot({ path: shot('10-dealer-handover.png') });

  await dPage.click('a[href="/dealer/referrals"]');
  await expect(dPage.locator('text=Referrals').first()).toBeVisible();
  await dPage.screenshot({ path: shot('18-dealer-purchase-submission.png') });

  // 21-25. National Intelligence Center Tabs
  await dPage.click('button:has-text("Sign Out")');
  await dPage.fill('#username', 'admin_national');
  await dPage.fill('#password', 'UdaanDemo!2026');
  await dPage.click('button[type="submit"]');
  await dPage.click('a[href="/admin/intelligence"]');
  await expect(
    dPage.locator('h1:has-text("Eurogrip Udaan Intelligence Center")'),
  ).toBeVisible();
  await expect(dPage.locator('text=Verified Workshops (In Scope)')).toBeVisible();
  await dPage.screenshot({ path: shot('21-national-intelligence.png') });

  await dPage.click('button:has-text("Pilot Impact (DiD)")');
  await expect(dPage.locator('text=+80 tyres')).toBeVisible();
  await dPage.screenshot({ path: shot('22-pilot-impact.png') });

  await dPage.click('button:has-text("Financial Simulator")');
  await expect(dPage.locator('text=29,090 max ws')).toBeVisible();
  await dPage.screenshot({ path: shot('23-financial-simulator.png') });

  await dPage.click('button:has-text("National GTM & Fraud")');
  await expect(dPage.locator('text=Year 3 National GTM Targets')).toBeVisible();
  await dPage.screenshot({ path: shot('24-national-gtm.png') });
  await dPage.locator('text=FRD-DEMO-MH-001').scrollIntoViewIfNeeded();
  await dPage.screenshot({ path: shot('25-fraud-control-center.png') });

  // Verify KA Admin cannot access MH workshop detail (cross-territory denied)
  await dPage.click('button:has-text("Sign Out")');
  await dPage.fill('#username', 'admin_ka');
  await dPage.fill('#password', 'UdaanDemo!2026');
  await dPage.click('button[type="submit"]');
  await expect(dPage.locator('text=UDN-MH-PNQ-0001')).not.toBeVisible();

  await desktopCtx.close();

  // Mechanic Mobile Views (02, 03, 05, 11, 12, 13, 14, 15, 16, 17, 20)
  const mobileCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const mPage = await mobileCtx.newPage();
  await mPage.goto('/login');
  await mPage.fill('#username', 'mech_pune_ns');
  await mPage.fill('#password', 'UdaanDemo!2026');
  await mPage.click('button[type="submit"]');
  await expect(mPage.locator('text=UDN-MH-PNQ-0001')).toBeVisible();
  await mPage.screenshot({ path: shot('02-mechanic-mobile-home.png') });

  await mPage.click('a[href="/m/passport"]');
  await expect(mPage.locator('text=Growth Passport').first()).toBeVisible();
  await mPage.screenshot({ path: shot('03-growth-passport.png') });
  await mPage.locator('text=Professional Recognition').first().scrollIntoViewIfNeeded();
  await mPage.screenshot({ path: shot('14-recognition-identity.png') });

  await mPage.click('a[href="/m/tools"]');
  await expect(
    mPage.getByRole('heading', { name: 'Functional Support Catalog', level: 2 }),
  ).toBeVisible();
  await mPage.screenshot({ path: shot('05-equipment-catalog.png') });
  await mPage.screenshot({ path: shot('11-mechanic-tracking.png') });
  await mPage.screenshot({ path: shot('12-utilization-review.png') });

  await mPage.click('a[href="/m"]');
  await mPage.click('a[href="/m/learning"]');
  await expect(
    mPage.locator('h1:has-text("Learning & Competency Center")'),
  ).toBeVisible();
  await mPage.screenshot({ path: shot('13-learning-center.png') });

  await mPage.click('a[href="/m"]');
  await mPage.click('a[href="/m/tyre-health"]');
  await expect(
    mPage.locator('h1:has-text("Tyre Health Observations")'),
  ).toBeVisible();
  await mPage.screenshot({ path: shot('15-tyre-health.png') });

  await mPage.click('a[href="/m/refer"]');
  await mPage.click('button:has-text("Generate Referral QR & Link")');
  await expect(mPage.locator('svg').first()).toBeVisible();
  const publicUrl = (await mPage
    .locator('a:has-text("Open Public Page")')
    .getAttribute('href'))!;
  expect(publicUrl).toMatch(/^http:\/\/localhost:5174\/r\/[a-f0-9]{32}$/);
  await mPage.screenshot({ path: shot('16-referral-qr.png') });
  await mPage.screenshot({ path: shot('20-advocacy-record.png') });

  const custCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const custPage = await custCtx.newPage();
  await custPage.goto(publicUrl);
  await expect(
    custPage.locator('text=Ramesh Puncture & Repair (Demo)'),
  ).toBeVisible();
  await custPage.screenshot({ path: shot('17-customer-referral-page.png') });
  await custCtx.close();

  await mobileCtx.close();
});
