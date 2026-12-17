import { useCallback, useEffect, useState } from 'react';

const read = () => {
  // `?admin=true` and `/admin` are kept as aliases of `#/admin`.
  if (window.location.search.includes('admin=true') || window.location.pathname.endsWith('/admin')) return '/admin';
  return window.location.hash.replace(/^#/, '') || '/';
};

/**
 * Minimal hash router: works on GitHub Pages, which has no SPA fallback.
 * Replace with React Router when more pages arrive (see issue #33).
 */
export function useHashRoute() {
  const [route, setRoute] = useState(read);

  useEffect(() => {
    const onChange = () => setRoute(read());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  const navigate = useCallback((to) => {
    const url = new URL(window.location.href);
    url.searchParams.delete('admin');
    url.hash = to === '/' ? '' : to;
    window.history.pushState(null, '', url);
    setRoute(to);
  }, []);

  return [route, navigate];
}
