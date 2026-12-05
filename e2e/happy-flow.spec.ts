import { expect, test } from '@playwright/test';

test('moves time, edits loyalty points and switches a mode, and the winner follows', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Front Row Upgrade Queue');

  const clock = page.getByText(/^Now \d{2}:\d{2}$/);
  const winner = page.locator('section', { has: page.getByRole('heading', { name: 'Winner' }) });
  const daenerysLoyalty = page.getByLabel('Loyalty points for daenerys');
  const rushHour = page.getByRole('checkbox', { name: /Rush Hour/ });
  const waitingRule = page.getByRole('row', { name: /Waiting time/ });

  // The page starts at 18:00 with Jon in the lead.
  await expect(clock).toHaveText('Now 18:00');
  await expect(winner).toContainText('jon-1');
  await expect(winner).toContainText('95');

  // Daenerys reaches 60 minutes of waiting, gets the long wait bonus and takes the lead.
  await page.getByRole('button', { name: '+15 min' }).click();
  await expect(clock).toHaveText('Now 18:15');
  await expect(winner).toContainText('daenerys');

  await page.getByRole('button', { name: 'Reset time' }).click();
  await expect(clock).toHaveText('Now 18:00');
  await expect(winner).toContainText('jon-1');

  // Enough loyalty points let her win without waiting.
  await daenerysLoyalty.fill('1000');
  await expect(winner).toContainText('daenerys');

  await page.getByRole('button', { name: 'Reset loyalty' }).click();
  await expect(daenerysLoyalty).toHaveValue('300');
  await expect(winner).toContainText('jon-1');

  // Rush Hour doubles wait points; Daenerys gains more from it and takes the lead.
  await rushHour.check();
  await expect(waitingRule).toContainText('+2 per minute');
  await expect(waitingRule).toContainText('Rush Hour');
  await expect(winner).toContainText('daenerys');
  await expect(winner).toContainText('Rush Hour');

  await rushHour.uncheck();
  await expect(waitingRule).toContainText('+1 per minute');
  await expect(winner).toContainText('jon-1');
});
