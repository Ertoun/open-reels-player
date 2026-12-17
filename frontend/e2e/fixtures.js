import { test as base, expect } from '@playwright/test';

export const VIDEOS = [
  { id: '1', title: 'Technique de passe', url: 'https://www.instagram.com/p/AAA/', tags: 'volley, passe' },
  { id: '2', title: 'Service facile', url: 'https://www.instagram.com/p/BBB/', tags: 'volley, service' },
  { id: '3', title: 'Chat qui saute', url: 'https://www.instagram.com/p/CCC/', tags: 'cat, funny' },
  { id: '4', title: 'Tuto YouTube', url: 'https://www.youtube.com/watch?v=xyz', tags: 'volley, exo' },
];

const API = 'http://localhost:10000';

/** A row's main button: its accessible name starts with the title. */
export const row = (title) => ({ name: new RegExp(`^${title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} (CLIP|YOUTUBE)`) });

/**
 * `api` mocks the backend. Tests can override a route with api.on(path, handler)
 * and read what was sent in api.calls.
 */
export const test = base.extend({
  api: async ({ context }, use) => {
    const calls = [];
    const handlers = {
      '/api/videos': (route) => route.fulfill({ json: VIDEOS }),
      '/api/stream': (route) => route.fulfill({ status: 404, json: { error: 'VIDEO_UNAVAILABLE', message: 'x' } }),
      '/api/submissions': (route) => route.fulfill({ status: 201, json: { success: true } }),
      '/api/auth/login': (route) => {
        const ok = route.request().postDataJSON()?.password === 'pw';
        return route.fulfill(ok ? { json: { success: true, token: 'a.b' } } : { status: 401, json: { error: 'INVALID_PASSWORD', message: 'Wrong password.' } });
      },
    };
    await context.route('**/googletagmanager.com/**', (route) => route.abort());
    await context.route(`${API}/**`, (route) => {
      const { pathname } = new URL(route.request().url());
      calls.push({ method: route.request().method(), path: pathname, body: route.request().postDataJSON?.() });
      const handler = handlers[pathname];
      return handler ? handler(route) : route.fulfill({ status: 404, json: { error: 'NOT_FOUND' } });
    });
    await use({ calls, on: (path, handler) => (handlers[path] = handler) });
  },
});

export { expect };
