import { expect, test } from '@playwright/test';

test('Phase 2 Golden Demonstration: Dealer onboarding -> verify -> assessment -> Mechanic mobile passport -> Regional isolation', async ({
  browser,
}) => {
  const suffix = Date.now().toString().slice(-6);
  const workshopName = `E2E Puncture Works ${suffix}`;
  const mechUsername = `mech_e2e_${suffix}`;

  // 1. Desktop context: Pune dealer logs in, registers & verifies non-stocking workshop
  const desktopCtx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const page = await desktopCtx.newPage();

  await page.goto('/login');
  await page.fill('#username', 'dealer_pune');
  await page.fill('#password', 'UdaanDemo!2026');
  await page.click('button[type="submit"]');
  await expect(page).toHaveURL(/\/dealer/);

  // Register non-stocking workshop (3-step form)
  await page.click('text=+ Register Workshop');
  await expect(page).toHaveURL(/\/dealer\/register/);
  await page.fill('#ws-name', workshopName);
  await page.fill('#ws-owner', 'Raju Demo');
  await page.fill('#ws-phone', `9833${suffix}`);
  await page.click('button:has-text("Continue")');

  await page.selectOption('#ws-hub', { index: 1 });
  await page.fill('#ws-address', 'Demo Market Road, Pune');
  await page.fill('#ws-mech-user', mechUsername);
  await page.click('button:has-text("Continue")');

  await page.click('button:has-text("Submit Registration")');
  await expect(page).toHaveURL(/\/dealer\/workshops\/.+/);
  const workshopUrl = page.url();
  const workshopId = workshopUrl.split('/').pop()!;

  // Verify workshop -> generates permanent Influence ID & Growth Passport
  await page.click('button:has-text("Verify Workshop")');
  await expect(page.locator('text=UDN-MH-')).toBeVisible();

  // Record needs assessment (worn pressure gauge + missing tyre lever)
  await page.click('button:has-text("Record Needs Assessment")');
  await page.selectOption('#existing-tool', { label: 'Air Pressure Gauge' });
  await page.selectOption('#existing-cond', 'WORN');
  await page.selectOption('#missing-tool', { label: 'Tyre Lever Set (Pair)' });
  await page.fill(
    '#priority-req',
    'Replacement pressure gauge and tyre lever set',
  );
  await page.fill(
    '#expected-benefit',
    'Accurate air checks and safe tubeless mounting',
  );
  await page.click('button:has-text("Save Assessment")');
  await expect(page.locator(`text=${workshopName}`)).toBeVisible();

  // Reload to prove PostgreSQL persistence
  await page.reload();
  await expect(page.locator(`text=${workshopName}`)).toBeVisible();

  // Logout dealer
  await page.click('button:has-text("Sign Out")');
  await expect(page).toHaveURL(/\/login/);

  // 2. Mobile context (390x844): Newly registered mechanic logs in and views Growth Passport
  const mobileCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const mobilePage = await mobileCtx.newPage();
  await mobilePage.goto('/login');
  await mobilePage.fill('#username', mechUsername);
  await mobilePage.fill('#password', 'UdaanDemo!2026');
  await mobilePage.click('button[type="submit"]');
  await expect(mobilePage).toHaveURL(/\/m/);
  await expect(mobilePage.getByText(workshopName, { exact: true })).toBeVisible();

  await mobilePage.click('a[href="/m/passport"]');
  await expect(mobilePage.locator('text=UDN-MH-').first()).toBeVisible();
  await expect(mobilePage.locator('text=Air Pressure Gauge')).toBeVisible();
  await expect(mobilePage.locator('text=Tyre Lever Set (Pair)')).toBeVisible();

  // Switch language to Marathi & back to English
  await mobilePage.selectOption('select[aria-label="Language selector"]', 'mr');
  await expect(mobilePage.locator('text=ग्रोथ पासपोर्ट')).toBeVisible();
  await mobilePage.selectOption('select[aria-label="Language selector"]', 'en');
  await mobilePage.click('button[aria-label="Sign Out"]');
  await expect(mobilePage).toHaveURL(/\/login/);
  await mobileCtx.close();

  // 3. Maharashtra Regional Admin views new workshop; Karnataka Regional Admin is denied
  await page.fill('#username', 'admin_mh');
  await page.fill('#password', 'UdaanDemo!2026');
  await page.click('button[type="submit"]');
  await expect(page).toHaveURL(/\/regional/);
  await expect(page.locator(`text=${workshopName}`)).toBeVisible();
  await page.click('button:has-text("Sign Out")');

  await page.fill('#username', 'admin_ka');
  await page.fill('#password', 'UdaanDemo!2026');
  await page.click('button[type="submit"]');
  await expect(page).toHaveURL(/\/regional/);
  await expect(page.locator(`text=${workshopName}`)).toHaveCount(0);
  await page.goto(`/regional/workshops/${workshopId}`);
  await expect(page.locator('text=Access Denied')).toBeVisible();

  await desktopCtx.close();
});
