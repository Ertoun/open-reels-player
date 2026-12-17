import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api';

/**
 * Loads the public library. `slow` turns true after a few seconds, which on
 * Render's free tier usually means the server is waking up.
 */
export function useLibrary() {
  const [videos, setVideos] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [slow, setSlow] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => setSlow(true), 3000);
    api
      .listVideos({ signal: controller.signal })
      .then((data) => {
        setVideos(Array.isArray(data) ? data : []);
        setStatus('ready');
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        console.error('Failed to fetch library:', err);
        setStatus('error');
      })
      .finally(() => {
        clearTimeout(timer);
        setSlow(false);
      });
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setStatus('loading');
    setAttempt((n) => n + 1);
  }, []);

  return { videos, status, slow, retry };
}
