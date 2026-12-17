import { test, expect, row, VIDEOS } from './fixtures';

test.beforeEach(async ({ api }) => {
  void api; // installs the mocked backend
});

test('shows the library with tags built from the data', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('button', row('Technique de passe'))).toBeVisible();
  await expect(page.getByText(`${VIDEOS.length} items`)).toBeVisible();
  await expect(page.getByRole('button', { name: 'volley', exact: true })).toBeVisible();
  expect(await page.locator('button button').count()).toBe(0);
});

test('search and tag chips filter the list', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('searchbox').fill('service');
  await expect(page.getByText('Search Results')).toBeVisible();
  await expect(page.getByRole('button', row('Service facile'))).toBeVisible();
  await expect(page.getByRole('button', row('Technique de passe'))).toHaveCount(0);

  await page.getByRole('button', { name: 'Clear search' }).click();
  await page.getByRole('button', { name: 'cat', exact: true }).click();
  await expect(page.getByRole('button', row('Chat qui saute'))).toBeVisible();
  await page.getByRole('button', { name: 'cat', exact: true }).click();
  await expect(page.getByRole('searchbox')).toHaveValue('');
});

test('a playback failure shows the reason given by the API', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', row('Technique de passe')).click();
  await expect(page.getByRole('alert')).toContainText('privée');
});

test('favorites are saved across reloads', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Add “Service facile” to favorites' }).click();
  await page.reload();
  await page.getByRole('tab', { name: /Favorites/ }).click();
  await expect(page.getByRole('button', row('Service facile'))).toBeVisible();
  await expect(page.getByText('1 items')).toBeVisible();
});

test('corrupted localStorage does not crash the app', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    localStorage.setItem('customReels', '{not json');
    localStorage.setItem('favorites', '"oops"');
  });
  await page.goto('./');
  await expect(page.getByRole('button', row('Technique de passe'))).toBeVisible();
  expect(errors).toEqual([]);
});

test('add, edit, delete and submit a personal video', async ({ page, api }) => {
  await page.goto('./');
  await page.getByRole('tab', { name: /Add/ }).click();
  await page.getByLabel('Title', { exact: true }).fill('Mine');
  await page.getByLabel(/Video URL/).fill('not-a-url');
  await page.getByRole('button', { name: 'Add to Collection' }).click();
  await expect(page.getByRole('alert')).toContainText('URL');

  await page.getByLabel(/Video URL/).fill('https://www.instagram.com/p/NEW/');
  await page.getByLabel(/Themes/).fill('volley');
  await page.getByRole('button', { name: 'Add to Collection' }).click();
  await expect(page.getByRole('button', row('Mine'))).toBeVisible();

  await page.getByRole('button', { name: 'Edit “Mine”' }).click();
  await page.getByLabel('Title', { exact: true }).fill('Mine 2');
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await expect(page.getByRole('button', row('Mine 2'))).toBeVisible();

  const dialogs = [];
  page.on('dialog', (d) => {
    dialogs.push(d.message());
    d.accept();
  });
  await page.getByRole('button', { name: /Soumettre/ }).click();
  await expect.poll(() => dialogs.length).toBe(2);
  expect(dialogs[1]).toContain('Envoyées : 1');
  const sent = api.calls.filter((c) => c.path === '/api/submissions' && c.method === 'POST');
  expect(sent[0].body).toMatchObject({ title: 'Mine 2', url: 'https://www.instagram.com/p/NEW/' });

  await page.getByRole('button', { name: 'Delete “Mine 2”' }).click();
  await expect(page.getByText('Aucune vidéo ici.')).toBeVisible();
});

test('shows a retry button when the library fails to load', async ({ page, api }) => {
  let fail = true;
  api.on('/api/videos', (route) => (fail ? route.fulfill({ status: 500, json: { error: 'X' } }) : route.fulfill({ json: VIDEOS })));
  await page.goto('./');
  await expect(page.getByText('Impossible de charger la bibliothèque.')).toBeVisible();
  fail = false;
  await page.getByRole('button', { name: 'Réessayer' }).click();
  await expect(page.getByRole('button', row('Technique de passe'))).toBeVisible();
});

test('a stored video plays from its file and shows a thumbnail', async ({ page, api }) => {
  const stored = {
    ...VIDEOS[0],
    media: { status: 'ready', url: '/api/media/1/video.mp4?v=1', thumbnailUrl: '/api/media/1/thumb.jpg?v=1', height: 720 },
  };
  api.on('/api/videos', (route) => route.fulfill({ json: [stored, ...VIDEOS.slice(1)] }));
  const pixel = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDASIAAhEBAxEB/8QAFAABAAAAAAAAAAAAAAAAAAAAAP/EABQQAQAAAAAAAAAAAAAAAAAAAAD/xAAUAQEAAAAAAAAAAAAAAAAAAAAA/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8AL//Z', 'base64');
  api.on('/api/media/1/thumb.jpg', (route) => route.fulfill({ body: pixel, contentType: 'image/jpeg' }));
  api.on('/api/media/1/video.mp4', (route) => route.fulfill({ status: 404, json: { error: 'MEDIA_MISSING' } }));
  await page.goto('./');
  await expect(page.locator('img[src$="/api/media/1/thumb.jpg?v=1"]')).toHaveCount(1);
  await page.getByRole('button', row('Technique de passe')).click();
  await expect(page.locator('video')).toHaveAttribute('src', 'http://localhost:10000/api/media/1/video.mp4?v=1');
  expect(api.calls.some((c) => c.path === '/api/stream')).toBe(false);
});
