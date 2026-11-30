import { expect, test } from '@playwright/test';

test('Phase 5 Scenarios A, B, C: Referral QR -> Public /r/:token -> Dealer Redeem -> MH Verify -> Stocking Self-Sale -> Reversal', async ({
  browser,
}) => {
  const suffix = Date.now().toString().slice(-6);

  // Scenario A: Non-stocking mechanic generates referral & QR code on mobile
  const mobileCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const mPage = await mobileCtx.newPage();

  await mPage.goto('/login');
  await mPage.fill('#username', 'mech_pune_ns');
  await mPage.fill('#password', 'UdaanDemo!2026');
  await mPage.click('button[type="submit"]');
  await mPage.click('a[href="/m/refer"]');

  await mPage.click('button:has-text("Generate Referral QR & Link")');
  await expect(mPage.locator('svg').first()).toBeVisible();
  const publicUrl = (await mPage
    .locator('a:has-text("Open Public Page")')
    .getAttribute('href'))!;
  expect(publicUrl).toMatch(/\/r\/[a-f0-9]{32}$/);

  // Separate unauthenticated browser context views /r/:token
  const publicCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const pubPage = await publicCtx.newPage();
  await pubPage.goto(publicUrl);
  await expect(
    pubPage.locator('text=Ramesh Puncture & Repair (Demo)'),
  ).toBeVisible();
  await expect(
    pubPage.locator('text=Participating Dealer Hubs'),
  ).toBeVisible();
  await publicCtx.close();

  await mPage.click('button[aria-label="Sign Out"]');

  // Desktop: Pune Dealer redeems referral & submits invoice
  const desktopCtx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const dPage = await desktopCtx.newPage();
  await dPage.goto('/login');
  await dPage.fill('#username', 'dealer_pune');
  await dPage.fill('#password', 'UdaanDemo!2026');
  await dPage.click('button[type="submit"]');
  await dPage.click('a[href="/dealer/referrals"]');

  await dPage.locator('button:has-text("Select Code")').first().click();
  await dPage.fill(
    'input[aria-label="Customer invoice number"]',
    `INV-E2E-${suffix}`,
  );
  await dPage.selectOption('select[aria-label="Purchased tyre SKU"]', {
    index: 1,
  });
  await dPage.click('button:has-text("Submit Purchase Evidence")');
  await expect(
    dPage.locator('text=PENDING_VERIFICATION').first(),
  ).toBeVisible();
  await dPage.click('button:has-text("Sign Out")');

  // MH Regional Admin verifies purchase
  await dPage.fill('#username', 'admin_mh');
  await dPage.fill('#password', 'UdaanDemo!2026');
  await dPage.click('button[type="submit"]');
  await dPage.click('a[href="/regional/advocacy"]');
  await dPage.locator('button:has-text("Verify Purchase")').first().click();
  await expect(
    dPage.locator('text=Purchase verify completed.'),
  ).toBeVisible();

  // Scenario C: Reverse the verified purchase
  await dPage.locator('button:has-text("Reverse Purchase")').first().click();
  await expect(
    dPage.locator('text=Purchase reverse completed.'),
  ).toBeVisible();
  await dPage.click('button:has-text("Sign Out")');

  // Scenario B: Stocking mechanic submits self-sale (2 units)
  await mPage.fill('#username', 'mech_pune_s');
  await mPage.fill('#password', 'UdaanDemo!2026');
  await mPage.click('button[type="submit"]');
  await mPage.click('a[href="/m/refer"]');
  await mPage.fill(
    'input[aria-label="Self-sale invoice number"]',
    `INV-SS-E2E-${suffix}`,
  );
  await mPage.selectOption('select[aria-label="Self-sale product"]', {
    index: 1,
  });
  await mPage.fill('input[aria-label="Self-sale quantity"]', '2');
  await mPage.click('button:has-text("Submit Self-Sale for Review")');
  await expect(
    mPage.locator('text=Self-sale evidence submitted'),
  ).toBeVisible();

  // MH Admin verifies stocking self-sale
  await dPage.fill('#username', 'admin_mh');
  await dPage.fill('#password', 'UdaanDemo!2026');
  await dPage.click('button[type="submit"]');
  await dPage.click('a[href="/regional/advocacy"]');
  await dPage.locator('button:has-text("Verify Purchase")').first().click();
  await expect(
    dPage.locator('text=Purchase verify completed.'),
  ).toBeVisible();

  await desktopCtx.close();
  await mobileCtx.close();
});
