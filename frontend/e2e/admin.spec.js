import { test, expect, VIDEOS } from './fixtures';

test('admin opens from the lock button and from ?admin=true', async ({ page, api }) => {
  void api;
  await page.goto('./');
  await page.getByRole('button', { name: 'Admin login' }).click();
  await expect(page).toHaveURL(/#\/admin$/);
  await expect(page.getByText('Admin Access')).toBeVisible();
  await page.getByText('Back to Player').click();
  await expect(page).not.toHaveURL(/admin/);

  await page.goto('./?admin=true');
  await expect(page.getByText('Admin Access')).toBeVisible();
});

test('login, add and delete a video with per-video API calls', async ({ page, api }) => {
  let library = [...VIDEOS];
  api.on('/api/submissions', (route) => route.fulfill({ json: [] }));
  api.on('/api/videos', async (route) => {
    const req = route.request();
    if (req.method() === 'POST') {
      const video = { id: 'new', ...req.postDataJSON() };
      library = [video, ...library];
      return route.fulfill({ status: 201, json: video });
    }
    return route.fulfill({ json: library });
  });
  api.on('/api/videos/1', (route) => {
    library = library.filter((v) => v.id !== '1');
    return route.fulfill({ status: 204 });
  });

  await page.goto('./#/admin');
  await page.getByLabel('Admin password').fill('nope');
  await page.getByRole('button', { name: /Login/ }).click();
  await expect(page.getByText('Mot de passe incorrect')).toBeVisible();

  await page.getByLabel('Admin password').fill('pw');
  await page.getByRole('button', { name: /Login/ }).click();
  await expect(page.getByText('Admin Dashboard')).toBeVisible();

  await page.getByRole('button', { name: /Add Video/ }).click();
  await page.locator('input[name=title]').fill('From admin');
  await page.locator('input[name=url]').fill('https://www.instagram.com/p/ADM/');
  await page.getByRole('button', { name: /Save/ }).click();
  await expect(page.getByText('From admin')).toBeVisible();

  page.on('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Delete “Technique de passe”' }).click();
  await expect(page.getByText('Technique de passe')).toHaveCount(0);

  const writes = api.calls.filter((c) => c.method !== 'GET').map((c) => `${c.method} ${c.path}`);
  expect(writes).toEqual(['POST /api/auth/login', 'POST /api/auth/login', 'POST /api/videos', 'DELETE /api/videos/1']);
});

test('an expired session goes back to the login form', async ({ page, api }) => {
  api.on('/api/submissions', (route) => route.fulfill({ status: 401, json: { error: 'UNAUTHORIZED', message: 'x' } }));
  await page.addInitScript(() => localStorage.setItem('adminToken', 'expired.token'));
  await page.goto('./#/admin');
  await expect(page.getByText('Session expirée')).toBeVisible();
  await expect(page.getByLabel('Admin password')).toBeVisible();
});
