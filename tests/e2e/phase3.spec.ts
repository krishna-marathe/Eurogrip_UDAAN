import { expect, test } from '@playwright/test';

test('Phase 3 Golden Demonstration: Mechanic request -> Field N2V 91/100 -> MH Admin approve ₹750 (₹5,000 -> ₹4,250) -> Mechanic Passport -> KA denied', async ({
  browser,
}) => {
  // 1. Mobile (390x844): Verified Pune non-stocking mechanic requests ₹750 tool
  const mobileCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const mPage = await mobileCtx.newPage();

  await mPage.goto('/login');
  await mPage.fill('#username', 'mech_pune_ns');
  await mPage.fill('#password', 'UdaanDemo!2026');
  await mPage.click('button[type="submit"]');
  await expect(mPage).toHaveURL(/\/m/);

  await mPage.click('a[href="/m/passport"]');
  await expect(mPage.locator('text=UDN-MH-PNQ-0001').first()).toBeVisible();

  await mPage.click('a[href="/m/tools"]');
  await expect(
    mPage
      .locator('text=Two-Wheeler Bead Seater & Rim Protector Kit (Demo)')
      .first(),
  ).toBeVisible();

  // Click Request Support on the ₹750 golden tool card
  const toolCard = mPage
    .locator('div.rounded-lg.border', {
      hasText: 'Two-Wheeler Bead Seater & Rim Protector Kit (Demo)',
    })
    .filter({ has: mPage.locator('button:has-text("Request Support")') })
    .first();
  await toolCard.locator('button:has-text("Request Support")').click();

  await mPage.fill('#req-reason', 'Need bead seater kit for tubeless tyres');
  await mPage.fill('#req-util', '15 two-wheelers per day');
  await mPage.fill('#req-benefit', 'Safer mounting without rim damage');
  await mPage.click('button:has-text("Submit Support Request")');
  await expect(
    mPage.locator('text=Support request submitted!'),
  ).toBeVisible();
  await mPage.click('button[aria-label="Sign Out"]');

  // 2. Desktop (1440x900): Field Rep completes 5,5,4,4,3 -> 91/100
  const desktopCtx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const dPage = await desktopCtx.newPage();

  await dPage.goto('/login');
  await dPage.fill('#username', 'field_pune');
  await dPage.fill('#password', 'UdaanDemo!2026');
  await dPage.click('button[type="submit"]');
  await expect(dPage).toHaveURL(/\/field/);

  await dPage.click('a[href="/field/assessments"]');
  await dPage.locator('button:has-text("Assess (N2V)")').first().click();
  await dPage.selectOption('#n2v-need', '5');
  await dPage.selectOption('#n2v-util', '5');
  await dPage.selectOption('#n2v-impact', '4');
  await dPage.selectOption('#n2v-cost', '4');
  await dPage.selectOption('#n2v-hist', '3');
  await expect(dPage.locator('text=91/100 (HIGH)')).toBeVisible();
  await dPage.fill('#n2v-rationale', 'Verified need during Pune cluster visit');
  await dPage.click('button:has-text("Submit N2V Assessment")');
  await expect(
    dPage.locator('text=Server-computed score: 91/100 (HIGH)'),
  ).toBeVisible();
  await dPage.click('button:has-text("Sign Out")');

  // 3. Maharashtra Regional Admin approves -> ₹5,000 -> ₹4,250 available, ₹750 reserved
  await dPage.fill('#username', 'admin_mh');
  await dPage.fill('#password', 'UdaanDemo!2026');
  await dPage.click('button[type="submit"]');
  await expect(dPage).toHaveURL(/\/regional/);

  await dPage.click('a[href="/regional/requests"]');
  await dPage.selectOption(
    'select[aria-label="Filter by request status"]',
    'UNDER_REVIEW',
  );
  await dPage.locator('a:has-text("Inspect")').first().click();
  await expect(dPage).toHaveURL(/\/regional\/requests\/.+/);
  const reqUrl = dPage.url();
  const reqId = reqUrl.split('/').pop()!;
  await expect(dPage.locator('text=91/100 (HIGH)')).toBeVisible();
  await dPage.click('button:has-text("Approve & Reserve Budget")');
  await expect(dPage.locator('text=Approved atomically!')).toBeVisible();

  await dPage.click('a[href="/regional/budgets"]');
  await expect(dPage.locator('text=₹4,250').first()).toBeVisible();
  await expect(dPage.locator('text=₹750').first()).toBeVisible();
  await dPage.click('button:has-text("Sign Out")');

  // 4. Karnataka Regional Admin cannot access MH request -> Access Denied
  await dPage.fill('#username', 'admin_ka');
  await dPage.fill('#password', 'UdaanDemo!2026');
  await dPage.click('button[type="submit"]');
  await expect(dPage).toHaveURL(/\/regional/);
  await dPage.goto(`/regional/requests/${reqId}`);
  await expect(dPage.locator('text=Access Denied')).toBeVisible();
  await desktopCtx.close();

  // 5. Mechanic logs back in -> sees Awaiting Procurement + Growth Passport updated + reload persists
  await mPage.fill('#username', 'mech_pune_ns');
  await mPage.fill('#password', 'UdaanDemo!2026');
  await mPage.click('button[type="submit"]');
  await mPage.click('a[href="/m/tools"]');
  await expect(
    mPage.locator('text=Approved · Awaiting Procurement').first(),
  ).toBeVisible();
  await mPage.click('a[href="/m/passport"]');
  await expect(
    mPage.locator('text=Awaiting Procurement (Not Delivered)').first(),
  ).toBeVisible();
  await mPage.reload();
  await expect(
    mPage.locator('text=Awaiting Procurement (Not Delivered)').first(),
  ).toBeVisible();

  await mobileCtx.close();

  // 6. MH Regional Admin cancels & releases funds back to ₹5,000
  const cleanupCtx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const cPage = await cleanupCtx.newPage();
  await cPage.goto('/login');
  await cPage.fill('#username', 'admin_mh');
  await cPage.fill('#password', 'UdaanDemo!2026');
  await cPage.click('button[type="submit"]');
  await expect(cPage).toHaveURL(/\/regional/);
  await cPage.goto(`/regional/requests/${reqId}`);
  await cPage.fill(
    'input[placeholder*="cancellation reason"]',
    'Phase 3 browser cancellation test',
  );
  await cPage.click('button:has-text("Cancel & Release Funds")');
  await expect(cPage.locator('text=Request updated (cancel).')).toBeVisible();
  await cPage.click('a[href="/regional/budgets"]');
  await expect(cPage.locator('text=₹5,000').first()).toBeVisible();
  await cleanupCtx.close();
});
