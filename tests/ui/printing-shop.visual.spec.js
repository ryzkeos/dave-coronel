const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');

const outputDirectory = '/tmp/opencode/printing-shop-visuals';
const artworkPath = '/tmp/opencode/playwright-artwork.pdf';
const avatarPath = '/tmp/opencode/playwright-avatar.png';
fs.mkdirSync(outputDirectory, { recursive: true });
fs.writeFileSync(artworkPath, '%PDF-1.4\n% Playwright upload verification\n');
fs.writeFileSync(avatarPath, Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
));

async function expectNoHorizontalOverflow(page, label) {
  const dimensions = await page.evaluate(() => ({
    viewport: window.innerWidth,
    documentWidth: document.documentElement.scrollWidth,
    bodyWidth: document.body.scrollWidth
  }));
  expect(dimensions.documentWidth, `${label} document overflow`).toBeLessThanOrEqual(dimensions.viewport + 1);
  expect(dimensions.bodyWidth, `${label} body overflow`).toBeLessThanOrEqual(dimensions.viewport + 1);
}

async function waitForBlazorEventHandler(page, selector) {
  await page.waitForFunction(targetSelector => {
    const element = document.querySelector(targetSelector);
    return element && Array.from(element.attributes).some(attribute => attribute.name.startsWith('_bl_'));
  }, selector);
}

async function expectJustifiedActionGroup(page, selector, expectedButtonCount) {
  const layout = await page.locator(selector).first().evaluate(group => {
    const buttons = Array.from(group.querySelectorAll(':scope > .button'));
    const groupRect = group.getBoundingClientRect();
    const gap = Number.parseFloat(getComputedStyle(group).columnGap) || 0;
    return {
      groupWidth: groupRect.width,
      gap,
      buttonWidths: buttons.map(button => button.getBoundingClientRect().width),
      buttonTops: buttons.map(button => button.getBoundingClientRect().top)
    };
  });

  expect(layout.buttonWidths).toHaveLength(expectedButtonCount);
  expect(Math.max(...layout.buttonTops) - Math.min(...layout.buttonTops)).toBeLessThanOrEqual(1);
  const expectedWidth = (layout.groupWidth - (layout.gap * (expectedButtonCount - 1))) / expectedButtonCount;
  for (const width of layout.buttonWidths) {
    expect(Math.abs(width - expectedWidth)).toBeLessThanOrEqual(1);
  }
}

async function expectRightAlignedEmptyAction(page, label) {
  const layout = await page.locator('.empty-state').evaluate(state => {
    const copy = state.querySelector('.empty-state__copy').getBoundingClientRect();
    const action = state.querySelector('.empty-state__action').getBoundingClientRect();
    const stateRect = state.getBoundingClientRect();
    return {
      copyRight: copy.right,
      actionLeft: action.left,
      actionRight: action.right,
      stateRight: stateRect.right
    };
  });

  expect(layout.actionLeft, `${label} action starts after the copy`).toBeGreaterThan(layout.copyRight);
  expect(layout.actionRight, `${label} action stays at the right edge`).toBeGreaterThan(layout.copyRight);
  expect(layout.stateRight - layout.actionRight, `${label} right-edge balance`).toBeLessThanOrEqual(32);
}

async function signIn(page, email, password) {
  await page.goto('/sign-in');
  await expect(page.getByLabel('Email Address')).toBeVisible();
  await page.waitForTimeout(700);
  await page.getByLabel('Email Address').fill(email);
  await page.getByRole('textbox', { name: 'Password', exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page).not.toHaveURL(/\/sign-in/);
  await page.waitForTimeout(400);
}

test('customer and admin screens fit both required viewports', async ({ browser }) => {
  const consoleErrors = [];
  let uploadedOrderNumber = '';

  for (const width of [390, 1100]) {
    const customerContext = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 900 } });
    const customerPage = await customerContext.newPage();
    customerPage.on('console', message => {
      if (message.type() === 'error' && !message.text().includes('Permissions policy violation: unload')) {
        consoleErrors.push(`customer ${width}: ${message.text()}`);
      }
    });

    await customerPage.goto('/sign-in');
    await expect(customerPage.getByRole('heading', { name: 'Sign In' })).toBeVisible();
    await expectNoHorizontalOverflow(customerPage, `sign in ${width}`);
    await customerPage.screenshot({
      path: path.join(outputDirectory, `signin-${width}.png`),
      fullPage: true
    });

    await signIn(customerPage, 'customer@printshop.local', 'Customer123!');
    await expect(customerPage.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    await expect(customerPage.locator('nav[aria-label="Primary Navigation"] a[aria-current="page"]')).toHaveText('Dashboard');
    await expect(customerPage.locator('.order-card-grid .order-card').first()).toBeVisible();
    await expect(customerPage.locator('section[aria-labelledby="recent-orders-title"] table')).toHaveCount(0);
    const totalPaidMetric = customerPage.locator('.metric').filter({ hasText: 'Total Paid (PHP)' });
    await expect(totalPaidMetric).toBeVisible();
    await expect(totalPaidMetric.locator('.metric__value')).not.toContainText('PHP');
    await expectJustifiedActionGroup(customerPage, '.order-card__footer', 1);
    await expectNoHorizontalOverflow(customerPage, `customer dashboard ${width}`);
    await customerPage.screenshot({
      path: path.join(outputDirectory, `customer-dashboard-${width}.png`),
      fullPage: true
    });

    await customerPage.goto('/orders/new');
    await expect(customerPage.getByRole('heading', { name: 'Create Order' })).toBeVisible();
    await expect(customerPage.getByText('Artwork', { exact: true })).toBeVisible();
    await expect(customerPage.getByText('PDF Or Image', { exact: true })).toBeVisible();
    const artworkDescriptionFits = await customerPage.locator('.upload-control__description').evaluate(description =>
      description.scrollWidth <= description.clientWidth
    );
    expect(artworkDescriptionFits).toBe(true);
    await expectJustifiedActionGroup(customerPage, '.form-actions', 2);
    await expectNoHorizontalOverflow(customerPage, `order create ${width}`);
    await customerPage.screenshot({
      path: path.join(outputDirectory, `order-create-${width}.png`),
      fullPage: true
    });

    await customerPage.waitForTimeout(700);
    await customerPage.locator('input[type="file"]').setInputFiles(artworkPath);
    await expect(customerPage.locator('.upload-control__summary')).toContainText('playwright-artwork.pdf');
    await expect(customerPage.locator('.upload-control__description')).toHaveCount(0);
    expect(await customerPage.locator('#artwork-file-input').getAttribute('aria-describedby')).toBeNull();
    const serviceSelect = customerPage.getByLabel('Print Service');
    const serviceValue = await serviceSelect.locator('option').filter({ hasText: 'Outdoor Tarpaulin' }).getAttribute('value');
    await serviceSelect.selectOption(serviceValue);
    await customerPage.getByLabel('Number Of Copies').fill('2');
    await customerPage.getByRole('button', { name: 'Submit Order' }).click();
    await expect(customerPage).toHaveURL(/\/orders\/\d+/);
    await expect(customerPage.getByRole('heading', { name: 'Outdoor Tarpaulin' })).toBeVisible();
    await expect(customerPage.getByText('playwright-artwork.pdf', { exact: true })).toBeVisible();
    const orderLabel = await customerPage.locator('.inline-meta span').first().textContent();
    uploadedOrderNumber = orderLabel?.replace('Order ', '').trim() ?? '';
    expect(uploadedOrderNumber).not.toBe('');

    await customerPage.goto('/orders');
    await expect(customerPage.getByRole('heading', { name: 'My Orders' })).toBeVisible();
    await expect(customerPage.locator('.order-card-grid .order-card').first()).toBeVisible();
    await expect(customerPage.locator('.table-wrap[aria-label="My Orders"]')).toHaveCount(0);
    await expectJustifiedActionGroup(customerPage, '.order-card__footer', 1);
    await expectNoHorizontalOverflow(customerPage, `my orders ${width}`);
    await customerPage.screenshot({
      path: path.join(outputDirectory, `my-orders-${width}.png`),
      fullPage: true
    });
    await customerContext.close();

    const adminContext = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 900 } });
    const adminPage = await adminContext.newPage();
    adminPage.on('console', message => {
      if (message.type() === 'error' && !message.text().includes('Permissions policy violation: unload')) {
        consoleErrors.push(`admin ${width}: ${message.text()}`);
      }
    });

    await signIn(adminPage, 'admin@printshop.local', 'Admin123!');
    await adminPage.goto('/admin');
    await expect(adminPage.getByRole('heading', { name: 'Operations Dashboard' })).toBeVisible();
    const incomeMetric = adminPage.locator('.metric').filter({ hasText: 'Income (PHP)' });
    const outstandingMetric = adminPage.locator('.metric').filter({ hasText: 'Outstanding Value (PHP)' });
    await expect(incomeMetric).toBeVisible();
    await expect(outstandingMetric).toBeVisible();
    await expect(incomeMetric.locator('.metric__value')).not.toContainText('PHP');
    await expect(outstandingMetric.locator('.metric__value')).not.toContainText('PHP');
    await expectNoHorizontalOverflow(adminPage, `admin dashboard ${width}`);
    await adminPage.screenshot({
      path: path.join(outputDirectory, `admin-dashboard-${width}.png`),
      fullPage: true
    });

    await adminPage.goto('/admin/queue');
    await expect(adminPage.getByRole('heading', { name: 'Queue Board' })).toBeVisible();
    await expect(adminPage.getByText(uploadedOrderNumber, { exact: true })).toBeVisible();
    const primaryNav = adminPage.locator('nav[aria-label="Primary Navigation"]');
    await expect(primaryNav.locator('a[aria-current="page"]')).toHaveText('Queue Board');
    await expect(primaryNav.getByRole('link', { name: 'Overview' })).toBeVisible();
    await expect(primaryNav.getByRole('link', { name: 'Queue Board' })).toBeVisible();
    await expect(primaryNav.getByRole('link', { name: 'Orders' })).toBeVisible();
    await expect(primaryNav.getByRole('link', { name: 'Catalog' })).toBeVisible();
    await expect(primaryNav.getByRole('link', { name: 'Printers' })).toBeVisible();
    await expect(primaryNav.getByRole('link', { name: 'Users' })).toBeVisible();
    await expect(primaryNav.getByRole('link', { name: 'Dashboard' })).toHaveCount(0);
    await expect(primaryNav.getByRole('link', { name: 'Services' })).toHaveCount(0);
    await expect(primaryNav.getByRole('link', { name: 'My Orders' })).toHaveCount(0);
    await expect(adminPage.locator('nav[aria-label="Administration Navigation"]')).toHaveCount(0);

    await adminPage.locator('.profile-trigger').click();
    const profilePopover = adminPage.locator('#profile-popover');
    await expect(profilePopover).toBeVisible();
    await expect(profilePopover).toContainText('Avery Admin');
    await expect(profilePopover.getByRole('menuitem', { name: 'Home' })).toBeVisible();
    await expect(profilePopover.getByRole('menuitem', { name: 'Profile' })).toBeVisible();
    await expect(profilePopover.getByRole('menuitem', { name: 'Admin' })).toBeVisible();
    await expect(profilePopover.getByRole('menuitem', { name: 'Log Out' })).toBeVisible();
    const iconsAreLeftAligned = await profilePopover.locator('.profile-popover__item').evaluateAll(items =>
      items.every(item => {
        const icon = item.querySelector('svg')?.getBoundingClientRect();
        const label = item.querySelector('span')?.getBoundingClientRect();
        return icon && label && icon.right <= label.left;
      })
    );
    expect(iconsAreLeftAligned).toBe(true);
    await expect(profilePopover.getByRole('menuitem', { name: 'Home' })).toBeFocused();
    await adminPage.keyboard.press('ArrowDown');
    await expect(profilePopover.getByRole('menuitem', { name: 'Profile' })).toBeFocused();
    await adminPage.keyboard.press('ArrowUp');
    await expect(profilePopover.getByRole('menuitem', { name: 'Home' })).toBeFocused();
    await adminPage.keyboard.press('End');
    await expect(profilePopover.getByRole('menuitem', { name: 'Log Out' })).toBeFocused();
    await adminPage.keyboard.press('Home');
    await expect(profilePopover.getByRole('menuitem', { name: 'Home' })).toBeFocused();
    await adminPage.keyboard.press('Escape');
    await expect(profilePopover).toBeHidden();

    const primaryLinkWidths = await primaryNav.locator('a').evaluateAll(links =>
      links.map(link => Math.round(link.getBoundingClientRect().width))
    );
    expect(Math.max(...primaryLinkWidths) - Math.min(...primaryLinkWidths)).toBeLessThanOrEqual(1);
    if (width === 390) {
      const primaryNavOverflow = await primaryNav.locator('.primary-nav__inner').evaluate(nav => ({
        clientWidth: nav.clientWidth,
        scrollWidth: nav.scrollWidth,
        overflowX: getComputedStyle(nav).overflowX
      }));
      expect(primaryNavOverflow.scrollWidth).toBeGreaterThan(primaryNavOverflow.clientWidth);
      expect(primaryNavOverflow.overflowX).toBe('auto');
    }

    const queueActionRows = await adminPage.locator('.queue-job__actions').evaluateAll(actionGroups =>
      actionGroups
        .filter(group => group.children.length > 1)
        .map(group => {
          const rows = new Map();
          Array.from(group.children).forEach(child => {
            const top = Math.round(child.getBoundingClientRect().top);
            const width = Math.round(child.getBoundingClientRect().width);
            rows.set(top, [...(rows.get(top) ?? []), width]);
          });
          return Array.from(rows.values());
        })
    );
    expect(queueActionRows.length).toBeGreaterThan(0);
    for (const rows of queueActionRows) {
      for (const widths of rows) {
        expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(1);
      }
    }

    await expectNoHorizontalOverflow(adminPage, `queue board ${width}`);
    await adminPage.screenshot({
      path: path.join(outputDirectory, `queue-board-${width}.png`),
      fullPage: true
    });

    const managementPages = [
      { route: '/admin/orders', heading: 'All Orders', name: 'admin-orders' },
      { route: '/admin/catalog', heading: 'Service Catalog', name: 'admin-catalog' },
      { route: '/admin/printers', heading: 'Printers', name: 'admin-printers' },
      { route: '/admin/users', heading: 'Users', name: 'admin-users' }
    ];

    for (const managementPage of managementPages) {
      await adminPage.goto(managementPage.route);
      await expect(adminPage.getByRole('heading', { name: managementPage.heading, exact: true })).toBeVisible();

      const centeredTableCells = await adminPage.locator('.cell-center, .cell-number, .cell-actions').evaluateAll(cells =>
        cells.every(cell => getComputedStyle(cell).textAlign === 'center')
      );
      expect(centeredTableCells).toBe(true);

      if (managementPage.name === 'admin-catalog' || managementPage.name === 'admin-printers') {
        await expectJustifiedActionGroup(adminPage, '.form-actions', 1);
      }

      if (managementPage.name === 'admin-users') {
        await adminPage.getByRole('button', { name: 'Edit' }).first().click();
        await expect(adminPage.getByRole('button', { name: 'Save User' })).toBeVisible();
        await expect(adminPage.getByLabel('Full Name')).toBeVisible();
        await expect(adminPage.getByLabel('Email Address')).toBeVisible();
        const userFieldIds = await adminPage.locator('aside[aria-labelledby="user-editor-title"] .form-grid > .field').evaluateAll(fields =>
          fields.map(field => field.querySelector('input')?.id)
        );
        expect(userFieldIds).toEqual(['user-name', 'user-email']);
        await expectJustifiedActionGroup(adminPage, '.form-actions', 2);
      }

      if (managementPage.name === 'admin-orders') {
        const initialRowCount = await adminPage.locator('tbody tr').count();
        await adminPage.locator('#status-filter').selectOption('Completed');
        await expect.poll(async () => adminPage.locator('tbody tr').count()).toBeLessThan(initialRowCount);
        const filteredRowCount = await adminPage.locator('tbody tr').count();
        expect(filteredRowCount).toBeGreaterThan(0);
        await adminPage.locator('#status-filter').selectOption('');
        await expect.poll(async () => adminPage.locator('tbody tr').count()).toBe(initialRowCount);
      }

      if (managementPage.name === 'admin-catalog' && width === 1100) {
        const rowHeights = await adminPage.locator('.split--sidebar > .surface').evaluateAll(panels =>
          panels.map(panel => Math.round(panel.getBoundingClientRect().height))
        );
        expect(rowHeights.length).toBeGreaterThan(1);
        expect(Math.max(...rowHeights) - Math.min(...rowHeights)).toBeLessThanOrEqual(1);
      }
      await expectNoHorizontalOverflow(adminPage, `${managementPage.name} ${width}`);
      await adminPage.screenshot({
        path: path.join(outputDirectory, `${managementPage.name}-${width}.png`),
        fullPage: true
      });
    }

    await adminContext.close();
  }

  expect(consoleErrors, consoleErrors.join('\n')).toEqual([]);
});

test('customer empty states place create order on the right', async ({ browser }) => {
  for (const width of [390, 1100]) {
    const context = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 900 } });
    const page = await context.newPage();

    await page.goto('/register');
    await expect(page.getByRole('heading', { name: 'Register' })).toBeVisible();
    await page.getByLabel('Full Name').fill('Empty State Customer');
    await page.getByLabel('Email Address').fill(`empty-state-${width}@example.com`);
    await page.getByRole('textbox', { name: 'Password', exact: true }).fill('EmptyState1');
    await page.getByRole('button', { name: 'Create Account' }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    await expect(page.locator('.empty-state')).toBeVisible();
    await expectRightAlignedEmptyAction(page, `dashboard ${width}`);
    await expectNoHorizontalOverflow(page, `empty dashboard ${width}`);
    await page.screenshot({
      path: path.join(outputDirectory, `empty-dashboard-${width}.png`),
      fullPage: true
    });

    await page.goto('/orders');
    await expect(page.getByRole('heading', { name: 'My Orders' })).toBeVisible();
    await expect(page.locator('.empty-state')).toBeVisible();
    await expectRightAlignedEmptyAction(page, `my orders ${width}`);
    await expectNoHorizontalOverflow(page, `empty my orders ${width}`);
    await page.screenshot({
      path: path.join(outputDirectory, `empty-my-orders-${width}.png`),
      fullPage: true
    });

    await context.close();
  }
});

test('authentication screens center headings and actions and support password helpers', async ({ browser }) => {
  for (const width of [390, 1100]) {
    const context = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 900 } });
    const page = await context.newPage();

    await page.goto('/sign-in');
    await expect(page.getByRole('heading', { name: 'Sign In' })).toBeVisible();
    const signInAlignment = await page.evaluate(() => {
      const header = document.querySelector('.auth-shell__head');
      return {
        heading: getComputedStyle(header.querySelector('h1')).textAlign,
        subtitle: getComputedStyle(header.querySelector('p')).textAlign
      };
    });
    expect(signInAlignment).toEqual({ heading: 'center', subtitle: 'center' });

    const signInButtonCenter = await page.getByRole('button', { name: 'Sign In' }).evaluate(button => {
      const buttonRect = button.getBoundingClientRect();
      const shellRect = button.closest('.auth-shell').getBoundingClientRect();
      return Math.abs((buttonRect.left + buttonRect.width / 2) - (shellRect.left + shellRect.width / 2));
    });
    expect(signInButtonCenter).toBeLessThanOrEqual(1);

    const passwordInput = page.locator('#sign-in-password');
    await expect(passwordInput).toHaveAttribute('type', 'password');
    await page.getByRole('button', { name: 'Show Password', exact: true }).click();
    await expect(passwordInput).toHaveAttribute('type', 'text');
    await page.locator('summary[aria-label="Show Password Help"]').click();
    await expect(page.locator('.password-help__popover')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.password-help__popover')).toBeHidden();

    await page.goto('/register');
    await expect(page.getByRole('heading', { name: 'Register' })).toBeVisible();
    const registerAlignment = await page.evaluate(() => {
      const header = document.querySelector('.auth-shell__head');
      return {
        heading: getComputedStyle(header.querySelector('h1')).textAlign,
        subtitle: getComputedStyle(header.querySelector('p')).textAlign
      };
    });
    expect(registerAlignment).toEqual({ heading: 'center', subtitle: 'center' });
    await page.locator('summary[aria-label="Show Password Help"]').click();
    await expect(page.getByText('Use At Least 8 Characters.')).toBeVisible();
    await expect(page.getByText('Include A Number.')).toBeVisible();
    await page.keyboard.press('Escape');

    await expectNoHorizontalOverflow(page, `authentication ${width}`);
    await page.screenshot({
      path: path.join(outputDirectory, `register-${width}.png`),
      fullPage: true
    });
    await context.close();
  }
});

test('staff navigation contains only operations destinations', async ({ browser }) => {
  for (const width of [390, 1100]) {
    const context = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 900 } });
    const page = await context.newPage();

    await signIn(page, 'staff@printshop.local', 'Staff123!');
    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: 'Operations Dashboard' })).toBeVisible();

    const primaryNav = page.locator('nav[aria-label="Primary Navigation"]');
    await expect(primaryNav.locator('a')).toHaveCount(3);
    await expect(primaryNav.getByRole('link', { name: 'Overview' })).toBeVisible();
    await expect(primaryNav.getByRole('link', { name: 'Queue Board' })).toBeVisible();
    await expect(primaryNav.getByRole('link', { name: 'Orders' })).toBeVisible();
    await expect(primaryNav.getByRole('link', { name: 'Catalog' })).toHaveCount(0);
    await expect(primaryNav.getByRole('link', { name: 'Printers' })).toHaveCount(0);
    await expect(primaryNav.getByRole('link', { name: 'Users' })).toHaveCount(0);

    await page.locator('.profile-trigger').click();
    await expect(page.locator('#profile-popover').getByRole('menuitem', { name: 'Operations' })).toBeVisible();
    await page.keyboard.press('Escape');

    if (width === 1100) {
      await page.goto('/account');
      await expect(page.getByRole('heading', { name: 'Profile', exact: true })).toBeVisible();
      const avatarLayout = await page.locator('.profile-avatar-editor').evaluate(editor => {
        const preview = editor.querySelector('.profile-avatar-editor__preview').getBoundingClientRect();
        const controls = editor.querySelector('.profile-avatar-editor__controls').getBoundingClientRect();
        return { previewRight: preview.right, controlsLeft: controls.left };
      });
      expect(avatarLayout.previewRight).toBeLessThan(avatarLayout.controlsLeft);
      const avatarDescriptionFits = await page.locator('.upload-control__description').evaluate(description =>
        description.scrollWidth <= description.clientWidth
      );
      expect(avatarDescriptionFits).toBe(true);
      await page.screenshot({
        path: path.join(outputDirectory, 'profile-1100.png'),
        fullPage: true
      });
    }

    await expectNoHorizontalOverflow(page, `staff dashboard ${width}`);
    await page.screenshot({
      path: path.join(outputDirectory, `staff-dashboard-${width}.png`),
      fullPage: true
    });
    await context.close();
  }
});

test('profile details and avatar can be edited', async ({ browser }) => {
  const consoleErrors = [];
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  page.on('console', message => {
    if (message.type() === 'error' && !message.text().includes('Permissions policy violation: unload')) {
      consoleErrors.push(message.text());
    }
  });

  await signIn(page, 'customer@printshop.local', 'Customer123!');
  await page.goto('/account');
  await expect(page.getByRole('heading', { name: 'Profile', exact: true })).toBeVisible();
  await expect(page.locator('.profile-avatar--large')).toContainText('JC');
  await expect(page.getByText('Avatar', { exact: true })).toBeVisible();
  await expect(page.getByText('PNG, JPG, Or WebP', { exact: true })).toBeVisible();
  const avatarDescriptionFits = await page.locator('.upload-control__description').evaluate(description =>
    description.scrollWidth <= description.clientWidth
  );
  expect(avatarDescriptionFits).toBe(true);
  await expectJustifiedActionGroup(page, 'section[aria-labelledby="edit-profile-title"] .form-actions', 1);
  await expectJustifiedActionGroup(page, 'section[aria-labelledby="profile-avatar-title"] .profile-avatar-editor__actions', 1);
  await expectJustifiedActionGroup(page, 'section[aria-labelledby="change-password-title"] .form-actions', 1);
  const profileSectionTops = await page.locator('section[aria-labelledby="edit-profile-title"], section[aria-labelledby="change-password-title"]').evaluateAll(sections =>
    sections.map(section => section.getBoundingClientRect().top)
  );
  expect(profileSectionTops[1]).toBeGreaterThan(profileSectionTops[0]);
  await waitForBlazorEventHandler(page, '#avatar-file-input');
  await page.screenshot({
    path: path.join(outputDirectory, 'profile-390-initial.png'),
    fullPage: true
  });

  await page.getByLabel('Full Name').fill('Jamie Updated');
  await page.getByLabel('Email Address').fill('jamie.updated@example.com');
  await page.getByRole('button', { name: 'Save Profile' }).click();
  await expect(page).toHaveURL(/\/account\?profileUpdated=true/);
  await expect(page.getByText('Your Profile Was Updated.')).toBeVisible();
  await waitForBlazorEventHandler(page, '#avatar-file-input');

  await page.locator('#avatar-file-input').setInputFiles(avatarPath);
  await expect(page.getByRole('button', { name: 'Upload Avatar' })).toBeEnabled();
  await page.getByRole('button', { name: 'Upload Avatar' }).click();
  await expect(page).toHaveURL(/\/account\?avatarUpdated=true/);
  await expect(page.locator('.profile-avatar--large img')).toBeVisible();
  await expect(page.locator('.profile-avatar--preview img')).toBeVisible();
  await expectJustifiedActionGroup(page, 'section[aria-labelledby="profile-avatar-title"] .profile-avatar-editor__actions', 2);

  await page.locator('.profile-trigger').click();
  await expect(page.locator('#profile-popover')).toContainText('Jamie Updated');
  await page.keyboard.press('Escape');
  await expectNoHorizontalOverflow(page, 'profile 390');
  await page.screenshot({
    path: path.join(outputDirectory, 'profile-390.png'),
    fullPage: true
  });

  expect(consoleErrors, consoleErrors.join('\n')).toEqual([]);
  await context.close();
});
