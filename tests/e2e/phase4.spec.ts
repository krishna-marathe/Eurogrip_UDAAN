import { expect, test } from '@playwright/test';

test('Phase 4 Golden Path: Batch -> PO Confirm -> Goods Receipt -> Invoice Reconcile -> Shipment -> Handover -> Mechanic Confirm -> Growth Passport', async ({
  browser,
}) => {
  const desktopCtx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const dPage = await desktopCtx.newPage();

  // Prerequisite: Ensure there is an approved ₹750 allocation (create via mechanic + field + MH admin)
  const mobileCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const mPage = await mobileCtx.newPage();

  await mPage.goto('/login');
  await mPage.fill('#username', 'mech_pune_ns');
  await mPage.fill('#password', 'UdaanDemo!2026');
  await mPage.click('button[type="submit"]');
  await mPage.click('a[href="/m/tools"]');
  const toolCard = mPage
    .locator('div.rounded-lg.border', {
      hasText: 'Two-Wheeler Bead Seater & Rim Protector Kit (Demo)',
    })
    .filter({ has: mPage.locator('button:has-text("Request Support")') })
    .first();
  await toolCard.locator('button:has-text("Request Support")').click();
  await mPage.fill('#req-reason', 'Phase 4 E2E tool request');
  await mPage.fill('#req-util', 'Daily repairs');
  await mPage.fill('#req-benefit', 'Safe tubeless mounting');
  await mPage.click('button:has-text("Submit Support Request")');
  await expect(mPage.locator('text=Support request submitted!')).toBeVisible();
  await mPage.click('button[aria-label="Sign Out"]');

  // Field Rep assesses 5,5,4,4,3
  await dPage.goto('/login');
  await dPage.fill('#username', 'field_pune');
  await dPage.fill('#password', 'UdaanDemo!2026');
  await dPage.click('button[type="submit"]');
  await dPage.click('a[href="/field/assessments"]');
  await dPage.locator('button:has-text("Assess (N2V)")').first().click();
  await dPage.fill('#n2v-rationale', 'Phase 4 E2E verified need');
  await dPage.click('button:has-text("Submit N2V Assessment")');
  await expect(
    dPage.locator('text=Server-computed score: 91/100 (HIGH)'),
  ).toBeVisible();
  await dPage.click('button:has-text("Sign Out")');

  // MH Regional Admin approves -> creates batch -> creates & confirms PO (RESERVED -> COMMITTED)
  await dPage.fill('#username', 'admin_mh');
  await dPage.fill('#password', 'UdaanDemo!2026');
  await dPage.click('button[type="submit"]');
  await dPage.click('a[href="/regional/requests"]');
  await dPage.selectOption(
    'select[aria-label="Filter by request status"]',
    'UNDER_REVIEW',
  );
  await dPage.locator('a:has-text("Inspect")').first().click();
  await expect(dPage).toHaveURL(/\/regional\/requests\/.+/);
  await dPage.click('button:has-text("Approve & Reserve Budget")');
  await expect(dPage.locator('text=Approved atomically!')).toBeVisible();

  await dPage.click('a[href="/regional/procurement"]');
  await dPage.locator('input[type="checkbox"]').first().check();
  await dPage.click('button:has-text("Create Consolidated Batch")');
  await expect(
    dPage.locator('text=Consolidated procurement batch created.'),
  ).toBeVisible();

  await dPage.selectOption('select[aria-label="Select batch"]', { index: 1 });
  await dPage.selectOption('select[aria-label="Select supplier"]', {
    index: 1,
  });
  await dPage.selectOption('select[aria-label="Select distributor"]', {
    index: 1,
  });
  await dPage.click('button:has-text("Create Draft Purchase Order")');
  await dPage.locator('button:has-text("Confirm PO (Commit)")').first().click();
  await expect(
    dPage.locator('text=Budget transferred RESERVED -> COMMITTED'),
  ).toBeVisible();
  await dPage.click('button:has-text("Sign Out")');

  // Distributor receives goods -> creates & dispatches shipment
  await dPage.fill('#username', 'dist_mh');
  await dPage.fill('#password', 'UdaanDemo!2026');
  await dPage.click('button[type="submit"]');
  await expect(dPage).toHaveURL(/\/distributor/);
  await dPage.locator('button:has-text("Receive Goods")').first().click();
  await expect(
    dPage.locator('text=added to Distributor Inventory'),
  ).toBeVisible();
  await dPage.click('button:has-text("Sign Out")');

  // MH Admin reconciles invoice (COMMITTED -> SPENT)
  await dPage.fill('#username', 'admin_mh');
  await dPage.fill('#password', 'UdaanDemo!2026');
  await dPage.click('button[type="submit"]');
  await dPage.click('a[href="/regional/procurement"]');
  await dPage
    .locator('button:has-text("Reconcile Invoice (Spend)")')
    .first()
    .click();
  await expect(
    dPage.locator('text=Budget transferred COMMITTED -> SPENT'),
  ).toBeVisible();
  await dPage.click('button:has-text("Sign Out")');

  // Distributor creates & dispatches shipment
  await dPage.fill('#username', 'dist_mh');
  await dPage.fill('#password', 'UdaanDemo!2026');
  await dPage.click('button[type="submit"]');
  await dPage
    .locator('button:has-text("Create Dealer Shipment")')
    .first()
    .click();
  await dPage.locator('button:has-text("Dispatch Shipment")').first().click();
  await expect(dPage.locator('text=Stock moved to IN_TRANSIT')).toBeVisible();
  await dPage.click('button:has-text("Sign Out")');

  // Pune Dealer confirms receipt & initiates handover
  await dPage.fill('#username', 'dealer_pune');
  await dPage.fill('#password', 'UdaanDemo!2026');
  await dPage.click('button[type="submit"]');
  await dPage.click('a[href="/dealer/fulfilment"]');
  await dPage.locator('button:has-text("Confirm Hub Receipt")').first().click();
  await expect(
    dPage.locator('text=ready for mechanic handover'),
  ).toBeVisible();
  await dPage.locator('button:has-text("Initiate Handover")').first().click();
  await expect(
    dPage.locator('text=Awaiting mechanic receipt confirmation'),
  ).toBeVisible();
  await desktopCtx.close();

  // Mechanic logs in on mobile -> confirms equipment receipt -> Growth Passport updated
  await mPage.fill('#username', 'mech_pune_ns');
  await mPage.fill('#password', 'UdaanDemo!2026');
  await mPage.click('button[type="submit"]');
  await mPage.click('a[href="/m/tools"]');
  await mPage
    .locator('button:has-text("Confirm Equipment Receipt")')
    .first()
    .click();
  await expect(
    mPage.locator('text=Equipment receipt confirmed!'),
  ).toBeVisible();

  await mPage.reload();
  await expect(
    mPage.locator('text=30-Day Utilization Follow-Up').first(),
  ).toBeVisible();
  await mobileCtx.close();
});
