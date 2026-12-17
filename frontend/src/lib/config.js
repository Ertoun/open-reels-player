const isLocalhost = ['localhost', '127.0.0.1'].includes(window.location.hostname);

/**
 * API origin. Set VITE_API_BASE_URL in frontend/.env.local to point at another
 * backend; otherwise localhost uses the local API and everything else prod.
 */
export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  (isLocalhost ? 'http://localhost:10000' : 'https://open-reels-player.onrender.com')
).replace(/\/$/, '');
